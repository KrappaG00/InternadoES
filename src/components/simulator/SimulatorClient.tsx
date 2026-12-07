"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AreaIdSchema,
  TopicIdSchema,
  type MCQ,
  type TopicId,
} from "@/types/medical";
import { loadMcqs } from "@/lib/data/loader";
import {
  createExamSession,
  drawNextInfiniteQuestion,
  gradeExamSession,
  type ExamQuestion,
  type ExamResult,
  type ExamSession,
} from "@/lib/simulator/engine";
import {
  clearSession,
  isSessionPersistenceEnabled,
  loadEphemeralData,
  saveEphemeralData,
  setSessionPersistenceEnabled,
} from "@/lib/privacy/session";
import { AREA_MAP, MANIFEST, TOPIC_MAP } from "@/components/data/manifestData";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { ExamConfig, type ExamConfigValues } from "./ExamConfig";
import { QuestionCard } from "./QuestionCard";
import { QuestionGrid } from "./QuestionGrid";
import { ResultsSummary } from "./ResultsSummary";

const SESSION_STORAGE_KEY = "active_simulator_state";

interface PersistedSimState {
  session: ExamSession;
  questions: ExamQuestion[];
  answers: Record<string, string>;
  flaggedIds: string[];
  currentIndex: number;
  elapsedSeconds: number;
  scopeLabel: string;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function SimulatorClient() {
  const searchParams = useSearchParams();

  const initialConfig = useMemo<ExamConfigValues>(() => {
    const topicParam = searchParams.get("topic");
    const areaParam = searchParams.get("area");
    const parsedTopic = TopicIdSchema.safeParse(topicParam);
    const parsedArea = AreaIdSchema.safeParse(areaParam);

    if (parsedTopic.success) {
      return {
        scope: "tema",
        areaId: TOPIC_MAP[parsedTopic.data].areaId,
        topicId: parsedTopic.data,
        count: 25,
        customCount: 15,
        infinite: false,
        mode: "estudio",
      };
    }
    if (parsedArea.success) {
      const firstTopic = MANIFEST.areas.find((a) => a.id === parsedArea.data)
        ?.topicIds[0] ?? "mi-hta";
      return {
        scope: "area",
        areaId: parsedArea.data,
        topicId: firstTopic,
        count: 25,
        customCount: 15,
        infinite: false,
        mode: "estudio",
      };
    }
    return {
      scope: "completo",
      areaId: "medicina-interna",
      topicId: "mi-hta",
      count: 25,
      customCount: 15,
      infinite: false,
      mode: "estudio",
    };
  }, [searchParams]);

  const [config, setConfig] = useState<ExamConfigValues>(initialConfig);
  const [sessionPersistence, setSessionPersistence] = useState(false);
  const [sessionClearedNotice, setSessionClearedNotice] = useState<string | null>(
    null
  );

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [session, setSession] = useState<ExamSession | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [scopeLabel, setScopeLabel] = useState("Simulacro Completo MINSAL 2027");
  const [showGrid, setShowGrid] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);

  // Restore opt-in session if user enabled it
  useEffect(() => {
    const enabled = isSessionPersistenceEnabled();
    setSessionPersistence(enabled);
    if (enabled) {
      const saved = loadEphemeralData<PersistedSimState>(SESSION_STORAGE_KEY);
      if (saved && saved.session && saved.questions.length > 0) {
        setSession(saved.session);
        setQuestions(saved.questions);
        setAnswers(saved.answers ?? {});
        setFlaggedIds(new Set(saved.flaggedIds ?? []));
        setCurrentIndex(saved.currentIndex ?? 0);
        setElapsedSeconds(saved.elapsedSeconds ?? 0);
        setScopeLabel(saved.scopeLabel ?? "Simulacro MINSAL 2027");
      }
    }
  }, []);

  // Sync opt-in persistence
  useEffect(() => {
    if (!session || result) return;
    if (sessionPersistence) {
      saveEphemeralData<PersistedSimState>(SESSION_STORAGE_KEY, {
        session,
        questions,
        answers,
        flaggedIds: Array.from(flaggedIds),
        currentIndex,
        elapsedSeconds,
        scopeLabel,
      });
    }
  }, [
    sessionPersistence,
    session,
    questions,
    answers,
    flaggedIds,
    currentIndex,
    elapsedSeconds,
    scopeLabel,
    result,
  ]);

  // Active timer
  useEffect(() => {
    if (!session || result) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, result]);

  const handleTogglePersistence = (enabled: boolean) => {
    setSessionPersistenceEnabled(enabled);
    setSessionPersistence(enabled);
  };

  const handleClearSession = () => {
    clearSession();
    setSessionPersistence(false);
    setSession(null);
    setQuestions([]);
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setElapsedSeconds(0);
    setResult(null);
    setSessionClearedNotice(
      "Sesión y progreso temporal eliminados de este navegador."
    );
    setTimeout(() => setSessionClearedNotice(null), 5000);
  };

  const handleStart = async () => {
    setLoading(true);
    setLoadError(null);

    try {
      let targetTopicIds: TopicId[] = [];
      let label = "Simulacro Completo MINSAL 2027";

      if (config.scope === "tema") {
        targetTopicIds = [config.topicId];
        label = TOPIC_MAP[config.topicId].title;
      } else if (config.scope === "area") {
        targetTopicIds = [...AREA_MAP[config.areaId].topicIds];
        label = AREA_MAP[config.areaId].name;
      } else {
        targetTopicIds = MANIFEST.topics.map((t) => t.id);
      }

      const settled = await Promise.allSettled(
        targetTopicIds.map((id) => loadMcqs(id))
      );

      const pool: MCQ[] = [];
      for (const item of settled) {
        if (item.status === "fulfilled") {
          pool.push(...item.value);
        }
      }

      if (pool.length === 0) {
        setLoadError(
          `Aún no hay preguntas cargadas para "${label}". Selecciona otro tema o vuelve más tarde.`
        );
        return;
      }

      const newSession = createExamSession(pool, {
        count: config.count,
        customCount: config.customCount,
        infinite: config.count === "libre" && config.infinite,
        mode: config.mode,
      });

      setSession(newSession);
      setQuestions(newSession.questions);
      setAnswers({});
      setFlaggedIds(new Set());
      setCurrentIndex(0);
      setElapsedSeconds(0);
      setScopeLabel(label);
      setResult(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Error al iniciar el simulador."
      );
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = questions[currentIndex];
  const isInfinite = Boolean(
    session?.config.count === "libre" && session?.config.infinite
  );

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
    },
    [currentQuestion]
  );

  const handleToggleFlag = useCallback(() => {
    if (!currentQuestion) return;
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(currentQuestion.id)) {
        next.delete(currentQuestion.id);
      } else {
        next.add(currentQuestion.id);
      }
      return next;
    });
  }, [currentQuestion]);

  const handleNext = useCallback(() => {
    if (!session) return;
    if (isInfinite && currentIndex === questions.length - 1) {
      const nextQ = drawNextInfiniteQuestion(session);
      setQuestions((prev) => [...prev, nextQ]);
      setCurrentIndex((prev) => prev + 1);
      return;
    }
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [session, isInfinite, currentIndex, questions.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const finalizeExam = useCallback(() => {
    if (!session) return;
    setConfirmFinishOpen(false);
    const graded = gradeExamSession(session, answers, elapsedSeconds, questions);
    setResult(graded);
  }, [session, answers, elapsedSeconds, questions]);

  const handleFinishRequest = () => {
    const unanswered = questions.filter((q) => !answers[q.id]).length;
    if (unanswered > 0) {
      setConfirmFinishOpen(true);
    } else {
      finalizeExam();
    }
  };

  // Keyboard navigation: 1-6, A-F, ArrowLeft, ArrowRight
  useEffect(() => {
    if (!session || result || !currentQuestion) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
        return;
      }

      const keyUpper = e.key.toUpperCase();
      const letterIdx = ["A", "B", "C", "D", "E", "F"].indexOf(keyUpper);
      const numIdx = ["1", "2", "3", "4", "5", "6"].indexOf(e.key);
      const idx = letterIdx >= 0 ? letterIdx : numIdx;

      if (idx >= 0) {
        const opt = currentQuestion.shuffledOptions[idx];
        if (opt) {
          handleSelectOption(opt.id);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [session, result, currentQuestion, handleNext, handlePrev, handleSelectOption]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {loadError && (
        <EmptyState
          title="Preguntas no disponibles para este alcance"
          description={loadError}
          onRetry={() => setLoadError(null)}
          actionHref="/"
          actionLabel="Volver al Temario"
        />
      )}

      {!session && !loadError && (
        <ExamConfig
          values={config}
          onChange={setConfig}
          onStart={() => void handleStart()}
          loading={loading}
          sessionPersistence={sessionPersistence}
          onTogglePersistence={handleTogglePersistence}
          onClearSession={handleClearSession}
          sessionClearedNotice={sessionClearedNotice}
        />
      )}

      {session && !result && currentQuestion && (
        <div className="space-y-5">
          {/* Active Exam Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-extrabold text-slate-900">
                {scopeLabel}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                ⏱ {formatTimer(elapsedSeconds)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGrid((prev) => !prev)}
                aria-expanded={showGrid}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                {showGrid ? "Ocultar mapa" : "Mapa de preguntas"}
              </button>
              <button
                type="button"
                onClick={handleFinishRequest}
                className="min-h-9 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                Finalizar y Evaluar
              </button>
            </div>
          </div>

          {showGrid && (
            <QuestionGrid
              questions={questions}
              currentIndex={currentIndex}
              answers={answers}
              flaggedIds={flaggedIds}
              onJump={(idx) => setCurrentIndex(idx)}
            />
          )}

          <QuestionCard
            question={currentQuestion}
            questionNumber={currentIndex + 1}
            totalQuestions={isInfinite ? null : questions.length}
            selectedOptionId={answers[currentQuestion.id]}
            isFlagged={flaggedIds.has(currentQuestion.id)}
            mode={session.config.mode}
            onSelectOption={handleSelectOption}
            onToggleFlag={handleToggleFlag}
          />

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Anterior
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={!isInfinite && currentIndex >= questions.length - 1}
              className="min-h-10 rounded-xl bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isInfinite && currentIndex === questions.length - 1
                ? "Siguiente pregunta →"
                : "Siguiente →"}
            </button>
          </div>
        </div>
      )}

      {session && result && (
        <ResultsSummary
          result={result}
          questions={questions}
          answers={answers}
          flaggedIds={flaggedIds}
          scopeLabel={scopeLabel}
          onRestart={() => {
            setSession(null);
            setResult(null);
            setQuestions([]);
            setAnswers({});
            setFlaggedIds(new Set());
          }}
        />
      )}

      <Modal
        open={confirmFinishOpen}
        onClose={() => setConfirmFinishOpen(false)}
        title="¿Finalizar simulacro?"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm leading-relaxed text-slate-700">
          Todavía tienes preguntas sin responder. Si finalizas ahora, las
          preguntas omitidas contarán como no respondidas en tu calificación.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setConfirmFinishOpen(false)}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Seguir respondiendo
          </button>
          <button
            type="button"
            onClick={finalizeExam}
            className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
          >
            Finalizar ahora
          </button>
        </div>
      </Modal>
    </div>
  );
}
