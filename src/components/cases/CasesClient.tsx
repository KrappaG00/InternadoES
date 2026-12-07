"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  TopicIdSchema,
  type AreaId,
  type ClinicalCase,
  type Difficulty,
  type TopicId,
} from "@/types/medical";
import { loadCases } from "@/lib/data/loader";
import {
  applyCaseDecision,
  getCaseDebrief,
  resetCase,
  startCase,
  type CaseState,
} from "@/lib/cases/engine";
import {
  AREA_MAP,
  AREA_STYLES,
  MANIFEST,
  TOPIC_MAP,
  normalizeSearch,
} from "@/components/data/manifestData";
import { Badge } from "@/components/ui/Badge";
import { LoadingState } from "@/components/ui/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PatientMonitor } from "./PatientMonitor";
import { DecisionNode } from "./DecisionNode";
import { CaseDebrief } from "./CaseDebrief";

export function CasesClient() {
  const searchParams = useSearchParams();

  const initialTopic = useMemo<TopicId | "all">(() => {
    const t = searchParams.get("topic");
    const parsed = TopicIdSchema.safeParse(t);
    return parsed.success ? parsed.data : "mi-hta";
  }, [searchParams]);

  const [selectedArea, setSelectedArea] = useState<AreaId | "all">(
    initialTopic === "all" ? "all" : TOPIC_MAP[initialTopic].areaId
  );
  const [selectedTopic, setSelectedTopic] = useState<TopicId | "all">(
    initialTopic
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    Difficulty | "all"
  >("all");
  const [selectedSetting, setSelectedSetting] = useState<string>("all");
  const [query, setQuery] = useState("");

  const [cases, setCases] = useState<ClinicalCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [caseState, setCaseState] = useState<CaseState | null>(null);
  const [awaitingContinue, setAwaitingContinue] = useState(false);
  const [showDebrief, setShowDebrief] = useState(false);

  const fetchCases = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const targetTopics: TopicId[] =
        selectedTopic !== "all"
          ? [selectedTopic]
          : selectedArea !== "all"
            ? [...AREA_MAP[selectedArea].topicIds]
            : MANIFEST.topics.map((t) => t.id);

      const settled = await Promise.allSettled(
        targetTopics.map((id) => loadCases(id))
      );

      const loaded: ClinicalCase[] = [];
      for (const item of settled) {
        if (item.status === "fulfilled") {
          loaded.push(...item.value);
        }
      }

      setCases(loaded);
      if (loaded.length === 0) {
        setErrorMsg(
          "Los casos clínicos para la selección actual aún no están disponibles."
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los casos clínicos."
      );
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, [selectedArea, selectedTopic]);

  useEffect(() => {
    void fetchCases();
  }, [fetchCases]);

  const availableTopics = useMemo(() => {
    if (selectedArea === "all") return MANIFEST.topics;
    return MANIFEST.topics.filter((t) => t.areaId === selectedArea);
  }, [selectedArea]);

  const availableSettings = useMemo(() => {
    const set = new Set<string>();
    for (const c of cases) {
      set.add(c.setting);
    }
    return Array.from(set).sort();
  }, [cases]);

  const filteredCases = useMemo(() => {
    const q = normalizeSearch(query);
    return cases.filter((c) => {
      if (selectedArea !== "all" && c.areaId !== selectedArea) return false;
      if (selectedTopic !== "all" && c.topicId !== selectedTopic) return false;
      if (selectedDifficulty !== "all" && c.difficulty !== selectedDifficulty)
        return false;
      if (selectedSetting !== "all" && c.setting !== selectedSetting)
        return false;
      if (!q) return true;
      return (
        normalizeSearch(c.title).includes(q) ||
        normalizeSearch(c.initialPresentation).includes(q) ||
        normalizeSearch(c.setting).includes(q)
      );
    });
  }, [
    cases,
    selectedArea,
    selectedTopic,
    selectedDifficulty,
    selectedSetting,
    query,
  ]);

  const handleOpenCase = (c: ClinicalCase) => {
    setCaseState(startCase(c));
    setAwaitingContinue(false);
    setShowDebrief(false);
  };

  const handleSelectOption = (optionId: string) => {
    if (!caseState) return;
    const nextState = applyCaseDecision(caseState, optionId);
    setCaseState(nextState);
    setAwaitingContinue(true);
  };

  const handleContinue = () => {
    if (!caseState) return;
    setAwaitingContinue(false);
    if (caseState.isCompleted) {
      setShowDebrief(true);
    }
  };

  const handleResetCase = () => {
    if (!caseState) return;
    setCaseState(resetCase(caseState.clinicalCase));
    setAwaitingContinue(false);
    setShowDebrief(false);
  };

  const handleBackToCatalog = () => {
    setCaseState(null);
    setAwaitingContinue(false);
    setShowDebrief(false);
  };

  // Active Case Runner View
  if (caseState) {
    const c = caseState.clinicalCase;
    const areaStyle = AREA_STYLES[c.areaId];
    const currentNode =
      caseState.currentNodeId !== null
        ? c.nodes[caseState.currentNodeId] ?? null
        : null;
    const lastEntry =
      caseState.timeline[caseState.timeline.length - 1] ?? null;

    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${areaStyle.badgeBg} ${areaStyle.badgeText} ${areaStyle.border}`}
              >
                {AREA_MAP[c.areaId].name} · {TOPIC_MAP[c.topicId].title}
              </span>
              <Badge variant="neutral">{c.setting}</Badge>
              <Badge variant="neutral">Dificultad: {c.difficulty}</Badge>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
              {c.title}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetCase}
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Reiniciar caso
            </button>
            <button
              type="button"
              onClick={handleBackToCatalog}
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              ← Volver al catálogo
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Persistent Patient Monitor */}
          <div className="lg:col-span-5 xl:col-span-4">
            <div className="lg:sticky lg:top-20">
              <PatientMonitor
                profile={c.patientProfile}
                vitals={caseState.currentVitals}
                delta={caseState.lastDelta}
                unlockedFindings={caseState.unlockedFindings}
              />
            </div>
          </div>

          {/* Decision Tree / Debrief */}
          <div className="space-y-5 lg:col-span-7 xl:col-span-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Presentación Inicial
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {c.initialPresentation}
              </p>
            </div>

            {showDebrief ? (
              <CaseDebrief
                debrief={getCaseDebrief(caseState)}
                topicId={c.topicId}
                onReset={handleResetCase}
                onBackToCatalog={handleBackToCatalog}
              />
            ) : (
              <DecisionNode
                node={currentNode}
                stepNumber={caseState.timeline.length + 1}
                lastEntry={lastEntry}
                awaitingContinue={awaitingContinue}
                isCompleted={caseState.isCompleted}
                onSelectOption={handleSelectOption}
                onContinue={handleContinue}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Catalog View
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Badge variant="teal">Simulación Clínica Interactiva (1,200 Casos)</Badge>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Casos Clínicos con Reacción en Tiempo Real
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cada decisión modifica los signos vitales del paciente, desbloquea
          hallazgos y ofrece retroalimentación fisiopatológica inmediata.
        </p>
      </div>

      {/* Filters */}
      <section
        aria-label="Filtros de casos clínicos"
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label
            htmlFor="cases-area"
            className="block text-xs font-bold text-slate-700"
          >
            Especialidad
          </label>
          <select
            id="cases-area"
            value={selectedArea}
            onChange={(e) => {
              const nextArea = e.target.value as AreaId | "all";
              setSelectedArea(nextArea);
              setSelectedTopic("all");
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todas las especialidades</option>
            {MANIFEST.areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="cases-topic"
            className="block text-xs font-bold text-slate-700"
          >
            Tema
          </label>
          <select
            id="cases-topic"
            value={selectedTopic}
            onChange={(e) =>
              setSelectedTopic(e.target.value as TopicId | "all")
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todos los temas</option>
            {availableTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.number}. {t.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="cases-difficulty"
            className="block text-xs font-bold text-slate-700"
          >
            Dificultad
          </label>
          <select
            id="cases-difficulty"
            value={selectedDifficulty}
            onChange={(e) =>
              setSelectedDifficulty(e.target.value as Difficulty | "all")
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todas</option>
            <option value="basico">Básico</option>
            <option value="intermedio">Intermedio</option>
            <option value="avanzado">Avanzado</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="cases-setting"
            className="block text-xs font-bold text-slate-700"
          >
            Escenario
          </label>
          <select
            id="cases-setting"
            value={selectedSetting}
            onChange={(e) => setSelectedSetting(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Todos</option>
            {availableSettings.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="cases-search"
            className="block text-xs font-bold text-slate-700"
          >
            Buscar caso
          </label>
          <input
            id="cases-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Título o cuadro clínico..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </section>

      {loading && <LoadingState message="Cargando casos clínicos..." />}

      {!loading && errorMsg && cases.length === 0 && (
        <EmptyState
          title="Casos clínicos aún no disponibles"
          description={errorMsg}
          onRetry={fetchCases}
          actionHref="/"
          actionLabel="Volver al Temario"
        />
      )}

      {!loading && cases.length > 0 && filteredCases.length === 0 && (
        <EmptyState
          title="Sin coincidencias"
          description="Ningún caso clínico coincide con los filtros seleccionados."
          onRetry={() => {
            setSelectedDifficulty("all");
            setSelectedSetting("all");
            setQuery("");
          }}
        />
      )}

      {!loading && filteredCases.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredCases.map((c) => {
            const areaStyle = AREA_STYLES[c.areaId];
            return (
              <article
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-300"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold ${areaStyle.badgeBg} ${areaStyle.badgeText} ${areaStyle.border}`}
                    >
                      {TOPIC_MAP[c.topicId]?.title}
                    </span>
                    <Badge variant="neutral">{c.difficulty}</Badge>
                  </div>
                  <h2 className="mt-3 text-base font-extrabold text-slate-900">
                    {c.title}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-teal-800">
                    {c.setting} · {c.patientProfile.sex === "F" ? "F" : "M"},{" "}
                    {c.patientProfile.age} años
                  </p>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {c.initialPresentation}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenCase(c)}
                    className="min-h-10 w-full rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    Iniciar Caso Clínico →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
