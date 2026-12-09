"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CAREER_STAGES,
  getStageForYear,
} from "@/data/med8es-pensum";
import {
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
    subjectProgress,
    stageProgress,
    internadoUnlocked,
    setSubjectStatus,
    getSubjectContentProgress,
  } = usePortal();

  const [query, setQuery] = useState("");
  const [selectedStage, setSelectedStage] = useState<CareerStageId | "all">("all");
  const [selectedStatus, setSelectedStatus] = useState<SubjectStatus | "all">("all");
  const [viewMode, setViewMode] = useState<"stages" | "timeline">("stages");

  const simulatorPath = getInternadoSimulatorPath();

  const subjectById = useMemo(
    () => new Map<number, Subject>(state.subjects.map((s) => [s.correlative, s])),
    [state.subjects]
  );

  const stageProgressMap = useMemo(
    () => new Map(stageProgress.map((p) => [p.id, p])),
    [stageProgress]
  );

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

      if (!q) return true;
      return (
        normalizeText(subject.code).includes(q) ||
        normalizeText(subject.name).includes(q) ||
        normalizeText(subject.prerequisiteNote ?? "").includes(q) ||
        String(subject.correlative) === q
      );
    });
  }, [state.subjects, subjectStatuses, selectedStage, selectedStatus, query]);

  const groupedByStage = useMemo(() => {
    const hasNarrowFilter =
      query.trim().length > 0 || selectedStatus !== "all";

    return CAREER_STAGES.filter(
      (stage) => selectedStage === "all" || stage.id === selectedStage
    )
      .map((stage) => {
        if (stage.id === "servicio_social") {
          const showSocialService =
            selectedStage === "servicio_social" || !hasNarrowFilter;
          return {
            stage,
            subjects: [] as Subject[],
            showSocialService,
          };
        }

        const subjects = filteredSubjects.filter((s) => stage.years.includes(s.year));
        return {
          stage,
          subjects,
          showSocialService: false,
        };
      })
      .filter((entry) => entry.subjects.length > 0 || entry.showSocialService);
  }, [filteredSubjects, selectedStage, selectedStatus, query]);

  const renderSubjectCard = (subject: Subject) => {
    const status = subjectStatuses[subject.correlative] ?? "no_iniciada";
    const meta = STATUS_META[status];
    const isBlocked = status === "bloqueada";
    const blockingPrereqs = isBlocked
      ? getBlockingPrerequisites(subject.correlative, state.subjects, subjectStatuses)
      : [];
    const contentProgress = getSubjectContentProgress(subject.correlative);
    const stageName = getStageForYear(subject.year).name;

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
            Etapa: {stageName}
            {subject.porValidar ? " · Por validar" : ""}
          </p>

          {/* Prerequisites */}
          <div className="mt-2.5 flex flex-wrap gap-1">
            {subject.prerequisites.length === 0 ? (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Prerreq: {subject.prerequisiteNote ?? "Ninguno"}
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

        {/* Interactive Status Controls */}
        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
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
              <Badge variant="teal">Doctorado en Medicina</Badge>
              <Badge variant="neutral">
                {subjectProgress.approvedSubjects} / {subjectProgress.totalSubjects} aprobadas
              </Badge>
              <Badge variant={subjectProgress.blockedSubjects > 0 ? "alerta" : "estable"}>
                {subjectProgress.blockedSubjects} bloqueadas
              </Badge>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Asignaturas — Doctorado en Medicina
            </h1>
            <p className="mt-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
              Etapas: Preclínica, Externado, Internado y Servicio social
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Avance actual:{" "}
              <strong>
                {subjectProgress.approvedSubjects} / {subjectProgress.totalSubjects} asignaturas aprobadas
              </strong>{" "}
              ({subjectProgress.completionPercentage}%).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setViewMode("stages")}
              aria-pressed={viewMode === "stages"}
              className={`min-h-10 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                viewMode === "stages"
                  ? "border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-600"
                  : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              }`}
            >
              Vista por Etapas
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
              <option value="all">Todos los estados</option>
              <option value="no_iniciada">No iniciada</option>
              <option value="en_curso">En curso</option>
              <option value="aprobada">Aprobada</option>
              <option value="bloqueada">Bloqueada</option>
            </select>
          </div>
        </div>
      </section>

      {/* Internado Rotatorio Highlight Banner */}
      <section
        aria-labelledby="malla-internado-banner"
        className="rounded-2xl border border-teal-300 bg-gradient-to-r from-teal-50 via-white to-sky-50 p-5 shadow-xs dark:border-teal-800 dark:from-teal-950/40 dark:via-slate-900 dark:to-slate-900 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Etapa Internado</Badge>
              <Badge variant={internadoUnlocked ? "estable" : "alerta"}>
                {internadoUnlocked ? "Desbloqueado" : "Bloqueado hasta aprobar Externado"}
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

      {/* Main Content: Stages View or Timeline View */}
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
              setSelectedStatus("all");
            }}
            className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
          >
            Restablecer filtros
          </button>
        </div>
      ) : viewMode === "timeline" ? (
        <section
          aria-label="Línea de tiempo de progresión por etapas"
          className="space-y-4"
        >
          <ol className="relative space-y-6 border-l-2 border-teal-500/40 pl-6">
            {groupedByStage.map(({ stage, subjects, showSocialService }) => {
              if (showSocialService) {
                return (
                  <li key={stage.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 dark:border-slate-950"
                    />
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="teal">Servicio social</Badge>
                          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            Servicio social
                          </h2>
                        </div>
                        <Badge variant={servicioSocialUnlocked ? "estable" : "alerta"}>
                          {servicioSocialUnlocked ? "Desbloqueado" : "Pendiente de Internado"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                        Prerrequisito: aprobar el Internado Rotatorio (asignaturas #50–#55).
                      </p>
                    </div>
                  </li>
                );
              }

              const approved = subjects.filter(
                (s) => subjectStatuses[s.correlative] === "aprobada"
              ).length;

              return (
                <li key={stage.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-teal-700 dark:border-slate-950"
                  />
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="teal">{stage.name}</Badge>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {stage.description}
                        </h2>
                      </div>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {approved} / {subjects.length} aprobadas
                      </span>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {subjects.map(renderSubjectCard)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <div className="space-y-10">
          {groupedByStage.map(({ stage, subjects, showSocialService }) => {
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
                            : "Pendiente de Externado"}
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
                        {stageStats.completionPercentage}% completado
                      </p>
                    </div>
                  )}
                </div>

                {showSocialService ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        Servicio social
                      </h3>
                      <Badge variant={servicioSocialUnlocked ? "estable" : "alerta"}>
                        {servicioSocialUnlocked
                          ? "Desbloqueado"
                          : "Pendiente de Internado"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                      Prerrequisito: aprobar todas las rotaciones del{" "}
                      <strong>Internado Rotatorio</strong> (asignaturas #50–#55).
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Etapa posterior al Internado Rotatorio en Doctorado en Medicina.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {subjects.map(renderSubjectCard)}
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
