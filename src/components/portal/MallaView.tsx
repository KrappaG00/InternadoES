"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CAREER_STAGES,
  MED8ES_CYCLES,
  MED8ES_STUDY_PLAN,
  getStageForYear,
} from "@/data/med8es-pensum";
import {
  calculateStageProgress,
  getBlockingPrerequisites,
  isServicioSocialUnlocked,
} from "@/lib/portal/prerequisites";
import { usePortal } from "@/lib/portal/store";
import { getInternadoSimulatorPath } from "@/lib/routes";
import type { CareerStageId, Subject, SubjectStatus } from "@/types/portal";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

const STATUS_META: Record<
  SubjectStatus,
  { label: string; badge: BadgeVariant; cardBorder: string }
> = {
  no_iniciada: {
    label: "No iniciada",
    badge: "neutral",
    cardBorder: "border-slate-200 dark:border-slate-800",
  },
  en_curso: {
    label: "En curso",
    badge: "recuperacion",
    cardBorder: "border-sky-300 dark:border-sky-700",
  },
  aprobada: {
    label: "Aprobada",
    badge: "estable",
    cardBorder: "border-emerald-300 dark:border-emerald-700",
  },
  bloqueada: {
    label: "Bloqueada",
    badge: "alerta",
    cardBorder: "border-amber-300/80 dark:border-amber-800/70",
  },
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function MallaView() {
  const {
    state,
    subjectStatuses,
    uvProgress,
    cumSummary,
    internadoUnlocked,
    setSubjectStatus,
    setSubjectGrade,
    getSubjectContentProgress,
  } = usePortal();

  const [query, setQuery] = useState("");
  const [selectedStage, setSelectedStage] = useState<CareerStageId | "all">("all");
  const [selectedCycle, setSelectedCycle] = useState<number | "all">("all");
  const [selectedStatus, setSelectedStatus] = useState<SubjectStatus | "all">("all");
  const [viewMode, setViewMode] = useState<"cycles" | "timeline">("cycles");

  const simulatorPath = getInternadoSimulatorPath();

  const subjectById = useMemo(
    () => new Map<number, Subject>(state.subjects.map((s) => [s.correlative, s])),
    [state.subjects]
  );

  const stageProgressMap = useMemo(() => {
    const progress = calculateStageProgress(state.subjects, subjectStatuses);
    return new Map(progress.map((p) => [p.id, p]));
  }, [state.subjects, subjectStatuses]);

  const servicioSocialUnlocked = useMemo(
    () => isServicioSocialUnlocked(state.subjects, subjectStatuses),
    [state.subjects, subjectStatuses]
  );

  const filteredSubjects = useMemo(() => {
    const q = normalizeText(query);
    return state.subjects.filter((subject) => {
      const status = subjectStatuses[subject.correlative] ?? "no_iniciada";
      if (selectedStatus !== "all" && status !== selectedStatus) return false;

      if (selectedStage !== "all") {
        if (getStageForYear(subject.year).id !== selectedStage) return false;
      }

      if (selectedCycle !== "all") {
        // Subjects 50-55 span Cycles XIII and XIV
        if (selectedCycle === 14) {
          if (!subject.isInternado && subject.cycle !== 14) return false;
        } else if (subject.cycle !== selectedCycle) {
          return false;
        }
      }

      if (!q) return true;
      return (
        normalizeText(subject.code).includes(q) ||
        normalizeText(subject.name).includes(q) ||
        normalizeText(subject.prerequisiteNote ?? "").includes(q) ||
        String(subject.correlative) === q
      );
    });
  }, [state.subjects, subjectStatuses, selectedStage, selectedCycle, selectedStatus, query]);

  const groupedByStage = useMemo(() => {
    const hasNarrowFilter =
      query.trim().length > 0 || selectedCycle !== "all" || selectedStatus !== "all";

    return CAREER_STAGES.filter(
      (stage) => selectedStage === "all" || stage.id === selectedStage
    )
      .map((stage) => {
        if (stage.id === "servicio_social") {
          const showSocialService =
            selectedStage === "servicio_social" || !hasNarrowFilter;
          return {
            stage,
            years: showSocialService
              ? [{ year: 8, cyclesInYear: [], totalYearSubjects: 0 }]
              : [],
            showSocialService,
          };
        }

        const years = stage.years
          .map((year) => {
            const cyclesInYear = MED8ES_CYCLES.filter((c) => c.year === year).map(
              (cycle) => {
                const subjects =
                  cycle.number === 14
                    ? [] // Cycle XIII-XIV Internado subjects are grouped under Cycle XIII-XIV below
                    : filteredSubjects.filter((s) => s.cycle === cycle.number);
                return { cycle, subjects };
              }
            );
            const totalYearSubjects = cyclesInYear.reduce(
              (sum, c) => sum + c.subjects.length,
              0
            );
            return { year, cyclesInYear, totalYearSubjects };
          })
          .filter(
            (y) => y.totalYearSubjects > 0 || (selectedCycle === 14 && y.year === 7)
          );

        return {
          stage,
          years,
          showSocialService: false,
        };
      })
      .filter((entry) => entry.years.length > 0 || entry.showSocialService);
  }, [filteredSubjects, selectedStage, selectedCycle, selectedStatus, query]);

  const renderSubjectCard = (subject: Subject) => {
    const status = subjectStatuses[subject.correlative] ?? "no_iniciada";
    const meta = STATUS_META[status];
    const isBlocked = status === "bloqueada";
    const blockingPrereqs = isBlocked
      ? getBlockingPrerequisites(subject.correlative, state.subjects, subjectStatuses)
      : [];
    const grade = state.subjectGrades[subject.correlative];
    const contentProgress = getSubjectContentProgress(subject.correlative);

    return (
      <article
        key={subject.correlative}
        data-status={status}
        className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-xs transition dark:bg-slate-900 ${meta.cardBorder}`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
              #{subject.correlative} · {subject.code}
            </span>
            <div className="flex items-center gap-1.5">
              <Badge variant="neutral">{subject.uv} UV</Badge>
              <Badge variant={meta.badge}>{meta.label}</Badge>
            </div>
          </div>

          <h3 className="mt-2 text-sm font-bold leading-snug text-slate-900 dark:text-white">
            <Link
              href={`/asignatura/${subject.correlative}`}
              prefetch={false}
              className="hover:text-teal-700 hover:underline dark:hover:text-teal-300"
            >
              {subject.name}
            </Link>
          </h3>

          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
            Ciclo {subject.cycleLabel ?? subject.cycle} · Año {subject.year}
            {subject.porValidar ? " · Por validar" : ""}
          </p>

          {/* Prerequisites */}
          <div className="mt-2.5 flex flex-wrap gap-1">
            {subject.prerequisites.length === 0 ? (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Prerreq: {subject.prerequisiteNote ?? "Bachiller (Br.)"}
              </span>
            ) : (
              subject.prerequisites.map((prereqId) => {
                const prereq = subjectById.get(prereqId);
                const prereqApproved = subjectStatuses[prereqId] === "aprobada";
                return (
                  <span
                    key={prereqId}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      prereqApproved
                        ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    #{prereqId} {prereq?.code ?? ""}
                  </span>
                );
              })
            )}
          </div>

          {isBlocked && blockingPrereqs.length > 0 && (
            <p className="mt-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Requiere aprobar:{" "}
              {blockingPrereqs.map((p) => `#${p.correlative} ${p.code}`).join(", ")}
            </p>
          )}
        </div>

        {/* Interactive Status & Grade Controls */}
        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor={`status-${subject.correlative}`}
                className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Estado
              </label>
              <select
                id={`status-${subject.correlative}`}
                disabled={isBlocked}
                aria-disabled={isBlocked || undefined}
                value={status}
                onChange={(e) =>
                  setSubjectStatus(subject.correlative, e.target.value as SubjectStatus)
                }
                className="mt-0.5 min-h-8 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {isBlocked && <option value="bloqueada">Bloqueada</option>}
                <option value="no_iniciada">No iniciada</option>
                <option value="en_curso">En curso</option>
                <option value="aprobada">Aprobada</option>
              </select>
            </div>

            <div>
              <label
                htmlFor={`grade-${subject.correlative}`}
                className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Nota (0–10)
              </label>
              <input
                id={`grade-${subject.correlative}`}
                type="number"
                min={0}
                max={10}
                step={0.1}
                disabled={isBlocked}
                value={typeof grade === "number" ? grade : ""}
                placeholder="6.0+"
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (val === "") {
                    setSubjectGrade(subject.correlative, null);
                  } else {
                    const parsed = Number(val);
                    if (!Number.isNaN(parsed)) {
                      setSubjectGrade(subject.correlative, parsed);
                    }
                  }
                }}
                className="mt-0.5 min-h-8 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <span>
              {contentProgress.questionsCount} preg. · {contentProgress.flashcardsCount}{" "}
              cards
            </span>
            <Link
              href={`/asignatura/${subject.correlative}`}
              prefetch={false}
              className="inline-flex min-h-8 items-center rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
            >
              Abrir asignatura
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">
                Malla Curricular Oficial {MED8ES_STUDY_PLAN.code} · {MED8ES_STUDY_PLAN.planYear}
              </Badge>
              <Badge variant="neutral">
                {MED8ES_STUDY_PLAN.totalSubjects} asignaturas · {MED8ES_STUDY_PLAN.totalUv} UV
              </Badge>
              <Badge variant={uvProgress.blockedSubjects > 0 ? "alerta" : "estable"}>
                {uvProgress.blockedSubjects} bloqueadas
              </Badge>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Malla Curricular Interactiva (14 Ciclos / 8 Años)
            </h1>
            <p className="mt-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
              7 años académicos + 1 año Servicio Social (8 años) · Preclínica, Externado,
              Internado y Servicio social
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Avance actual: <strong>{uvProgress.earnedUv} / 306 UV</strong> (
              {uvProgress.approvedSubjects} / 55 aprobadas) · CUM:{" "}
              <strong>{cumSummary.cum.toFixed(2)}</strong> (mínimo{" "}
              {MED8ES_STUDY_PLAN.minCum.toFixed(1)}, nota mínima{" "}
              {MED8ES_STUDY_PLAN.minPassingGrade.toFixed(1)}).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setViewMode("cycles")}
              aria-pressed={viewMode === "cycles"}
              className={`min-h-10 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                viewMode === "cycles"
                  ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              Vista por Ciclos (I–XIV)
            </button>
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              aria-pressed={viewMode === "timeline"}
              className={`min-h-10 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                viewMode === "timeline"
                  ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              Línea de Tiempo / Progresión
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="malla-search"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Buscar asignatura
            </label>
            <input
              id="malla-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. Anatomía, CLG7101, #50..."
              className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="malla-stage-filter"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Filtrar por etapa
            </label>
            <select
              id="malla-stage-filter"
              value={selectedStage}
              onChange={(e) =>
                setSelectedStage(e.target.value as CareerStageId | "all")
              }
              className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Todas las etapas (4)</option>
              {CAREER_STAGES.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.name} (
                  {stage.years.length > 1
                    ? `Años ${stage.years[0]}–${stage.years[stage.years.length - 1]}`
                    : `Año ${stage.years[0]}`}
                  )
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="malla-cycle-filter"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Filtrar por ciclo
            </label>
            <select
              id="malla-cycle-filter"
              value={selectedCycle}
              onChange={(e) =>
                setSelectedCycle(
                  e.target.value === "all" ? "all" : Number(e.target.value)
                )
              }
              className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Todos los ciclos (I–XIV)</option>
              {MED8ES_CYCLES.map((c) => (
                <option key={c.number} value={c.number}>
                  {getStageForYear(c.year).name} · {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="malla-status-filter"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Filtrar por estado
            </label>
            <select
              id="malla-status-filter"
              value={selectedStatus}
              onChange={(e) =>
                setSelectedStatus(e.target.value as SubjectStatus | "all")
              }
              className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">Todos los estados (55)</option>
              <option value="no_iniciada">No iniciada</option>
              <option value="en_curso">En curso</option>
              <option value="aprobada">Aprobada</option>
              <option value="bloqueada">Bloqueada</option>
            </select>
          </div>
        </div>
      </section>

      {/* Internado Rotatorio Highlight Banner (Cycles XIII-XIV) */}
      <section
        aria-labelledby="malla-internado-banner"
        className="rounded-2xl border border-teal-300 bg-gradient-to-r from-teal-50 via-white to-sky-50 p-5 shadow-xs dark:border-teal-800 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Ciclos XIII y XIV · Año 7</Badge>
              <Badge variant={internadoUnlocked ? "estable" : "alerta"}>
                {internadoUnlocked ? "Desbloqueado" : "Bloqueado hasta aprobar Año 6"}
              </Badge>
            </div>
            <h2
              id="malla-internado-banner"
              className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white"
            >
              Internado Rotatorio (Asignaturas #50–#55)
            </h2>
            <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
              Incluye Clínica Médica, Clínica Ginecológica y Obstétrica, Clínica
              Pediátrica, Clínica Quirúrgica, Clínica Psiquiátrica y Clínica de Salud
              Pública.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href={simulatorPath}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Ir al simulador
            </Link>
            <Link
              href="/internado"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Hub de Internado
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content: Cycles View or Timeline View */}
      {groupedByStage.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No se encontraron asignaturas con los filtros actuales.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelectedStage("all");
              setSelectedCycle("all");
              setSelectedStatus("all");
            }}
            className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
          >
            Restablecer filtros
          </button>
        </div>
      ) : viewMode === "timeline" ? (
        <section
          aria-label="Línea de tiempo de progresión curricular"
          className="space-y-4"
        >
          <ol className="relative space-y-6 border-l-2 border-teal-500/40 pl-6">
            {MED8ES_CYCLES.map((cycle) => {
              const stage = getStageForYear(cycle.year);
              if (selectedStage !== "all" && stage.id !== selectedStage) {
                return null;
              }
              const items =
                cycle.number === 13
                  ? filteredSubjects.filter((s) => s.cycle === 13)
                  : cycle.number === 14
                    ? []
                    : filteredSubjects.filter((s) => s.cycle === cycle.number);
              if (cycle.number === 14 && selectedCycle !== 14 && items.length === 0) {
                if (query.trim().length > 0 || selectedStatus !== "all") {
                  return null;
                }
                return (
                  <li key={cycle.number} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-teal-700 dark:border-slate-950"
                    />
                    <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-900 dark:bg-teal-950/20">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="teal">{stage.name}</Badge>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Ciclo {cycle.roman} — Internado Rotatorio (Continuación Año 7)
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        Rotaciones clínicas anuales (#50–#55) distribuidas entre los
                        Ciclos XIII y XIV previo al año de Servicio Social.
                      </p>
                    </div>
                  </li>
                );
              }
              if (items.length === 0) return null;

              const cycleUv = items.reduce((sum, s) => sum + s.uv, 0);
              const approved = items.filter(
                (s) => subjectStatuses[s.correlative] === "aprobada"
              ).length;

              return (
                <li key={cycle.number} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-teal-700 dark:border-slate-950"
                  />
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="teal">{stage.name}</Badge>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Ciclo {cycle.roman} · Año {cycle.year}
                        </h2>
                      </div>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {approved} / {items.length} aprobadas · {cycleUv} UV
                      </span>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map(renderSubjectCard)}
                    </div>
                  </div>
                </li>
              );
            })}

            {(selectedStage === "all" || selectedStage === "servicio_social") &&
              selectedCycle === "all" &&
              selectedStatus === "all" &&
              !query.trim() && (
                <li className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 dark:border-slate-950"
                  />
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="teal">Servicio social</Badge>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Año 8 — Servicio social
                        </h2>
                      </div>
                      <Badge variant={servicioSocialUnlocked ? "estable" : "alerta"}>
                        {servicioSocialUnlocked ? "Desbloqueado" : "Pendiente de Internado"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                      Prerrequisito: aprobar el Internado Rotatorio / Año 7 (asignaturas
                      #50–#55).
                    </p>
                  </div>
                </li>
              )}
          </ol>
        </section>
      ) : (
        <div className="space-y-10">
          {groupedByStage.map(({ stage, years, showSocialService }) => {
            const stageStats = stageProgressMap.get(stage.id);
            const yearsLabel =
              stage.years.length > 1
                ? `Años ${stage.years[0]}–${stage.years[stage.years.length - 1]}`
                : `Año ${stage.years[0]}`;

            return (
              <section
                key={stage.id}
                aria-labelledby={`stage-${stage.id}-heading`}
                className="space-y-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="teal">{yearsLabel}</Badge>
                      {stage.id === "internado" && (
                        <Badge variant={internadoUnlocked ? "estable" : "alerta"}>
                          {internadoUnlocked
                            ? "Internado Rotatorio desbloqueado"
                            : "Pendiente de Externado (Año 6)"}
                        </Badge>
                      )}
                      {stage.id === "servicio_social" && (
                        <Badge variant={servicioSocialUnlocked ? "estable" : "alerta"}>
                          {servicioSocialUnlocked
                            ? "Desbloqueado"
                            : "Pendiente de Internado"}
                        </Badge>
                      )}
                    </div>
                    <h2
                      id={`stage-${stage.id}-heading`}
                      className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                    >
                      {stage.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {stage.description}
                    </p>
                  </div>

                  {stageStats && stage.id !== "servicio_social" && (
                    <div className="text-right text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <p>
                        {stageStats.approvedSubjects} / {stageStats.totalSubjects}{" "}
                        asignaturas aprobadas
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {stageStats.earnedUv} / {stageStats.totalUv} UV (
                        {stageStats.completionPercentage}%)
                      </p>
                    </div>
                  )}
                </div>

                {showSocialService ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        Año 8 — Servicio social
                      </h3>
                      <Badge variant={servicioSocialUnlocked ? "estable" : "alerta"}>
                        {servicioSocialUnlocked
                          ? "Desbloqueado"
                          : "Pendiente de Internado"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                      Prerrequisito oficial: aprobar todas las rotaciones del{" "}
                      <strong>Internado Rotatorio / Año 7</strong> (asignaturas #50–#55,
                      100 UV).
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      El Servicio Social corresponde al año 8 obligatorio de la carrera
                      Doctorado en Medicina (7 años académicos + 1 año de Servicio Social).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {years.map(({ year, cyclesInYear }) => (
                      <section
                        key={year}
                        aria-labelledby={`year-${year}-heading`}
                        className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                          <h3
                            id={`year-${year}-heading`}
                            className="text-base font-extrabold text-slate-900 dark:text-white"
                          >
                            Año {year} {year === 7 ? "— Internado Rotatorio" : ""}
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                            {year === 7 ? "Ciclos XIII y XIV" : "2 ciclos académicos"}
                          </span>
                        </div>

                        <div className="space-y-6">
                          {cyclesInYear.map(({ cycle, subjects }) => {
                            if (cycle.number === 14) {
                              return (
                                <div
                                  key={cycle.number}
                                  className="rounded-xl border border-dashed border-teal-300 bg-teal-50/50 p-4 dark:border-teal-800 dark:bg-teal-950/20"
                                >
                                  <h4 className="text-sm font-extrabold text-teal-900 dark:text-teal-300">
                                    Ciclo XIV — Continuación Internado Rotatorio (Año 7)
                                  </h4>
                                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                                    Las 6 rotaciones clínicas anuales (#50 a #55, 80 UV
                                    totales) se cursan de forma continua durante los
                                    Ciclos XIII y XIV.
                                  </p>
                                </div>
                              );
                            }

                            if (subjects.length === 0) return null;

                            return (
                              <div key={cycle.number} className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                                    Ciclo {cycle.roman}{" "}
                                    {cycle.isInternado
                                      ? "– XIV (Internado Rotatorio)"
                                      : ""}
                                  </h4>
                                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                    {subjects.length} asignaturas ·{" "}
                                    {subjects.reduce((sum, s) => sum + s.uv, 0)} UV
                                  </span>
                                </div>
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                  {subjects.map(renderSubjectCard)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
