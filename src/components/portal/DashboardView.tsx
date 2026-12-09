"use client";

import Link from "next/link";
import { useMemo } from "react";
import { SUBJECT_CONTENT_MINIMUMS, MED8ES_STUDY_PLAN } from "@/data/med8es-pensum";
import { calculateStageProgress } from "@/lib/portal/prerequisites";
import { getInternadoSimulatorPath } from "@/lib/routes";
import { usePortal } from "@/lib/portal/store";
import { Badge } from "@/components/ui/Badge";
import { PrivacyBadge } from "@/components/ui/PrivacyBadge";

export function DashboardView() {
  const {
    state,
    subjectStatuses,
    uvProgress,
    cumSummary,
    cycleProgress,
    internadoUnlocked,
    getSubjectContentProgress,
    localPersistenceEnabled,
    setLocalPersistenceEnabled,
  } = usePortal();

  const simulatorPath = getInternadoSimulatorPath();

  const completedCycles = useMemo(() => {
    const cycle13 = cycleProgress.find((c) => c.cycle === 13);
    const fullCycles = cycleProgress.filter(
      (c) => c.totalSubjects > 0 && c.approvedSubjects === c.totalSubjects
    ).length;
    // Cycle XIII & XIV share Internado Rotatorio subjects (50-55)
    if (cycle13 && cycle13.approvedSubjects === cycle13.totalSubjects && cycle13.totalSubjects > 0) {
      return Math.min(14, fullCycles + 1);
    }
    return fullCycles;
  }, [cycleProgress]);

  const dueSrsCount = useMemo(() => {
    const now = Date.now();
    return state.flashcards.filter((fc) => {
      const dueMs = Date.parse(fc.dueDate);
      return Number.isNaN(dueMs) || dueMs <= now;
    }).length;
  }, [state.flashcards]);

  const studyStreakDays = useMemo(() => {
    if (state.simulatorAttempts.length === 0) return 0;
    const uniqueDays = new Set(
      state.simulatorAttempts.map((a) => a.completedAt.slice(0, 10))
    );
    return uniqueDays.size;
  }, [state.simulatorAttempts]);

  const activeGoals = useMemo(
    () => state.plannerGoals.filter((g) => !g.completed),
    [state.plannerGoals]
  );

  const unlockedReadySubjects = useMemo(
    () =>
      state.subjects
        .filter((s) => {
          const st = subjectStatuses[s.correlative];
          return st === "no_iniciada" || st === "en_curso";
        })
        .slice(0, 6),
    [state.subjects, subjectStatuses]
  );

  const contentMetrics = useMemo(() => {
    let totalWords = 0;
    let totalQuestions = 0;
    let totalFlashcards = 0;
    let totalGlossary = 0;
    let incompleteSubjects = 0;

    for (const s of state.subjects) {
      const progress = getSubjectContentProgress(s.correlative);
      totalWords += progress.theoryWordCount;
      totalQuestions += progress.questionsCount;
      totalFlashcards += progress.flashcardsCount;
      totalGlossary += progress.glossaryCount;
      if (!progress.canMarkComplete) {
        incompleteSubjects += 1;
      }
    }

    const totalSubjects = state.subjects.length || 55;
    const globalTargets = {
      words: SUBJECT_CONTENT_MINIMUMS.theoryWords * totalSubjects,
      questions: SUBJECT_CONTENT_MINIMUMS.questions * totalSubjects,
      flashcards: SUBJECT_CONTENT_MINIMUMS.flashcards * totalSubjects,
      glossary: SUBJECT_CONTENT_MINIMUMS.glossaryTerms * totalSubjects,
    };

    return {
      totalWords,
      totalQuestions,
      totalFlashcards,
      totalGlossary,
      incompleteSubjects,
      totalSubjects,
      globalTargets,
    };
  }, [state.subjects, getSubjectContentProgress]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Official Med8ES D00101 2025 Header */}
      <section className="rounded-2xl border border-teal-200 bg-gradient-to-br from-white via-teal-50/40 to-sky-50/50 p-6 shadow-xs dark:border-teal-900/60 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950/30 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal">
              {MED8ES_STUDY_PLAN.university} · {MED8ES_STUDY_PLAN.faculty}
            </Badge>
            <Badge variant="neutral">
              Código {MED8ES_STUDY_PLAN.code} · Plan {MED8ES_STUDY_PLAN.planYear}
            </Badge>
          </div>
          <PrivacyBadge />
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Med8ES — {MED8ES_STUDY_PLAN.career}
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Plan oficial {MED8ES_STUDY_PLAN.code} ({MED8ES_STUDY_PLAN.planYear}, modalidad{" "}
          {MED8ES_STUDY_PLAN.modality.toLowerCase()}):{" "}
          <strong className="text-slate-900 dark:text-white">
            {MED8ES_STUDY_PLAN.totalSubjects} asignaturas
          </strong>
          ,{" "}
          <strong className="text-slate-900 dark:text-white">
            {MED8ES_STUDY_PLAN.totalUv} UV
          </strong>{" "}
          ({MED8ES_STUDY_PLAN.academicCredits} créditos académicos),{" "}
          {MED8ES_STUDY_PLAN.totalCycles} ciclos / {MED8ES_STUDY_PLAN.totalYears} años,
          nota mínima{" "}
          <strong className="text-slate-900 dark:text-white">
            {MED8ES_STUDY_PLAN.minPassingGrade.toFixed(1)}
          </strong>{" "}
          y CUM mínimo{" "}
          <strong className="text-slate-900 dark:text-white">
            {MED8ES_STUDY_PLAN.minCum.toFixed(1)}
          </strong>
          . Título: {MED8ES_STUDY_PLAN.degreeTitle}.
        </p>

        {/* Primary Quick Actions */}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/malla"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Explorar Malla Curricular (55 asignaturas)
          </Link>
          <Link
            href="/flashcards"
            prefetch={false}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Repasar Flashcards ({dueSrsCount} pendientes)
          </Link>
          <Link
            href="/simuladores"
            prefetch={false}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Simuladores por Asignatura
          </Link>
        </div>

        {/* Academic Progress KPIs */}
        <dl className="mt-8 grid grid-cols-2 gap-3 border-t border-teal-200/70 pt-6 dark:border-slate-800 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Avance UV
            </dt>
            <dd className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {uvProgress.earnedUv} / {uvProgress.totalUv} UV
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {uvProgress.approvedSubjects} / {uvProgress.totalSubjects} aprobadas
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Ciclos
            </dt>
            <dd className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {completedCycles} / 14
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              7 años · 1 año serv. social
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              CUM Actual
            </dt>
            <dd
              className={`mt-1 text-lg font-extrabold ${
                cumSummary.gradedSubjectsCount === 0
                  ? "text-slate-900 dark:text-white"
                  : cumSummary.meetsMinCum
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-amber-700 dark:text-amber-400"
              }`}
            >
              {cumSummary.cum.toFixed(2)}
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Meta CUM {MED8ES_STUDY_PLAN.minCum.toFixed(1)} · Mín{" "}
              {MED8ES_STUDY_PLAN.minPassingGrade.toFixed(1)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Repasos SRS
            </dt>
            <dd className="mt-1 text-lg font-extrabold text-teal-800 dark:text-teal-300">
              {dueSrsCount}
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Tarjetas por repasar hoy
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Metas Activas
            </dt>
            <dd className="mt-1 text-lg font-extrabold text-sky-800 dark:text-sky-300">
              {activeGoals.length}
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Planificador diario/semanal
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Racha de Estudio
            </dt>
            <dd className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {studyStreakDays} {studyStreakDays === 1 ? "día" : "días"}
            </dd>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {state.simulatorAttempts.length} sesiones registradas
            </p>
          </div>
        </dl>

        {/* Compact 4-Stage Progression Summary */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-teal-200/70 pt-4 dark:border-slate-800 lg:grid-cols-4">
          {calculateStageProgress(state.subjects, subjectStatuses).map((stage) => {
            const yearsLabel =
              stage.years.length > 1
                ? `Años ${stage.years[0]}–${stage.years[stage.years.length - 1]}`
                : `Año ${stage.years[0]}`;
            return (
              <div
                key={stage.id}
                className="rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/80"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
                    {stage.name}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {yearsLabel}
                  </span>
                </div>
                {stage.id === "servicio_social" ? (
                  <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {stage.unlocked ? "Desbloqueado" : "Pendiente de Internado"}
                  </p>
                ) : (
                  <>
                    <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                      {stage.approvedSubjects}/{stage.totalSubjects} asig. · {stage.earnedUv}/
                      {stage.totalUv} UV
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {stage.completionPercentage}% completado
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Card (Module 5.1): Examen de Admisión al Internado */}
      <section
        aria-labelledby="featured-internado-heading"
        className="rounded-2xl border-2 border-teal-600/30 bg-white p-6 shadow-sm dark:border-teal-500/40 dark:bg-slate-900 sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Módulo 5.1 · Ciclos XIII–XIV</Badge>
              <Badge variant={internadoUnlocked ? "estable" : "alerta"}>
                {internadoUnlocked
                  ? "Internado Rotatorio desbloqueado"
                  : "Prerrequisitos de Internado pendientes"}
              </Badge>
            </div>
            <h2
              id="featured-internado-heading"
              className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl"
            >
              Examen de Admisión al Internado
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Accede al simulador oficial integrado (50,000+ preguntas de 6 opciones
              A–F, 1,200 casos clínicos interactivos y 25 temas MINSAL 2027) para
              preparar tu ingreso al Internado Rotatorio.
            </p>
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              Este simulador forma parte del mismo proyecto. No sustituye los
              procesos oficiales de la universidad.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
            <Link
              href={simulatorPath}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Ir al simulador
            </Link>
            <Link
              href="/internado"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Explorar Temario MINSAL (25 temas)
            </Link>
          </div>
        </div>
      </section>

      {/* Two-column Grid: Blocked Prerequisites Alerts + Ready Subjects */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="prereq-alerts-heading"
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="prereq-alerts-heading"
              className="text-lg font-extrabold text-slate-900 dark:text-white"
            >
              Alertas de Prerrequisitos y Progresión
            </h2>
            <Badge variant={uvProgress.blockedSubjects > 0 ? "alerta" : "estable"}>
              {uvProgress.blockedSubjects} bloqueadas
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            El sistema bloquea automáticamente asignaturas cuyos prerrequisitos aún
            no han sido aprobados (nota mínima 6.0).
          </p>

          <div className="mt-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Asignaturas disponibles para cursar ({unlockedReadySubjects.length})
            </h3>
            <ul className="space-y-2">
              {unlockedReadySubjects.map((subject) => (
                <li
                  key={subject.correlative}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-teal-800 dark:text-teal-300">
                      #{subject.correlative} · {subject.code} · Ciclo{" "}
                      {subject.cycleLabel ?? subject.cycle}
                    </p>
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {subject.name}
                    </p>
                  </div>
                  <Link
                    href={`/asignatura/${subject.correlative}`}
                    prefetch={false}
                    className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    Estudiar
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/malla"
              className="text-xs font-bold text-teal-800 underline underline-offset-2 hover:text-teal-900 dark:text-teal-300"
            >
              Gestionar estados y notas en la Malla →
            </Link>
          </div>
        </section>

        {/* Global Content Minimums Progress Panel */}
        <section
          aria-labelledby="minimums-heading"
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="minimums-heading"
              className="text-lg font-extrabold text-slate-900 dark:text-white"
            >
              Mínimos Académicos de Contenido
            </h2>
            <Badge
              variant={
                contentMetrics.incompleteSubjects === 0 ? "estable" : "alerta"
              }
            >
              {contentMetrics.incompleteSubjects} / {contentMetrics.totalSubjects}{" "}
              incompletas
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Meta oficial por asignatura para habilitar el sello &ldquo;contenido
            completo&rdquo;:{" "}
            <strong>50,000</strong> palabras, <strong>3,000</strong> preguntas,{" "}
            <strong>1,760</strong> flashcards y <strong>150</strong> términos de
            glosario.
          </p>

          <dl className="mt-4 space-y-3">
            {[
              {
                label: "Teoría (meta: 50,000 palabras / asig.)",
                current: contentMetrics.totalWords,
                target: contentMetrics.globalTargets.words,
              },
              {
                label: "Banco de preguntas (meta: 3,000 / asig.)",
                current: contentMetrics.totalQuestions,
                target: contentMetrics.globalTargets.questions,
              },
              {
                label: "Flashcards SRS (meta: 1,760 / asig.)",
                current: contentMetrics.totalFlashcards,
                target: contentMetrics.globalTargets.flashcards,
              },
              {
                label: "Glosario médico (meta: 150 términos / asig.)",
                current: contentMetrics.totalGlossary,
                target: contentMetrics.globalTargets.glossary,
              },
            ].map((item) => {
              const pct =
                item.target > 0
                  ? Math.min(100, Math.round((item.current / item.target) * 10000) / 100)
                  : 0;
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <dt className="font-semibold text-slate-700 dark:text-slate-200">
                      {item.label}
                    </dt>
                    <dd className="font-bold text-slate-900 dark:text-white">
                      {item.current.toLocaleString("es-SV")} ({pct}%)
                    </dd>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-teal-700 transition-all dark:bg-teal-500"
                      style={{ width: `${Math.max(pct, item.current > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </dl>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={localPersistenceEnabled}
                onChange={(e) => setLocalPersistenceEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              <span>Guardar progreso localmente (opcional)</span>
            </label>
            <Link
              href="/admin"
              prefetch={false}
              className="text-xs font-bold text-teal-800 underline underline-offset-2 hover:text-teal-900 dark:text-teal-300"
            >
              Importar contenido en Admin →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
