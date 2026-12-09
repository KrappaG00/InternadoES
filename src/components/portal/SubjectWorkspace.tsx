"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SubjectGlossary } from "@/components/portal/SubjectGlossary";
import { TheoryReaderEditor } from "@/components/portal/TheoryReaderEditor";
import { Badge } from "@/components/ui/Badge";
import { getStageForYear } from "@/data/med8es-pensum";
import { getInternadoSimulatorPath } from "@/lib/routes";
import { usePortal } from "@/lib/portal/store";
import type {
  CognitiveLevel,
  DifficultyLevel,
  FlashcardType,
  SubjectStatus,
} from "@/types/portal";

type WorkspaceTab = "teoria" | "preguntas" | "flashcards" | "glosario";

const TAB_ORDER: WorkspaceTab[] = ["teoria", "preguntas", "flashcards", "glosario"];
const ITEMS_PER_PAGE = 25;

const STATUS_BADGE: Record<SubjectStatus, { label: string; variant: "neutral" | "teal" | "estable" | "critico" }> = {
  no_iniciada: { label: "No iniciada", variant: "neutral" },
  en_curso: { label: "En curso", variant: "teal" },
  aprobada: { label: "Aprobada", variant: "estable" },
  bloqueada: { label: "Bloqueada", variant: "critico" },
};

export function SubjectWorkspace({ subjectId }: { subjectId: number }) {
  const {
    state,
    subjectStatuses,
    loadingSubjects,
    ensureSubjectLoaded,
    getSubjectContentProgress,
    addTheoryChapter,
    addReference,
    addCitation,
    addFigure,
    addGlossaryTerm,
    addNote,
    toggleBookmark,
    toggleOfflineSubject,
  } = usePortal();

  useEffect(() => {
    void ensureSubjectLoaded(subjectId);
  }, [subjectId, ensureSubjectLoaded]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("teoria");

  // Preguntas filters & pagination
  const [qSearch, setQSearch] = useState("");
  const [qDifficulty, setQDifficulty] = useState<DifficultyLevel | "ALL">("ALL");
  const [qCognitive, setQCognitive] = useState<CognitiveLevel | "ALL">("ALL");
  const [qPage, setQPage] = useState(1);
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});

  // Flashcards filters & pagination
  const [fcSearch, setFcSearch] = useState("");
  const [fcType, setFcType] = useState<FlashcardType | "ALL">("ALL");
  const [fcDifficulty, setFcDifficulty] = useState<DifficultyLevel | "ALL">("ALL");
  const [fcPage, setFcPage] = useState(1);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});

  const subject = useMemo(
    () => state.subjects.find((s) => s.correlative === subjectId),
    [state.subjects, subjectId]
  );

  const progress = useMemo(
    () => getSubjectContentProgress(subjectId),
    [getSubjectContentProgress, subjectId]
  );

  const chapters = useMemo(
    () => state.theoryChapters.filter((c) => c.subjectId === subjectId),
    [state.theoryChapters, subjectId]
  );
  const references = useMemo(
    () => state.references.filter((r) => r.subjectId === subjectId),
    [state.references, subjectId]
  );
  const citations = useMemo(() => {
    const chapterIds = new Set(chapters.map((c) => c.id));
    return state.citations.filter((c) => chapterIds.has(c.chapterId));
  }, [state.citations, chapters]);
  const figures = useMemo(
    () => state.figures.filter((f) => f.subjectId === subjectId),
    [state.figures, subjectId]
  );
  const subjectQuestions = useMemo(
    () => state.questions.filter((q) => q.subjectId === subjectId),
    [state.questions, subjectId]
  );
  const subjectFlashcards = useMemo(
    () => state.flashcards.filter((f) => f.subjectId === subjectId),
    [state.flashcards, subjectId]
  );
  const subjectGlossary = useMemo(
    () => state.glossaryTerms.filter((g) => g.subjectId === subjectId),
    [state.glossaryTerms, subjectId]
  );
  const subjectNotes = useMemo(
    () => state.personalNotes.filter((n) => n.subjectId === subjectId),
    [state.personalNotes, subjectId]
  );

  const filteredQuestions = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    return subjectQuestions.filter((item) => {
      if (qDifficulty !== "ALL" && item.difficulty !== qDifficulty) return false;
      if (qCognitive !== "ALL" && item.cognitiveLevel !== qCognitive) return false;
      if (!q) return true;
      return (
        item.stem.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q)
      );
    });
  }, [subjectQuestions, qSearch, qDifficulty, qCognitive]);

  const filteredFlashcards = useMemo(() => {
    const q = fcSearch.trim().toLowerCase();
    return subjectFlashcards.filter((item) => {
      if (fcType !== "ALL" && item.type !== fcType) return false;
      if (fcDifficulty !== "ALL" && item.difficulty !== fcDifficulty) return false;
      if (!q) return true;
      return (
        item.front.toLowerCase().includes(q) ||
        item.back.toLowerCase().includes(q)
      );
    });
  }, [subjectFlashcards, fcSearch, fcType, fcDifficulty]);

  const qTotalPages = Math.max(1, Math.ceil(filteredQuestions.length / ITEMS_PER_PAGE));
  const safeQPage = Math.min(qPage, qTotalPages);
  const paginatedQuestions = useMemo(() => {
    const start = (safeQPage - 1) * ITEMS_PER_PAGE;
    return filteredQuestions.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredQuestions, safeQPage]);

  const fcTotalPages = Math.max(1, Math.ceil(filteredFlashcards.length / ITEMS_PER_PAGE));
  const safeFcPage = Math.min(fcPage, fcTotalPages);
  const paginatedFlashcards = useMemo(() => {
    const start = (safeFcPage - 1) * ITEMS_PER_PAGE;
    return filteredFlashcards.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredFlashcards, safeFcPage]);

  useEffect(() => {
    setQPage(1);
  }, [qSearch, qDifficulty, qCognitive, subjectId]);

  useEffect(() => {
    setFcPage(1);
  }, [fcSearch, fcType, fcDifficulty, subjectId]);

  if (!subject) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <p className="text-sm text-red-700 dark:text-red-400">
          Asignatura no encontrada.
        </p>
        <Link href="/malla" className="mt-2 inline-block text-sm text-teal-700 underline">
          Volver a la Malla Curricular
        </Link>
      </div>
    );
  }

  const status = subjectStatuses[subject.correlative] ?? "no_iniciada";
  const statusInfo = STATUS_BADGE[status];
  const isOffline = state.offlineSubjects.includes(subject.correlative);
  const subjectBookmarkId = `subject-${subject.correlative}`;
  const isSubjectBookmarked = state.bookmarks.includes(subjectBookmarkId);

  const pct = (current: number, target: number) =>
    Math.min(100, Math.round((current / target) * 1000) / 10);

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = TAB_ORDER[(idx + 1) % TAB_ORDER.length];
      if (next) setActiveTab(next);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length];
      if (prev) setActiveTab(prev);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Breadcrumb & Header */}
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <nav aria-label="Ruta de navegación" className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Link href="/" className="hover:underline">
            Inicio
          </Link>
          <span>/</span>
          <Link href="/malla" className="hover:underline">
            Malla Curricular
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            #{subject.correlative} {subject.code}
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">#{subject.correlative}</Badge>
              <Badge variant="neutral">{subject.code}</Badge>
              <Badge variant="teal">{getStageForYear(subject.year).name}</Badge>
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
              {subject.isInternado && (
                <Badge variant="alerta">Internado Rotatorio (Ciclos XIII–XIV)</Badge>
              )}
              {subject.porValidar && (
                <Badge variant="neutral">Correlativo por validar</Badge>
              )}
              {loadingSubjects[subject.correlative] && (
                <Badge variant="teal">Cargando contenido...</Badge>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
              {subject.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Ciclo {subject.cycleLabel ?? subject.cycle} (Año {subject.year}) •{" "}
              <strong>{subject.uv} UV</strong> • Prerrequisitos:{" "}
              {subject.prerequisiteNote ??
                (subject.prerequisites.length > 0
                  ? subject.prerequisites.join(", ")
                  : "Ninguno")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleBookmark(subjectBookmarkId)}
              aria-pressed={isSubjectBookmarked}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isSubjectBookmarked
                  ? "border border-amber-300 bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
                  : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {isSubjectBookmarked ? "Marcador activo" : "Marcar asignatura"}
            </button>
            <button
              type="button"
              onClick={() => toggleOfflineSubject(subject.correlative)}
              aria-pressed={isOffline}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                isOffline
                  ? "border border-emerald-300 bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {isOffline ? "Guardado offline" : "Modo offline"}
            </button>
          </div>
        </div>

        {/* Overall Completion Bar */}
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Avance hacia mínimos académicos de asignatura</span>
            <span>{progress.completionPercentage}%</span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-teal-600 transition-all"
              style={{ width: `${Math.min(100, Math.max(2, progress.completionPercentage))}%` }}
            />
          </div>
        </div>
      </header>

      {/* 4 Mandatory Tabs with Counts vs Minimum Targets */}
      <div
        role="tablist"
        aria-label="Secciones de la asignatura"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {(
          [
            {
              id: "teoria" as const,
              label: "Teoría",
              count: progress.theoryWordCount,
              target: progress.theoryTarget,
              unit: "palabras",
            },
            {
              id: "preguntas" as const,
              label: "Preguntas",
              count: progress.questionsCount,
              target: progress.questionsTarget,
              unit: "reactivos",
            },
            {
              id: "flashcards" as const,
              label: "Flashcards",
              count: progress.flashcardsCount,
              target: progress.flashcardsTarget,
              unit: "tarjetas",
            },
            {
              id: "glosario" as const,
              label: "Glosario",
              count: progress.glossaryCount,
              target: progress.glossaryTarget,
              unit: "términos",
            },
          ] as const
        ).map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          const tabPct = pct(tab.count, tab.target);
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`flex flex-col items-start rounded-xl border p-4 text-left transition ${
                isSelected
                  ? "border-teal-600 bg-teal-50/70 shadow-sm dark:border-teal-500 dark:bg-teal-950/40"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {tab.label}
                </span>
                <Badge variant={isSelected ? "teal" : "neutral"}>{tabPct}%</Badge>
              </div>
              <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {tab.count.toLocaleString("en-US")} / {tab.target.toLocaleString("en-US")} {tab.unit}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {activeTab === "teoria" && (
        <div id="panel-teoria" role="tabpanel" aria-labelledby="tab-teoria">
          <TheoryReaderEditor
            subject={subject}
            chapters={chapters}
            references={references}
            citations={citations}
            figures={figures}
            bookmarks={state.bookmarks}
            notes={subjectNotes}
            isOffline={isOffline}
            onToggleBookmark={toggleBookmark}
            onToggleOffline={toggleOfflineSubject}
            onAddNote={addNote}
            onAddChapter={addTheoryChapter}
            onAddReference={addReference}
            onAddCitation={addCitation}
            onAddFigure={addFigure}
          />
        </div>
      )}

      {activeTab === "preguntas" && (
        <div id="panel-preguntas" role="tabpanel" aria-labelledby="tab-preguntas" className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Banco de Preguntas ({subjectQuestions.length} / 3,000 mínimo)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Preguntas de opción múltiple (6 opciones A–F) con retroalimentación razonada.
                </p>
              </div>
              <Link
                href={`/simuladores?subject=${subject.correlative}`}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Abrir en Simuladores
              </Link>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-3">
              <input
                type="search"
                value={qSearch}
                onChange={(e) => setQSearch(e.target.value)}
                placeholder="Buscar enunciado o explicación..."
                aria-label="Buscar preguntas"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <select
                value={qDifficulty}
                onChange={(e) => setQDifficulty(e.target.value as DifficultyLevel | "ALL")}
                aria-label="Filtrar por dificultad"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="ALL">Todas las dificultades</option>
                <option value="basica">Básica</option>
                <option value="intermedia">Intermedia</option>
                <option value="avanzada">Avanzada</option>
              </select>
              <select
                value={qCognitive}
                onChange={(e) => setQCognitive(e.target.value as CognitiveLevel | "ALL")}
                aria-label="Filtrar por nivel cognitivo"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="ALL">Todos los niveles cognitivos</option>
                <option value="recordar">Recordar</option>
                <option value="comprender">Comprender</option>
                <option value="aplicar">Aplicar</option>
                <option value="analizar">Analizar</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {paginatedQuestions.map((q, idx) => {
              const revealed = Boolean(revealedQuestions[q.id]);
              const globalIdx = (safeQPage - 1) * ITEMS_PER_PAGE + idx + 1;
              return (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="teal">#{globalIdx}</Badge>
                      <Badge variant="neutral">{q.difficulty}</Badge>
                      <Badge variant="neutral">{q.cognitiveLevel}</Badge>
                      <Badge variant="alerta">{q.reviewStatus}</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedQuestions((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      {revealed ? "Ocultar respuesta" : "Ver respuesta y explicación"}
                    </button>
                  </div>
                  <p className="mt-2 font-medium text-slate-900 dark:text-slate-100">{q.stem}</p>
                  <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-xs">
                    {(Object.entries(q.options) as Array<[string, string]>).map(([letter, text]) => (
                      <li
                        key={letter}
                        className={`rounded-lg border px-3 py-2 ${
                          revealed && letter === q.correctOption
                            ? "border-emerald-400 bg-emerald-50 font-semibold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200"
                            : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300"
                        }`}
                      >
                        <strong>{letter}.</strong> {text}
                      </li>
                    ))}
                  </ul>
                  {revealed && (
                    <div className="mt-3 rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-950 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
                      <strong>Explicación ({q.correctOption}):</strong> {q.explanation}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {qTotalPages > 1 && (
            <nav
              aria-label="Paginación de preguntas"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="text-slate-600 dark:text-slate-400">
                Página <strong>{safeQPage}</strong> de <strong>{qTotalPages}</strong> ({filteredQuestions.length.toLocaleString("es-ES")} preguntas)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeQPage <= 1}
                  onClick={() => setQPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safeQPage >= qTotalPages}
                  onClick={() => setQPage((p) => Math.min(qTotalPages, p + 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Siguiente
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {activeTab === "flashcards" && (
        <div id="panel-flashcards" role="tabpanel" aria-labelledby="tab-flashcards" className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Flashcards de Repetición Espaciada ({subjectFlashcards.length} / 1,760 mínimo)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Tarjetas compatibles con SM-2 y FSRS para consolidación a largo plazo.
                </p>
              </div>
              <Link
                href={`/flashcards?subject=${subject.correlative}`}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Estudiar en Flashcards
              </Link>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-3">
              <input
                type="search"
                value={fcSearch}
                onChange={(e) => setFcSearch(e.target.value)}
                placeholder="Buscar anverso o reverso..."
                aria-label="Buscar flashcards"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <select
                value={fcType}
                onChange={(e) => setFcType(e.target.value as FlashcardType | "ALL")}
                aria-label="Filtrar por tipo de flashcard"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="ALL">Todos los tipos</option>
                <option value="basica">Básica</option>
                <option value="cloze">Cloze</option>
                <option value="imagen">Imagen</option>
                <option value="caso_clinico">Caso clínico</option>
                <option value="definicion">Definición</option>
              </select>
              <select
                value={fcDifficulty}
                onChange={(e) => setFcDifficulty(e.target.value as DifficultyLevel | "ALL")}
                aria-label="Filtrar por dificultad de flashcard"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="ALL">Todas las dificultades</option>
                <option value="basica">Básica</option>
                <option value="intermedia">Intermedia</option>
                <option value="avanzada">Avanzada</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {paginatedFlashcards.map((fc) => {
              const flipped = Boolean(flippedCards[fc.id]);
              return (
                <article
                  key={fc.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        <Badge variant="teal">{fc.type}</Badge>
                        <Badge variant="neutral">{fc.difficulty}</Badge>
                      </div>
                      <span className="text-[11px] uppercase text-slate-500">{fc.algorithm}</span>
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {fc.front}
                    </p>
                    {flipped && (
                      <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                        {fc.back}
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500">{fc.review_status}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFlippedCards((prev) => ({ ...prev, [fc.id]: !prev[fc.id] }))
                      }
                      className="rounded-md bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
                    >
                      {flipped ? "Ocultar reverso" : "Mostrar respuesta"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {fcTotalPages > 1 && (
            <nav
              aria-label="Paginación de flashcards"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="text-slate-600 dark:text-slate-400">
                Página <strong>{safeFcPage}</strong> de <strong>{fcTotalPages}</strong> ({filteredFlashcards.length.toLocaleString("es-ES")} flashcards)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeFcPage <= 1}
                  onClick={() => setFcPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={safeFcPage >= fcTotalPages}
                  onClick={() => setFcPage((p) => Math.min(fcTotalPages, p + 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Siguiente
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {activeTab === "glosario" && (
        <div id="panel-glosario" role="tabpanel" aria-labelledby="tab-glosario">
          <SubjectGlossary
            subject={subject}
            terms={subjectGlossary}
            references={references}
            onAddTerm={addGlossaryTerm}
            onJumpToTheory={() => setActiveTab("teoria")}
          />
        </div>
      )}

      {/* Supplementary Resources Footer */}
      <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Recursos complementarios de la asignatura
        </h2>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
          <Link
            href={`/simuladores?subject=${subject.correlative}`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Simulador de {subject.code}
          </Link>
          <Link
            href={`/flashcards?subject=${subject.correlative}`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Mazo SM-2 / FSRS de {subject.code}
          </Link>
          <Link
            href="/planificador"
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Planificar estudio
          </Link>
          {subject.isInternado && (
            <Link
              href={getInternadoSimulatorPath()}
              className="rounded-lg bg-teal-700 px-3 py-2 text-white hover:bg-teal-800"
            >
              Simulador de Examen de Admisión al Internado
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
