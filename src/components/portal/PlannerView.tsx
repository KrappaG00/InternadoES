"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MED8ES_CYCLES, MED8ES_STUDY_PLAN, getStageForYear } from "@/data/med8es-pensum";
import { usePortal } from "@/lib/portal/store";
import { getInternadoSimulatorPath } from "@/lib/routes";
import { Badge } from "@/components/ui/Badge";

const DAYS_OF_WEEK = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

type PlanSuggestionType = "ciclo" | "examen" | "internado";

const INTERNADO_ROTATION_TOPICS = [
  { title: "Rotación Medicina Interna (HTA, DM, Cardiopatía Isquémica, IRC, Neumonía)", hours: 10 },
  { title: "Rotación Cirugía General (Abdomen Agudo, Trauma ATLS, Fracturas, Bioseguridad)", hours: 10 },
  { title: "Rotación Pediatría (GEA, IVRS, NAC/Empiema, Crisis Epilépticas, Líquidos)", hours: 10 },
  { title: "Rotación Ginecología y Obstetricia (Ley Nacer con Cariño, HPP, Preeclampsia, Parto)", hours: 10 },
  { title: "Temas Generales MINSAL (Dengue, Influenza, Febril Eruptiva, SVB AHA, RAM)", hours: 8 },
];

export function PlannerView() {
  const {
    state,
    subjectStatuses,
    uvProgress,
    internadoUnlocked,
    addPlannerGoal,
    togglePlannerGoal,
  } = usePortal();

  const simulatorPath = getInternadoSimulatorPath();

  const [internadoMode, setInternadoMode] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalSubjectId, setGoalSubjectId] = useState<number>(1);
  const [goalCycle, setGoalCycle] = useState<number>(1);
  const [goalDate, setGoalDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [goalHours, setGoalHours] = useState<number>(2);
  const [uvPerCyclePace, setUvPerCyclePace] = useState<number>(22);
  const [selectedCyclePlan, setSelectedCyclePlan] = useState<number>(1);
  const [selectedExamType, setSelectedExamType] = useState<string>(
    "Examen de Admisión al Internado (MINSAL)"
  );

  const dueFlashcards = useMemo(() => {
    const now = Date.now();
    return state.flashcards.filter((fc) => {
      const dueMs = Date.parse(fc.dueDate);
      return Number.isNaN(dueMs) || dueMs <= now;
    });
  }, [state.flashcards]);

  const dueBySubject = useMemo(() => {
    const counts = new Map<number, number>();
    for (const fc of dueFlashcards) {
      counts.set(fc.subjectId, (counts.get(fc.subjectId) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([subjectId, count]) => ({
        subjectId,
        subject: state.subjects.find((s) => s.correlative === subjectId),
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [dueFlashcards, state.subjects]);

  const graduationPrediction = useMemo(() => {
    const safePace = Math.max(4, Math.min(32, uvPerCyclePace));
    const remainingUv = uvProgress.remainingUv;
    const cyclesRemaining = remainingUv === 0 ? 0 : Math.ceil(remainingUv / safePace);
    const yearsAcademic = Math.round((cyclesRemaining / 2) * 10) / 10;
    const totalYearsWithSocialService =
      Math.round((yearsAcademic + MED8ES_STUDY_PLAN.socialServiceYears) * 10) / 10;
    const estimatedWeeklyHours = remainingUv === 0 ? 0 : Math.round(safePace * 1.5);
    return {
      remainingUv,
      cyclesRemaining,
      yearsAcademic,
      totalYearsWithSocialService,
      estimatedWeeklyHours,
    };
  }, [uvProgress.remainingUv, uvPerCyclePace]);

  const filteredGoals = useMemo(() => {
    if (!internadoMode) return state.plannerGoals;
    return state.plannerGoals.filter(
      (g) => g.isInternadoMode || (g.cycle !== undefined && g.cycle >= 13)
    );
  }, [state.plannerGoals, internadoMode]);

  const completedGoalsCount = filteredGoals.filter((g) => g.completed).length;
  const totalPlannedHours = filteredGoals.reduce(
    (sum, g) => sum + (g.targetHours ?? 0),
    0
  );

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = goalTitle.trim();
    if (!trimmed) return;
    addPlannerGoal({
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      subjectId: goalSubjectId,
      cycle: internadoMode ? 13 : goalCycle,
      targetDate: goalDate || undefined,
      targetHours: Number.isFinite(goalHours) ? Math.max(0.5, goalHours) : 2,
      completed: false,
      isInternadoMode: internadoMode,
      createdAt: new Date().toISOString(),
    });
    setGoalTitle("");
  };

  const handleGenerateSuggestedPlan = (type: PlanSuggestionType) => {
    const today = new Date();
    if (type === "ciclo") {
      const cycleSubjects = state.subjects.filter(
        (s) => s.cycle === selectedCyclePlan
      );
      cycleSubjects.slice(0, 4).forEach((s, idx) => {
        const d = new Date(today.getTime() + idx * 86_400_000);
        addPlannerGoal({
          id: `goal-cyc-${s.correlative}-${Date.now()}-${idx}`,
          title: `Estudio Ciclo ${s.cycleLabel ?? s.cycle}: ${s.name} (${s.code})`,
          subjectId: s.correlative,
          cycle: s.cycle,
          targetDate: d.toISOString().slice(0, 10),
          targetHours: Math.max(2, s.uv),
          completed: false,
          isInternadoMode: s.cycle >= 13,
          createdAt: new Date().toISOString(),
        });
      });
    } else if (type === "examen") {
      const tasks = [
        `Repaso de teoría y citas clave para ${selectedExamType}`,
        `Sesión de 50 preguntas (6 opciones) — ${selectedExamType}`,
        `Repaso de flashcards pendientes y errores frecuentes — ${selectedExamType}`,
      ];
      tasks.forEach((title, idx) => {
        const d = new Date(today.getTime() + idx * 86_400_000);
        addPlannerGoal({
          id: `goal-ex-${Date.now()}-${idx}`,
          title,
          subjectId: internadoMode ? 50 : goalSubjectId,
          cycle: internadoMode ? 13 : goalCycle,
          targetDate: d.toISOString().slice(0, 10),
          targetHours: 3,
          completed: false,
          isInternadoMode: internadoMode || selectedExamType.includes("Internado"),
          createdAt: new Date().toISOString(),
        });
      });
    } else {
      setInternadoMode(true);
      INTERNADO_ROTATION_TOPICS.forEach((item, idx) => {
        const d = new Date(today.getTime() + idx * 86_400_000);
        addPlannerGoal({
          id: `goal-int-${Date.now()}-${idx}`,
          title: item.title,
          subjectId: 50 + (idx % 6),
          cycle: 13,
          targetDate: d.toISOString().slice(0, 10),
          targetHours: item.hours,
          completed: false,
          isInternadoMode: true,
          createdAt: new Date().toISOString(),
        });
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Módulo 6 · Planificador</Badge>
              {internadoMode && (
                <Badge variant="alerta">Modo Internado Activo (Ciclos XIII–XIV)</Badge>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Planificador de Estudio y Predicción de Graduación
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Organiza tu calendario semanal, metas diarias/semanales, recordatorios de repetición espaciada (SRS) y ruta hacia las {MED8ES_STUDY_PLAN.totalUv} UV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInternadoMode((prev) => !prev)}
              aria-pressed={internadoMode}
              className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold transition ${
                internadoMode
                  ? "bg-amber-600 text-white hover:bg-amber-700"
                  : "border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              {internadoMode ? "✓ Modo Internado (XIII–XIV)" : "Activar Modo Internado"}
            </button>
            <Link
              href={simulatorPath}
              className="inline-flex min-h-10 items-center rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Ir al Simulador de Internado
            </Link>
          </div>
        </div>
      </section>

      {/* Top Metrics: Graduation Prediction + SRS Due Reminders + Goals Summary */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Graduation Prediction */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Estimación de Tiempo y Graduación ({MED8ES_STUDY_PLAN.totalUv} UV)
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">UV aprobadas</p>
              <p className="text-xl font-extrabold text-teal-700 dark:text-teal-300">
                {uvProgress.earnedUv} / {uvProgress.totalUv}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">UV restantes</p>
              <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                {graduationPrediction.remainingUv} UV
              </p>
            </div>
          </div>

          <label className="mt-3 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Ritmo estimado (UV por ciclo): {uvPerCyclePace} UV
            <input
              type="range"
              min={8}
              max={28}
              step={2}
              value={uvPerCyclePace}
              onChange={(e) => setUvPerCyclePace(Number(e.target.value))}
              className="mt-1 w-full accent-teal-700"
            />
          </label>

          <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <p>
              Ciclos académicos restantes:{" "}
              <strong className="text-slate-900 dark:text-white">
                {graduationPrediction.cyclesRemaining} ciclos
              </strong>{" "}
              (~{graduationPrediction.yearsAcademic} años)
            </p>
            <p>
              Incluyendo 1 año de Servicio Social:{" "}
              <strong className="text-teal-700 dark:text-teal-300">
                ~{graduationPrediction.totalYearsWithSocialService} años para título
              </strong>
            </p>
            <p>
              Carga sugerida:{" "}
              <strong>{graduationPrediction.estimatedWeeklyHours} h/semana</strong>
            </p>
          </div>
        </section>

        {/* SRS Due Reminders */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recordatorios SRS (Repetición Espaciada)
            </h2>
            <Badge variant={dueFlashcards.length > 0 ? "alerta" : "estable"}>
              {dueFlashcards.length} pendientes
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Tarjetas programadas para repaso hoy según SM-2 / FSRS.
          </p>

          <ul className="mt-3 space-y-2 text-xs">
            {dueBySubject.length === 0 ? (
              <li className="rounded-lg bg-emerald-50 p-3 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                ¡Al día! No tienes flashcards vencidas en este momento.
              </li>
            ) : (
              dueBySubject.map((item) => (
                <li
                  key={item.subjectId}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                    #{item.subjectId} {item.subject?.name ?? "Asignatura"}
                  </span>
                  <span className="ml-2 shrink-0 font-bold text-teal-700 dark:text-teal-300">
                    {item.count} tarj.
                  </span>
                </li>
              ))
            )}
          </ul>

          <Link
            href="/flashcards"
            className="mt-4 inline-flex min-h-9 w-full items-center justify-center rounded-xl border border-teal-700 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50 dark:border-teal-500 dark:text-teal-300 dark:hover:bg-teal-950/50"
          >
            Repasar flashcards pendientes →
          </Link>
        </section>

        {/* Goals & Internado Status */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Resumen de Metas y Estado Internado
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Metas cumplidas</p>
              <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                {completedGoalsCount} / {filteredGoals.length}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">Horas planificadas</p>
              <p className="text-xl font-extrabold text-teal-700 dark:text-teal-300">
                {totalPlannedHours} h
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60">
            <p className="font-bold text-slate-800 dark:text-slate-100">
              Internado Rotatorio (Ciclos XIII–XIV):{" "}
              {internadoUnlocked ? "Desbloqueado" : "Prerrequisitos pendientes"}
            </p>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              {internadoUnlocked
                ? "Cumples los prerrequisitos clínicos para iniciar rotaciones hospitalarias."
                : "Aprueba Medicina, Cirugía, Pediatría y Gineco-Obstetricia III para desbloquear el Internado."}
            </p>
          </div>
        </section>
      </div>

      {/* Suggested Study Plans */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Planes de Estudio Sugeridos (por Ciclo, Examen o Internado)
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {/* By Cycle */}
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Plan por Ciclo (I–XIV)
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Genera metas semanales según las asignaturas del ciclo seleccionado.
            </p>
            <select
              aria-label="Seleccionar ciclo para plan"
              value={selectedCyclePlan}
              onChange={(e) => setSelectedCyclePlan(Number(e.target.value))}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {MED8ES_CYCLES.map((c) => (
                <option key={c.number} value={c.number}>
                  {getStageForYear(c.year).name} · {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleGenerateSuggestedPlan("ciclo")}
              className="mt-3 min-h-9 w-full rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Generar plan del ciclo
            </button>
          </div>

          {/* By Exam */}
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Plan por Examen / Evaluación
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Estructura bloques de teoría, banco de 6 opciones y flashcards.
            </p>
            <select
              aria-label="Seleccionar tipo de examen"
              value={selectedExamType}
              onChange={(e) => setSelectedExamType(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option>Examen de Admisión al Internado (MINSAL)</option>
              <option>Parcial de Ciclo</option>
              <option>Examen Final de Asignatura</option>
              <option>Evaluación Clínica OSCE</option>
            </select>
            <button
              type="button"
              onClick={() => handleGenerateSuggestedPlan("examen")}
              className="mt-3 min-h-9 w-full rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Generar plan de examen
            </button>
          </div>

          {/* By Internado Rotatorio */}
          <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-4 dark:border-amber-800 dark:bg-amber-950/20">
            <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
              Plan Internado Rotatorio (XIII–XIV)
            </h3>
            <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-300">
              Activa Modo Internado con las 5 áreas del temario oficial MINSAL 2027.
            </p>
            <div className="mt-3 text-xs text-amber-900 dark:text-amber-200">
              Incluye Medicina Interna, Cirugía, Pediatría, Gineco-Obstetricia y Salud Pública.
            </div>
            <button
              type="button"
              onClick={() => handleGenerateSuggestedPlan("internado")}
              className="mt-3 min-h-9 w-full rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              Cargar Plan Modo Internado
            </button>
          </div>
        </div>
      </section>

      {/* Weekly Calendar + Add Goal Form + Goals List */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Weekly Grid */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Calendario Semanal de Estudio
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Distribución semanal recomendada y metas asignadas por día.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {DAYS_OF_WEEK.map((day, idx) => {
              const dayGoals = filteredGoals.filter((_, gIdx) => gIdx % 7 === idx);
              const focusText = internadoMode
                ? INTERNADO_ROTATION_TOPICS[idx % INTERNADO_ROTATION_TOPICS.length]?.title.split("(")[0]
                : idx < 5
                  ? "Teoría + Banco 6 opciones"
                  : "Repaso SRS + Simulador";
              return (
                <div
                  key={day}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <p className="text-xs font-extrabold uppercase tracking-wide text-teal-800 dark:text-teal-300">
                    {day}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {focusText}
                  </p>
                  {dayGoals.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {dayGoals.map((g) => (
                        <li
                          key={g.id}
                          className={`truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            g.completed
                              ? "bg-emerald-100 text-emerald-800 line-through dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-200"
                          }`}
                        >
                          {g.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Add Goal & Checklist */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Metas Diarias y Semanales
          </h2>

          <form onSubmit={handleAddGoal} className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="planner-goal-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Nueva meta de estudio
              </label>
              <input
                id="planner-goal-title"
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Ej. Completar capítulo HTA y 25 preguntas"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="planner-goal-subject"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Asignatura
                </label>
                <select
                  id="planner-goal-subject"
                  value={goalSubjectId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setGoalSubjectId(id);
                    const subj = state.subjects.find((s) => s.correlative === id);
                    if (subj) setGoalCycle(subj.cycle);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {state.subjects.map((s) => (
                    <option key={s.correlative} value={s.correlative}>
                      #{s.correlative} {s.name} ({subjectStatuses[s.correlative]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="planner-goal-hours"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Horas meta
                </label>
                <input
                  id="planner-goal-hours"
                  type="number"
                  min={0.5}
                  max={24}
                  step={0.5}
                  value={goalHours}
                  onChange={(e) => setGoalHours(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="planner-goal-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fecha objetivo
              </label>
              <input
                id="planner-goal-date"
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="min-h-10 w-full rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800 dark:bg-teal-600"
            >
              Agregar meta
            </button>
          </form>

          <ul className="mt-4 max-h-72 space-y-2 overflow-y-auto">
            {filteredGoals.length === 0 ? (
              <li className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Aún no hay metas registradas. Crea una arriba o genera un plan sugerido.
              </li>
            ) : (
              filteredGoals.map((goal) => (
                <li
                  key={goal.id}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <input
                    type="checkbox"
                    checked={goal.completed}
                    onChange={() => togglePlannerGoal(goal.id)}
                    aria-label={`Marcar meta ${goal.title}`}
                    className="mt-0.5 h-4 w-4 rounded accent-teal-700"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-semibold ${
                        goal.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {goal.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {goal.targetDate ? `Fecha: ${goal.targetDate} · ` : ""}
                      {goal.targetHours ?? 0} h
                      {goal.isInternadoMode ? " · Modo Internado" : ""}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
