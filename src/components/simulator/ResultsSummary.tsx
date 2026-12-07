"use client";

import { useMemo, useState } from "react";
import type { AreaId, TopicId } from "@/types/medical";
import type { ExamQuestion, ExamResult } from "@/lib/simulator/engine";
import { exportSimulatorResultPdf } from "@/lib/pdf/exportResult";
import { AREA_MAP, TOPIC_MAP } from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";

export interface ResultsSummaryProps {
  result: ExamResult;
  questions: readonly ExamQuestion[];
  answers: Readonly<Record<string, string>>;
  flaggedIds: ReadonlySet<string>;
  scopeLabel: string;
  onRestart: () => void;
}

type ReviewFilter = "todas" | "incorrectas" | "marcadas";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export function ResultsSummary({
  result,
  questions,
  answers,
  flaggedIds,
  scopeLabel,
  onRestart,
}: ResultsSummaryProps) {
  const [filter, setFilter] = useState<ReviewFilter>("incorrectas");
  const [displayName, setDisplayName] = useState("");
  const [includeMissedDetails, setIncludeMissedDetails] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const reviewItems = useMemo(() => {
    return questions
      .map((q, idx) => {
        const selectedId = answers[q.id] ?? null;
        const isCorrect = selectedId === q.correctOptionId;
        const isFlagged = flaggedIds.has(q.id);
        return { q, idx, selectedId, isCorrect, isFlagged };
      })
      .filter((item) => {
        if (filter === "incorrectas") return !item.isCorrect;
        if (filter === "marcadas") return item.isFlagged;
        return true;
      });
  }, [questions, answers, flaggedIds, filter]);

  const handleExportPdf = async () => {
    setExporting(true);
    setPdfNotice(null);
    try {
      await exportSimulatorResultPdf(result, {
        includeMissedDetails,
        displayName: displayName.trim() || undefined,
        scopeLabel,
      });
      setPdfNotice("PDF generado y descargado localmente en tu dispositivo.");
    } catch (err) {
      setPdfNotice(
        err instanceof Error
          ? `Error al exportar PDF: ${err.message}`
          : "No se pudo generar el PDF."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="teal">Resultados del Simulacro</Badge>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Resumen de Evaluación — {scopeLabel}
          </h1>
        </div>
        <button
          type="button"
          onClick={onRestart}
          className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50"
        >
          Nuevo Simulacro
        </button>
      </div>

      {/* KPIs */}
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <dt className="text-xs font-bold uppercase text-teal-800">
            Nota (0–10)
          </dt>
          <dd className="mt-1 text-3xl font-extrabold text-teal-950">
            {result.gradeOnTen.toFixed(2)}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-bold uppercase text-slate-500">
            Porcentaje
          </dt>
          <dd className="mt-1 text-2xl font-extrabold text-slate-900">
            {result.percentage.toFixed(1)}%
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-bold uppercase text-slate-500">
            Correctas
          </dt>
          <dd className="mt-1 text-2xl font-extrabold text-emerald-700">
            {result.correctCount} / {result.totalQuestions}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-bold uppercase text-slate-500">
            Incorrectas / Omitidas
          </dt>
          <dd className="mt-1 text-2xl font-extrabold text-red-700">
            {result.incorrectCount} / {result.unansweredCount}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-bold uppercase text-slate-500">Tiempo</dt>
          <dd className="mt-1 text-2xl font-extrabold text-slate-900">
            {formatDuration(result.elapsedSeconds)}
          </dd>
        </div>
      </dl>

      {/* PDF Export Card */}
      <section
        aria-labelledby="pdf-export-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2
          id="pdf-export-heading"
          className="text-base font-extrabold text-slate-900"
        >
          Exportar Reporte en PDF (100% Local)
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          El archivo PDF se genera directamente en tu navegador sin enviar datos
          a ningún servidor.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-end">
          <div>
            <label
              htmlFor="pdf-display-name"
              className="block text-xs font-bold text-slate-700"
            >
              Nombre para el PDF (opcional, solo local — nunca se guarda)
            </label>
            <input
              id="pdf-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ej. Aspirante ENAI 2027"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={includeMissedDetails}
                onChange={(e) => setIncludeMissedDetails(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Incluir detalle de preguntas falladas/omitidas
            </label>

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exporting}
              className="min-h-10 rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {exporting ? "Generando PDF..." : "Exportar PDF"}
            </button>
          </div>
        </div>

        {pdfNotice && (
          <p
            role="status"
            aria-live="polite"
            className="mt-3 text-xs font-semibold text-teal-800"
          >
            {pdfNotice}
          </p>
        )}
      </section>

      {/* Breakdown by Area & Topic */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-900">
            Desglose por Especialidad
          </h2>
          <div className="mt-4 space-y-3">
            {Object.entries(result.byArea).map(([areaId, entry]) => {
              if (!entry) return null;
              const areaName =
                AREA_MAP[areaId as AreaId]?.name ?? areaId;
              return (
                <div key={areaId} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-800">
                    <span>{areaName}</span>
                    <span>
                      {entry.correct}/{entry.total} ({entry.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-700"
                      style={{ width: `${Math.min(100, entry.percentage)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-extrabold text-slate-900">
            Desglose por Tema
          </h2>
          <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {Object.entries(result.byTopic).map(([topicId, entry]) => {
              if (!entry) return null;
              const topicTitle =
                TOPIC_MAP[topicId as TopicId]?.title ?? topicId;
              return (
                <div key={topicId} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-800">
                    <span>{topicTitle}</span>
                    <span>
                      {entry.correct}/{entry.total} ({entry.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-sky-700"
                      style={{ width: `${Math.min(100, entry.percentage)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Filterable Question Review */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Revisión de Preguntas
          </h2>
          <div
            role="group"
            aria-label="Filtrar revisión"
            className="flex flex-wrap gap-2"
          >
            {(
              [
                { id: "incorrectas", label: "Incorrectas / Omitidas" },
                { id: "marcadas", label: "Marcadas" },
                { id: "todas", label: "Todas" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={filter === tab.id}
                className={`min-h-9 rounded-full border px-3.5 py-1 text-xs font-bold ${
                  filter === tab.id
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {reviewItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            No hay preguntas en esta categoría.
          </div>
        ) : (
          <div className="space-y-4">
            {reviewItems.map(({ q, idx, selectedId, isCorrect }) => {
              const selectedOpt = q.shuffledOptions.find(
                (o) => o.id === selectedId
              );
              const correctOpt = q.shuffledOptions.find(
                (o) => o.id === q.correctOptionId
              );

              return (
                <article
                  key={`${q.id}-${idx}`}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">
                      Pregunta #{idx + 1} · {TOPIC_MAP[q.topicId]?.title}
                    </span>
                    <Badge variant={isCorrect ? "estable" : "critico"}>
                      {isCorrect
                        ? "Correcta"
                        : selectedOpt
                          ? "Incorrecta"
                          : "Sin responder"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {q.stem}
                  </p>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <span className="font-bold text-slate-700">
                        Tu respuesta:{" "}
                      </span>
                      {selectedOpt
                        ? `${selectedOpt.letter}) ${selectedOpt.text}`
                        : "Sin responder"}
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-950">
                      <span className="font-bold">Correcta: </span>
                      {correctOpt
                        ? `${correctOpt.letter}) ${correctOpt.text}`
                        : q.correctLetter}
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-700">
                    <span className="font-bold text-slate-900">
                      Justificación:{" "}
                    </span>
                    {q.explanation}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-500">
                    Referencia: {q.reference}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
