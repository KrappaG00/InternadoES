"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  SUBJECT_CONTENT_MINIMUMS,
  MED8ES_STUDY_PLAN,
  getStageForYear,
} from "@/data/med8es-pensum";
import { sanitizeMedicalTextForPdf } from "@/lib/pdf/exportResult";
import { computeSubjectContentProgress } from "@/lib/portal/completeness";
import { downloadBlob } from "@/lib/portal/pdfExport";
import { getFlashcardMasteryStatus } from "@/lib/portal/srs";
import { usePortal } from "@/lib/portal/store";
import { Badge } from "@/components/ui/Badge";
import type { SubjectStatus } from "@/types/portal";

const STATUS_LABELS: Record<SubjectStatus, string> = {
  aprobada: "Aprobada",
  en_curso: "En curso",
  no_iniciada: "No iniciada",
  bloqueada: "Bloqueada",
};

interface SubjectAnalyticsRow {
  correlative: number;
  code: string;
  name: string;
  cycle: number;
  cycleLabel: string;
  stageName: string;
  uv: number;
  status: SubjectStatus;
  grade: number | undefined;
  meetsMinGrade: boolean | null;
  theoryWords: number;
  flashcardsTotal: number;
  flashcardsMastered: number;
  examsCount: number;
  avgAccuracy: number | null;
  studyMinutes: number;
  contentPct: number;
  canMarkComplete: boolean;
}

export function AnalyticsView() {
  const { state, subjectStatuses, uvProgress, cumSummary } = usePortal();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [exportingPdf, setExportingPdf] = useState(false);

  const subjectRows = useMemo<SubjectAnalyticsRow[]>(() => {
    return state.subjects.map((subj) => {
      const status = subjectStatuses[subj.correlative] ?? "no_iniciada";
      const grade = state.subjectGrades[subj.correlative];
      const meetsMinGrade =
        typeof grade === "number"
          ? grade >= MED8ES_STUDY_PLAN.minPassingGrade
          : null;

      const content = computeSubjectContentProgress(subj.correlative, state);
      const subjCards = state.flashcards.filter(
        (f) => f.subjectId === subj.correlative
      );
      const mastered = subjCards.filter(
        (f) => getFlashcardMasteryStatus(f) === "dominada"
      ).length;

      const subjAttempts = state.simulatorAttempts.filter(
        (a) => a.subjectId === subj.correlative
      );
      const examsCount = subjAttempts.length;
      const avgAccuracy =
        examsCount > 0
          ? Math.round(
              (subjAttempts.reduce((s, a) => s + a.scorePercentage, 0) /
                examsCount) *
                10
            ) / 10
          : null;
      const totalSeconds = subjAttempts.reduce(
        (s, a) => s + a.durationSeconds,
        0
      );

      return {
        correlative: subj.correlative,
        code: subj.code,
        name: subj.name,
        cycle: subj.cycle,
        cycleLabel: subj.cycleLabel ?? String(subj.cycle),
        stageName: getStageForYear(subj.year).name,
        uv: subj.uv,
        status,
        grade,
        meetsMinGrade,
        theoryWords: content.theoryWordCount,
        flashcardsTotal: subjCards.length,
        flashcardsMastered: mastered,
        examsCount,
        avgAccuracy,
        studyMinutes: Math.round(totalSeconds / 60),
        contentPct: content.completionPercentage,
        canMarkComplete: content.canMarkComplete,
      };
    });
  }, [state, subjectStatuses]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjectRows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        String(row.correlative) === q
      );
    });
  }, [subjectRows, searchQuery, statusFilter]);

  const globalMetrics = useMemo(() => {
    const totalWords = state.theoryChapters.reduce((s, c) => s + c.wordCount, 0);
    const totalQuestions = state.questions.length;
    const totalFlashcards = state.flashcards.length;
    const totalGlossary = state.glossaryTerms.length;
    const masteredCards = state.flashcards.filter(
      (f) => getFlashcardMasteryStatus(f) === "dominada"
    ).length;
    const incompleteSubjects = subjectRows.filter((r) => !r.canMarkComplete).length;

    const totalAttempts = state.simulatorAttempts.length;
    const overallAccuracy =
      totalAttempts > 0
        ? Math.round(
            (state.simulatorAttempts.reduce((s, a) => s + a.scorePercentage, 0) /
              totalAttempts) *
              10
          ) / 10
        : 0;

    return {
      totalWords,
      totalQuestions,
      totalFlashcards,
      totalGlossary,
      masteredCards,
      incompleteSubjects,
      totalAttempts,
      overallAccuracy,
    };
  }, [state, subjectRows]);

  const errorRecommendations = useMemo(() => {
    const topicCounts = new Map<string, number>();
    for (const attempt of state.simulatorAttempts) {
      for (const topic of attempt.weakTopics) {
        const key = topic.trim();
        if (!key) continue;
        topicCounts.set(key, (topicCounts.get(key) ?? 0) + 1);
      }
    }

    const lowGradeSubjects = subjectRows
      .filter((r) => typeof r.grade === "number" && r.grade < MED8ES_STUDY_PLAN.minPassingGrade)
      .map((r) => ({
        label: `#${r.correlative} ${r.name} (nota ${r.grade?.toFixed(2)} < 6.0)`,
        href: `/asignatura/${r.correlative}`,
      }));

    const weakTopicRecs = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([topic, count]) => ({
        label: `Reforzar "${topic}" (${count} intento(s) con errores)`,
        href: "/simuladores",
      }));

    return [...lowGradeSubjects, ...weakTopicRecs];
  }, [state.simulatorAttempts, subjectRows]);

  const handleExportCsv = () => {
    const escapeCell = (val: string) => {
      const normalized = val.replace(/\r?\n/g, " ");
      const safe = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
      return /[",]/.test(safe)
        ? `"${safe.replace(/"/g, '""')}"`
        : safe;
    };

    const header = [
      "Correlativo",
      "Codigo",
      "Asignatura",
      "Etapa",
      "Ciclo",
      "UV",
      "Estado",
      "Nota (Min 6.0)",
      "Palabras Teoria",
      "Flashcards Dominadas",
      "Precision Simulador (%)",
      "Tiempo (min)",
      "Examenes",
      "Completitud (%)",
    ].join(",");

    const lines = subjectRows.map((r) =>
      [
        String(r.correlative),
        escapeCell(r.code),
        escapeCell(r.name),
        escapeCell(r.stageName),
        escapeCell(r.cycleLabel),
        String(r.uv),
        escapeCell(STATUS_LABELS[r.status]),
        r.grade !== undefined ? r.grade.toFixed(2) : "-",
        String(r.theoryWords),
        `${r.flashcardsMastered}/${r.flashcardsTotal}`,
        r.avgAccuracy !== null ? `${r.avgAccuracy}%` : "-",
        String(r.studyMinutes),
        String(r.examsCount),
        `${r.contentPct}%`,
      ].join(",")
    );

    const csv = `\uFEFF${[header, ...lines].join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, "progreso-academico-med8es.csv");
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const clean = sanitizeMedicalTextForPdf;
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "letter",
      });

      doc.setFillColor(15, 118, 110);
      doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      doc.text(
        clean("Med8ES — Doctorado en Medicina — Reporte de Progreso y Analítica"),
        14,
        11
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(
        clean(
          `Plan D00101 (2025) | CUM: ${cumSummary.cum.toFixed(2)} (Mínimo 7.0) | Nota mínima: 6.0 | UV aprobadas: ${uvProgress.earnedUv}/${uvProgress.totalUv}`
        ),
        14,
        18
      );

      autoTable(doc, {
        startY: 30,
        head: [
          [
            "#",
            "Código",
            "Asignatura",
            "Etapa",
            "Ciclo",
            "UV",
            "Estado",
            "Nota",
            "Teoría (pal.)",
            "Cards Dom.",
            "Simulador",
          ],
        ],
        body: subjectRows.map((r) => [
          String(r.correlative),
          clean(r.code),
          clean(r.name),
          clean(r.stageName),
          clean(r.cycleLabel),
          String(r.uv),
          clean(STATUS_LABELS[r.status]),
          r.grade !== undefined ? r.grade.toFixed(2) : "-",
          String(r.theoryWords),
          `${r.flashcardsMastered}/${r.flashcardsTotal}`,
          r.avgAccuracy !== null ? `${r.avgAccuracy}%` : "-",
        ]),
        theme: "grid",
        headStyles: { fillColor: [15, 118, 110], textColor: 255 },
        styles: { fontSize: 7.5, cellPadding: 2 },
        margin: { left: 12, right: 12 },
      });

      const blob = doc.output("blob");
      downloadBlob(blob, "progreso-academico-med8es.pdf");
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge variant="teal">Módulo 7 · Progreso y Analítica</Badge>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Progreso Académico y Analítica Detallada
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Comparación contra nota mínima ({MED8ES_STUDY_PLAN.minPassingGrade.toFixed(1)}), CUM mínimo ({MED8ES_STUDY_PLAN.minCum.toFixed(1)}), evolución de simuladores y mínimos de contenido.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600"
            >
              {exportingPdf ? "Generando PDF..." : "Exportar PDF"}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Exportar CSV
            </button>
          </div>
        </div>
      </section>

      {/* Academic KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            CUM Ponderado (Mín. 7.0)
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {cumSummary.cum.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {cumSummary.gradedSubjectsCount === 0
              ? "Sin notas registradas · Meta: ≥ 7.0"
              : cumSummary.meetsMinCum
                ? "✓ Cumple CUM mínimo 7.0"
                : "⚠ Por debajo de CUM 7.0"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Nota Mínima Aprobación (6.0)
          </p>
          <p className="mt-2 text-3xl font-extrabold text-teal-700 dark:text-teal-300">
            {cumSummary.passingCount} / {cumSummary.gradedSubjectsCount}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Reprobadas (&lt; 6.0): {cumSummary.failingCount} · UV aprobadas:{" "}
            {uvProgress.earnedUv}/{uvProgress.totalUv}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Precisión en Simuladores
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {globalMetrics.overallAccuracy}%
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {globalMetrics.totalAttempts} intento(s) registrado(s)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Flashcards Dominadas
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {globalMetrics.masteredCards} / {globalMetrics.totalFlashcards}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Asignaturas aprobadas: {uvProgress.approvedSubjects}/{uvProgress.totalSubjects}
          </p>
        </div>
      </div>

      {/* Global Content Minimums Progress Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Avance Global hacia Mínimos de Contenido por Asignatura
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Meta por asignatura: {SUBJECT_CONTENT_MINIMUMS.theoryWords.toLocaleString("es-ES")} palabras,{" "}
              {SUBJECT_CONTENT_MINIMUMS.questions.toLocaleString("es-ES")} preguntas,{" "}
              {SUBJECT_CONTENT_MINIMUMS.flashcards.toLocaleString("es-ES")} flashcards y{" "}
              {SUBJECT_CONTENT_MINIMUMS.glossaryTerms} términos de glosario.
            </p>
          </div>
          <Badge variant={globalMetrics.incompleteSubjects > 0 ? "alerta" : "estable"}>
            {globalMetrics.incompleteSubjects} asignaturas incompletas
          </Badge>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">Palabras de teoría (total)</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {globalMetrics.totalWords.toLocaleString("es-ES")}
            </p>
            <p className="text-[11px] text-slate-500">Mín. 50,000 / asignatura</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">Preguntas 6 opciones</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {globalMetrics.totalQuestions.toLocaleString("es-ES")}
            </p>
            <p className="text-[11px] text-slate-500">Mín. 3,000 / asignatura</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">Flashcards SRS</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {globalMetrics.totalFlashcards.toLocaleString("es-ES")}
            </p>
            <p className="text-[11px] text-slate-500">Mín. 1,760 / asignatura</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">Términos de glosario</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {globalMetrics.totalGlossary.toLocaleString("es-ES")}
            </p>
            <p className="text-[11px] text-slate-500">Mín. 150 / asignatura</p>
          </div>
        </div>
      </section>

      {/* Attempt History + Error-Based Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Historial de Intentos y Evolución
          </h2>
          {state.simulatorAttempts.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Aún no hay intentos registrados en simuladores.{" "}
              <Link href="/simuladores" className="font-bold text-teal-700 underline dark:text-teal-300">
                Iniciar un simulador
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
              {state.simulatorAttempts.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {att.mode} · {att.correctCount}/{att.totalQuestions} aciertos
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {att.completedAt.slice(0, 10)} · {Math.round(att.durationSeconds / 60)} min
                    </p>
                  </div>
                  <Badge variant={att.scorePercentage >= 60 ? "estable" : "critico"}>
                    {att.scorePercentage}%
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Recomendaciones de Repaso por Errores
          </h2>
          {errorRecommendations.length === 0 ? (
            <p className="mt-3 rounded-xl bg-emerald-50 p-4 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              Sin alertas de rendimiento por debajo de 6.0 ni temas débiles registrados.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {errorRecommendations.map((rec, idx) => (
                <li
                  key={`${rec.label}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <span className="font-medium text-amber-950 dark:text-amber-200">
                    {rec.label}
                  </span>
                  <Link
                    href={rec.href}
                    className="ml-2 shrink-0 font-bold text-teal-800 underline dark:text-teal-300"
                  >
                    Repasar
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Per-Subject Analytics Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Analítica por Asignatura (55 asignaturas · D00101)
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar asignatura o código..."
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <select
              aria-label="Filtrar por estado"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="all">Todos los estados</option>
              <option value="aprobada">Aprobada</option>
              <option value="en_curso">En curso</option>
              <option value="no_iniciada">No iniciada</option>
              <option value="bloqueada">Bloqueada</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                <th className="px-3 py-2 font-bold">#</th>
                <th className="px-3 py-2 font-bold">Asignatura</th>
                <th className="px-3 py-2 font-bold">Etapa</th>
                <th className="px-3 py-2 font-bold">Ciclo</th>
                <th className="px-3 py-2 font-bold">UV</th>
                <th className="px-3 py-2 font-bold">Estado</th>
                <th className="px-3 py-2 font-bold">Nota (≥6.0)</th>
                <th className="px-3 py-2 font-bold">Teoría</th>
                <th className="px-3 py-2 font-bold">Cards Dom.</th>
                <th className="px-3 py-2 font-bold">Simulador</th>
                <th className="px-3 py-2 font-bold">Completitud</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.map((row) => (
                <tr
                  key={row.correlative}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                    {row.correlative}
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      href={`/asignatura/${row.correlative}`}
                      className="font-semibold text-teal-800 hover:underline dark:text-teal-300"
                    >
                      {row.name}
                    </Link>
                    <span className="ml-1.5 text-[11px] text-slate-500">
                      ({row.code})
                    </span>
                  </td>
                  <td className="px-3 py-2 font-medium text-teal-800 dark:text-teal-300">
                    {row.stageName}
                  </td>
                  <td className="px-3 py-2">{row.cycleLabel}</td>
                  <td className="px-3 py-2 font-semibold">{row.uv}</td>
                  <td className="px-3 py-2">{STATUS_LABELS[row.status]}</td>
                  <td className="px-3 py-2 font-semibold">
                    {row.grade !== undefined ? (
                      <span
                        className={
                          row.meetsMinGrade
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        }
                      >
                        {row.grade.toFixed(2)}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {row.theoryWords.toLocaleString("es-ES")} pal.
                  </td>
                  <td className="px-3 py-2">
                    {row.flashcardsMastered}/{row.flashcardsTotal}
                  </td>
                  <td className="px-3 py-2">
                    {row.avgAccuracy !== null
                      ? `${row.avgAccuracy}% (${row.examsCount})`
                      : "-"}
                  </td>
                  <td className="px-3 py-2">
                    {row.contentPct}%{" "}
                    {!row.canMarkComplete && (
                      <span className="text-[10px] text-amber-700 dark:text-amber-300">
                        (Incompleta)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
