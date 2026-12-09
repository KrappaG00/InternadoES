"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { SUBJECT_CONTENT_MINIMUMS, CAREER_STAGES, getStageForYear } from "@/data/med8es-pensum";
import { usePortal } from "@/lib/portal/store";
import {
  detectDuplicateFlashcards,
  exportFlashcardsCsv,
  exportFlashcardsJson,
  getFlashcardMasteryStatus,
  parseFlashcardsCsv,
  scheduleNextReviewFSRS,
  scheduleNextReviewSM2,
  toFlashcardUpdates,
  type FsrsRating,
  type Sm2Quality,
} from "@/lib/portal/srs";
import type {
  CareerStageId,
  DifficultyLevel,
  Flashcard,
  FlashcardType,
} from "@/types/portal";

const TYPE_LABELS: Record<FlashcardType, string> = {
  basica: "Básica",
  cloze: "Cloze",
  imagen: "Imagen",
  caso_clinico: "Caso clínico",
  definicion: "Definición",
};

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  basica: "Básica",
  intermedia: "Intermedia",
  avanzada: "Avanzada",
};

type ViewTab = "estudiar" | "crear" | "importar";
type SrsAlgorithm = "sm2" | "fsrs";

function formatClozeFront(text: string, revealed: boolean): string {
  if (revealed) {
    return text.replace(/\{\{c\d+::(.*?)\}\}/g, "[$1]");
  }
  return text.replace(/\{\{c\d+::(.*?)\}\}/g, "[ ... ]");
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function triggerTextDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function FlashcardsView() {
  const {
    state,
    addFlashcard,
    reviewFlashcard,
    importBatch,
    ensureSubjectLoaded,
    ensureSubjectsLoaded,
  } = usePortal();

  const [activeTab, setActiveTab] = useState<ViewTab>("estudiar");
  const [selectedStage, setSelectedStage] = useState<CareerStageId | "all">("all");
  const [selectedSubject, setSelectedSubject] = useState<number | "all">("all");
  const [selectedType, setSelectedType] = useState<FlashcardType | "all">("all");
  const [algorithm, setAlgorithm] = useState<SrsAlgorithm>("sm2");
  const [searchQuery, setSearchQuery] = useState("");
  const [dueOnly, setDueOnly] = useState(false);

  // Study session state
  const [cardIndex, setCardIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  // Create / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSubjectId, setFormSubjectId] = useState<number>(1);
  const [formType, setFormType] = useState<FlashcardType>("basica");
  const [formDifficulty, setFormDifficulty] = useState<DifficultyLevel>("basica");
  const [formFront, setFormFront] = useState("");
  const [formBack, setFormBack] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formSource, setFormSource] = useState("");
  const [formMessage, setFormMessage] = useState<{
    kind: "error" | "success";
    text: string;
  } | null>(null);

  // Import / Export state
  const [importSubjectId, setImportSubjectId] = useState<number>(1);
  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [importText, setImportText] = useState("");
  const [importReport, setImportReport] = useState<{
    imported: number;
    rejectedDuplicates: number;
    errors: string[];
  } | null>(null);

  useEffect(() => {
    if (selectedSubject !== "all") {
      void ensureSubjectLoaded(selectedSubject);
    } else if (selectedStage !== "all") {
      const stageIds = state.subjects
        .filter((s) => getStageForYear(s.year).id === selectedStage)
        .map((s) => s.correlative);
      void ensureSubjectsLoaded(stageIds);
    } else {
      void ensureSubjectLoaded(1);
    }
  }, [
    selectedSubject,
    selectedStage,
    state.subjects,
    ensureSubjectLoaded,
    ensureSubjectsLoaded,
  ]);

  useEffect(() => {
    if (activeTab !== "estudiar") return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  const subjectMap = useMemo(() => {
    const map = new Map<number, (typeof state.subjects)[number]>();
    for (const s of state.subjects) {
      map.set(s.correlative, s);
    }
    return map;
  }, [state.subjects]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowMs = Date.now();

    return state.flashcards.filter((card) => {
      const subj = subjectMap.get(card.subjectId);
      if (selectedStage !== "all" && (!subj || getStageForYear(subj.year).id !== selectedStage)) {
        return false;
      }
      if (selectedSubject !== "all" && card.subjectId !== selectedSubject) {
        return false;
      }
      if (selectedType !== "all" && card.type !== selectedType) {
        return false;
      }
      if (dueOnly) {
        const dueMs = new Date(card.dueDate).getTime();
        if (Number.isFinite(dueMs) && dueMs > nowMs) {
          return false;
        }
      }
      if (q) {
        const haystack = `${card.front} ${card.back} ${card.tags.join(" ")} ${subj?.name ?? ""} ${subj?.code ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    state.flashcards,
    subjectMap,
    selectedStage,
    selectedSubject,
    selectedType,
    dueOnly,
    searchQuery,
  ]);

  const safeIndex =
    filteredCards.length > 0 ? cardIndex % filteredCards.length : 0;
  const activeCard = filteredCards[safeIndex] ?? null;
  const activeSubject = activeCard
    ? subjectMap.get(activeCard.subjectId)
    : selectedSubject !== "all"
      ? subjectMap.get(selectedSubject)
      : subjectMap.get(1);

  const stats = useMemo(() => {
    let nuevas = 0;
    let enRevision = 0;
    let dominadas = 0;
    for (const card of filteredCards) {
      const status = getFlashcardMasteryStatus(card);
      if (status === "nueva") nuevas++;
      else if (status === "dominada") dominadas++;
      else enRevision++;
    }
    const precision =
      sessionReviewed > 0
        ? Math.round((sessionCorrect / sessionReviewed) * 100)
        : 0;
    return { nuevas, enRevision, dominadas, precision };
  }, [filteredCards, sessionReviewed, sessionCorrect]);

  const progressSubjectId =
    selectedSubject !== "all"
      ? selectedSubject
      : activeCard?.subjectId ?? 1;
  const progressSubject = subjectMap.get(progressSubjectId);
  const subjectCardsCount = useMemo(
    () => state.flashcards.filter((c) => c.subjectId === progressSubjectId).length,
    [state.flashcards, progressSubjectId]
  );
  const subjectTarget = SUBJECT_CONTENT_MINIMUMS.flashcards;
  const subjectProgressPct = Math.min(
    100,
    Math.round((subjectCardsCount / subjectTarget) * 10000) / 100
  );

  const handleSm2Rate = (quality: Sm2Quality) => {
    if (!activeCard) return;
    const result = scheduleNextReviewSM2(activeCard, quality, new Date());
    reviewFlashcard(activeCard.id, toFlashcardUpdates(result));
    setSessionReviewed((prev) => prev + 1);
    if (quality >= 3) {
      setSessionCorrect((prev) => prev + 1);
    }
    setLastFeedback(
      `SM-2: próximo repaso en ${result.intervalDays} día(s) · Estado: ${
        result.status === "dominada" ? "Dominada" : "En revisión"
      }`
    );
    setIsRevealed(false);
    setCardIndex((prev) =>
      filteredCards.length > 1 ? (prev + 1) % filteredCards.length : 0
    );
  };

  const handleFsrsRate = (rating: FsrsRating) => {
    if (!activeCard) return;
    const result = scheduleNextReviewFSRS(activeCard, rating, new Date());
    reviewFlashcard(activeCard.id, toFlashcardUpdates(result));
    setSessionReviewed((prev) => prev + 1);
    if (rating >= 2) {
      setSessionCorrect((prev) => prev + 1);
    }
    setLastFeedback(
      `FSRS: estabilidad ${result.stability?.toFixed(1) ?? "—"} d · próximo repaso en ${result.intervalDays} día(s)`
    );
    setIsRevealed(false);
    setCardIndex((prev) =>
      filteredCards.length > 1 ? (prev + 1) % filteredCards.length : 0
    );
  };

  const fsrsPreviews = useMemo(() => {
    if (!activeCard) return null;
    const now = new Date();
    return {
      1: scheduleNextReviewFSRS(activeCard, 1, now).intervalDays,
      2: scheduleNextReviewFSRS(activeCard, 2, now).intervalDays,
      3: scheduleNextReviewFSRS(activeCard, 3, now).intervalDays,
      4: scheduleNextReviewFSRS(activeCard, 4, now).intervalDays,
    };
  }, [activeCard]);

  const handleCreateOrUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormMessage(null);

    const frontTrimmed = formFront.trim();
    const backTrimmed = formBack.trim();
    if (!frontTrimmed || !backTrimmed) {
      setFormMessage({
        kind: "error",
        text: "El frente y el reverso son obligatorios.",
      });
      return;
    }

    const dupCheck = detectDuplicateFlashcards(state.flashcards, {
      id: editingId ?? undefined,
      front: frontTrimmed,
      back: backTrimmed,
    });

    if (dupCheck.isDuplicate) {
      setFormMessage({
        kind: "error",
        text:
          dupCheck.message ??
          "Tarjeta rechazada por duplicidad o alta similitud (>= 85%).",
      });
      return;
    }

    const tags = formTags
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    const nowIso = new Date().toISOString();

    if (editingId) {
      reviewFlashcard(editingId, {
        subjectId: formSubjectId,
        type: formType,
        difficulty: formDifficulty,
        front: frontTrimmed,
        back: backTrimmed,
        imageUrl: formImageUrl.trim() || undefined,
        tags,
        source: formSource.trim() || "Edición manual Med8ES",
        review_status: "en_revision",
      });
      setFormMessage({
        kind: "success",
        text: "Flashcard actualizada correctamente.",
      });
      setEditingId(null);
    } else {
      const newCard: Flashcard = {
        id: `fc-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subjectId: formSubjectId,
        type: formType,
        front: frontTrimmed,
        back: backTrimmed,
        imageUrl: formImageUrl.trim() || undefined,
        tags,
        difficulty: formDifficulty,
        source: formSource.trim() || "Creación manual Med8ES",
        review_status: "borrador",
        created_at: nowIso,
        algorithm,
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        dueDate: nowIso,
        lapses: 0,
        state: "new",
      };
      addFlashcard(newCard);
      setFormMessage({
        kind: "success",
        text: "Flashcard creada y añadida al mazo.",
      });
    }

    setFormFront("");
    setFormBack("");
    setFormImageUrl("");
    setFormTags("");
    setFormSource("");
  };

  const startEditCard = (card: Flashcard) => {
    setEditingId(card.id);
    setFormSubjectId(card.subjectId);
    setFormType(card.type);
    setFormDifficulty(card.difficulty);
    setFormFront(card.front);
    setFormBack(card.back);
    setFormImageUrl(card.imageUrl ?? "");
    setFormTags(card.tags.join(", "));
    setFormSource(card.source);
    setFormMessage(null);
    setActiveTab("crear");
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setImportReport(null);

    if (!importText.trim()) {
      setImportReport({
        imported: 0,
        rejectedDuplicates: 0,
        errors: ["Pega contenido CSV o JSON antes de importar."],
      });
      return;
    }

    let candidates: Flashcard[] = [];
    const errors: string[] = [];

    if (importFormat === "csv") {
      const parsed = parseFlashcardsCsv(importText, importSubjectId);
      candidates = parsed.cards;
      for (const err of parsed.errors) {
        errors.push(`Fila ${err.row}: ${err.message}`);
      }
    } else {
      try {
        const parsedJson: unknown = JSON.parse(importText);
        if (!Array.isArray(parsedJson)) {
          errors.push("El JSON debe ser un arreglo de tarjetas.");
        } else {
          const nowIso = new Date().toISOString();
          parsedJson.forEach((item, idx) => {
            if (
              typeof item === "object" &&
              item !== null &&
              typeof (item as Record<string, unknown>).front === "string" &&
              typeof (item as Record<string, unknown>).back === "string"
            ) {
              const rec = item as Record<string, unknown>;
              const rawType = String(rec.type ?? "basica").toLowerCase();
              const normalizedType: FlashcardType =
                rawType === "cloze" ||
                rawType === "imagen" ||
                rawType === "caso_clinico" ||
                rawType === "definicion"
                  ? rawType
                  : rawType === "definición"
                    ? "definicion"
                    : "basica";

              candidates.push({
                id: `fc-json-${importSubjectId}-${Date.now()}-${idx}`,
                subjectId:
                  typeof rec.subjectId === "number" &&
                  rec.subjectId >= 1 &&
                  rec.subjectId <= 55
                    ? rec.subjectId
                    : importSubjectId,
                type: normalizedType,
                front: String(rec.front).trim(),
                back: String(rec.back).trim(),
                tags: Array.isArray(rec.tags)
                  ? rec.tags.map((t) => String(t))
                  : [],
                difficulty:
                  rec.difficulty === "intermedia" || rec.difficulty === "avanzada"
                    ? rec.difficulty
                    : "basica",
                source:
                  typeof rec.source === "string" && rec.source.trim()
                    ? rec.source.trim()
                    : "Importación JSON",
                review_status: "borrador",
                created_at: nowIso,
                algorithm,
                easeFactor: 2.5,
                interval: 0,
                repetitions: 0,
                dueDate: nowIso,
                lapses: 0,
                state: "new",
              });
            } else {
              errors.push(`Elemento #${idx + 1}: falta 'front' o 'back'.`);
            }
          });
        }
      } catch {
        errors.push("JSON inválido. Verifica la sintaxis.");
      }
    }

    const accepted: Flashcard[] = [];
    let rejectedDuplicates = 0;

    for (const cand of candidates) {
      const check = detectDuplicateFlashcards(
        [...state.flashcards, ...accepted],
        cand
      );
      if (check.isDuplicate) {
        rejectedDuplicates++;
        if (check.message) {
          errors.push(`Rechazada por duplicidad/similitud: ${check.message}`);
        }
      } else {
        accepted.push(cand);
      }
    }

    if (accepted.length > 0) {
      importBatch({ flashcards: accepted });
    }

    setImportReport({
      imported: accepted.length,
      rejectedDuplicates,
      errors,
    });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Repetición Espaciada</Badge>
              <Badge variant="neutral">SM-2 &amp; FSRS</Badge>
              <Badge variant="estable">5 Tipos de Tarjeta</Badge>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Flashcards Médicas Med8ES (SM-2 / FSRS)
            </h1>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Estudia mazos por asignatura y etapa con algoritmos SM-2 o FSRS,
              detección automática de duplicados e importación/exportación CSV y JSON.
            </p>
          </div>

          {/* Algorithm Switcher */}
          <div
            role="group"
            aria-label="Seleccionar algoritmo de repetición espaciada"
            className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => setAlgorithm("sm2")}
              aria-pressed={algorithm === "sm2"}
              className={`min-h-10 rounded-lg px-4 py-2 text-xs font-bold transition ${
                algorithm === "sm2"
                  ? "bg-teal-700 text-white shadow-xs dark:bg-teal-600"
                  : "text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              SM-2 (0–5)
            </button>
            <button
              type="button"
              onClick={() => setAlgorithm("fsrs")}
              aria-pressed={algorithm === "fsrs"}
              className={`min-h-10 rounded-lg px-4 py-2 text-xs font-bold transition ${
                algorithm === "fsrs"
                  ? "bg-teal-700 text-white shadow-xs dark:bg-teal-600"
                  : "text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              FSRS (1–4)
            </button>
          </div>
        </div>

        {/* Progress toward 1,760 flashcards per subject */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>
              Meta de contenido en{" "}
              <strong className="text-slate-900 dark:text-white">
                {progressSubject
                  ? `${progressSubject.code} — ${progressSubject.name}`
                  : `Asignatura #${progressSubjectId}`}
              </strong>
            </span>
            <span>
              {subjectCardsCount.toLocaleString("es-SV")} /{" "}
              {subjectTarget.toLocaleString("es-SV")} flashcards ({subjectProgressPct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={subjectCardsCount}
            aria-valuemin={0}
            aria-valuemax={subjectTarget}
            aria-label="Progreso hacia 1,760 flashcards por asignatura"
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-teal-600 transition-all dark:bg-teal-500"
              style={{ width: `${Math.max(2, subjectProgressPct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Live Stats Bar */}
      <section
        aria-label="Estadísticas de estudio"
        className="grid grid-cols-2 gap-3 sm:grid-cols-5"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Nuevas
          </p>
          <p className="mt-1 text-xl font-extrabold text-sky-700 dark:text-sky-400">
            {stats.nuevas}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            En revisión
          </p>
          <p className="mt-1 text-xl font-extrabold text-amber-700 dark:text-amber-400">
            {stats.enRevision}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Dominadas
          </p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {stats.dominadas}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Precisión
          </p>
          <p className="mt-1 text-xl font-extrabold text-teal-700 dark:text-teal-400">
            {stats.precision}%
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:col-span-1">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Tiempo
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-slate-900 dark:text-white">
            {formatDuration(elapsedSeconds)}
          </p>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Modos de flashcards"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "estudiar"}
          onClick={() => setActiveTab("estudiar")}
          className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold transition ${
            activeTab === "estudiar"
              ? "bg-teal-700 text-white dark:bg-teal-600"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          }`}
        >
          Estudiar ({filteredCards.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "crear"}
          onClick={() => setActiveTab("crear")}
          className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold transition ${
            activeTab === "crear"
              ? "bg-teal-700 text-white dark:bg-teal-600"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          }`}
        >
          {editingId ? "Editar flashcard" : "Crear / Editar"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "importar"}
          onClick={() => setActiveTab("importar")}
          className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold transition ${
            activeTab === "importar"
              ? "bg-teal-700 text-white dark:bg-teal-600"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          }`}
        >
          Importar / Exportar CSV y JSON
        </button>
      </div>

      {/* Filters */}
      <section
        aria-label="Filtros de mazos"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label
            htmlFor="flash-filter-cycle"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Etapa
          </label>
          <select
            id="flash-filter-cycle"
            value={selectedStage}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedStage(val === "all" ? "all" : (val as CareerStageId));
              setCardIndex(0);
              setIsRevealed(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">Todas las etapas</option>
            {CAREER_STAGES.filter((st) => st.id !== "servicio_social").map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="flash-filter-subject"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Asignatura
          </label>
          <select
            id="flash-filter-subject"
            value={selectedSubject}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedSubject(val === "all" ? "all" : Number(val));
              setCardIndex(0);
              setIsRevealed(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">Todas las asignaturas</option>
            {state.subjects.map((s) => (
              <option key={s.correlative} value={s.correlative}>
                #{s.correlative} {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="flash-filter-type"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Tipo de tarjeta
          </label>
          <select
            id="flash-filter-type"
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value as FlashcardType | "all");
              setCardIndex(0);
              setIsRevealed(false);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">Todos los tipos</option>
            {(Object.keys(TYPE_LABELS) as FlashcardType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="flash-filter-search"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            Buscar
          </label>
          <input
            id="flash-filter-search"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCardIndex(0);
              setIsRevealed(false);
            }}
            placeholder="Buscar término, etiqueta..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex items-end">
          <label className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={dueOnly}
              onChange={(e) => {
                setDueOnly(e.target.checked);
                setCardIndex(0);
                setIsRevealed(false);
              }}
              className="h-4 w-4 accent-teal-700"
            />
            Solo tarjetas pendientes hoy
          </label>
        </div>
      </section>

      {/* Type quick-pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold text-slate-600 dark:text-slate-300">
          Tipos disponibles:
        </span>
        {(Object.keys(TYPE_LABELS) as FlashcardType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setSelectedType(selectedType === t ? "all" : t);
              setCardIndex(0);
              setIsRevealed(false);
            }}
            className={`rounded-full border px-3 py-1 font-semibold transition ${
              selectedType === t
                ? "border-teal-600 bg-teal-700 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {TYPE_LABELS[t]}
          </button>
        ))}
      </div>

      {/* TAB 1: Study Session */}
      {activeTab === "estudiar" && (
        <section className="space-y-4">
          {lastFeedback && (
            <div
              role="status"
              className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
            >
              {lastFeedback}
            </div>
          )}

          {activeCard ? (
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              {/* Card metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="teal">
                    {activeSubject
                      ? `${activeSubject.code} · ${activeSubject.name}`
                      : `Asignatura #${activeCard.subjectId}`}
                  </Badge>
                  <Badge variant="neutral">{TYPE_LABELS[activeCard.type]}</Badge>
                  <Badge variant="recuperacion">
                    {DIFFICULTY_LABELS[activeCard.difficulty]}
                  </Badge>
                  {activeCard.review_status === "borrador_ia" && (
                    <Badge
                      variant="alerta"
                      className="border-amber-400 bg-amber-50 text-amber-900"
                    >
                      Borrador para revisión
                    </Badge>
                  )}
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tarjeta {safeIndex + 1} de {filteredCards.length}
                </span>
              </div>

              {activeCard.review_status === "borrador_ia" && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                  Borrador generado con asistencia de IA, pendiente de validación.
                </p>
              )}

              {/* Front */}
              <div className="mt-6 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pregunta / Estímulo
                </p>
                <div className="text-lg font-bold leading-relaxed text-slate-900 dark:text-white sm:text-xl">
                  {activeCard.type === "cloze"
                    ? formatClozeFront(activeCard.front, isRevealed)
                    : activeCard.front}
                </div>

                {activeCard.imageUrl && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeCard.imageUrl}
                      alt={activeCard.front}
                      className="mx-auto max-h-64 rounded-lg object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Reveal or Back + Rating */}
              {!isRevealed ? (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsRevealed(true)}
                    className="min-h-11 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    Mostrar respuesta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRevealed(false);
                      setCardIndex((prev) =>
                        filteredCards.length > 1
                          ? (prev + 1) % filteredCards.length
                          : 0
                      );
                    }}
                    className="min-h-10 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Saltar tarjeta →
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-5 border-t border-slate-200 pt-6 dark:border-slate-800">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/30">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Respuesta
                    </p>
                    <p className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {activeCard.back}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      Fuente: {activeCard.source}
                    </p>
                  </div>

                  {algorithm === "sm2" ? (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Califica tu recuerdo (SM-2 · 0 a 5):
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                        {(
                          [
                            { q: 0, label: "Otra vez (0)", cls: "border-red-300 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200" },
                            { q: 1, label: "Muy difícil (1)", cls: "border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-200" },
                            { q: 2, label: "Difícil (2)", cls: "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200" },
                            { q: 3, label: "Bien (3)", cls: "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200" },
                            { q: 4, label: "Fácil (4)", cls: "border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200" },
                            { q: 5, label: "Perfecto (5)", cls: "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200" },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.q}
                            type="button"
                            onClick={() => handleSm2Rate(item.q)}
                            className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-bold transition ${item.cls}`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Califica tu recuerdo (FSRS · 1 a 4):
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {(
                          [
                            { r: 1, label: "Otra vez", cls: "border-red-300 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200" },
                            { r: 2, label: "Difícil", cls: "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200" },
                            { r: 3, label: "Bien", cls: "border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200" },
                            { r: 4, label: "Fácil", cls: "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200" },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.r}
                            type="button"
                            onClick={() => handleFsrsRate(item.r)}
                            className={`flex min-h-12 flex-col items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold transition ${item.cls}`}
                          >
                            <span>{item.label}</span>
                            <span className="text-[11px] font-medium opacity-80">
                              {fsrsPreviews ? `${fsrsPreviews[item.r]} d` : ""}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No hay flashcards que coincidan con los filtros seleccionados.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedStage("all");
                  setSelectedSubject("all");
                  setSelectedType("all");
                  setSearchQuery("");
                  setDueOnly(false);
                }}
                className="mt-3 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white"
              >
                Restablecer filtros
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Create / Edit */}
      {activeTab === "crear" && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateOrUpdateSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingId ? "Editar flashcard" : "Nueva flashcard"}
            </h2>

            {formMessage && (
              <div
                role="alert"
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  formMessage.kind === "error"
                    ? "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                    : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                }`}
              >
                {formMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="fc-form-subject"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Asignatura
                </label>
                <select
                  id="fc-form-subject"
                  value={formSubjectId}
                  onChange={(e) => setFormSubjectId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {state.subjects.map((s) => (
                    <option key={s.correlative} value={s.correlative}>
                      #{s.correlative} {s.code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fc-form-type"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Tipo
                </label>
                <select
                  id="fc-form-type"
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as FlashcardType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {(Object.keys(TYPE_LABELS) as FlashcardType[]).map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="fc-form-diff"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Dificultad
                </label>
                <select
                  id="fc-form-diff"
                  value={formDifficulty}
                  onChange={(e) =>
                    setFormDifficulty(e.target.value as DifficultyLevel)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                    (d) => (
                      <option key={d} value={d}>
                        {DIFFICULTY_LABELS[d]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fc-form-front"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Frente (para Cloze usa {"{{c1::término}}"})
              </label>
              <textarea
                id="fc-form-front"
                rows={3}
                value={formFront}
                onChange={(e) => setFormFront(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="fc-form-back"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Reverso / Respuesta
              </label>
              <textarea
                id="fc-form-back"
                rows={3}
                value={formBack}
                onChange={(e) => setFormBack(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fc-form-tags"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Etiquetas (separadas por coma)
                </label>
                <input
                  id="fc-form-tags"
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="fisiologia, renal"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label
                  htmlFor="fc-form-source"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Fuente / Referencia APA 7
                </label>
                <input
                  id="fc-form-source"
                  type="text"
                  value={formSource}
                  onChange={(e) => setFormSource(e.target.value)}
                  placeholder="Harrison (2022)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {formType === "imagen" && (
              <div>
                <label
                  htmlFor="fc-form-image"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  URL o Data URL de la imagen
                </label>
                <input
                  id="fc-form-image"
                  type="text"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://... o data:image/..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="min-h-10 rounded-xl bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                {editingId ? "Guardar cambios" : "Guardar flashcard"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setFormFront("");
                    setFormBack("");
                    setFormMessage(null);
                  }}
                  className="min-h-10 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>

          {/* Filtered deck list for editing */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Tarjetas del filtro actual ({filteredCards.length})
            </h2>
            <ul className="max-h-112 space-y-2 overflow-y-auto pr-1">
              {filteredCards.slice(0, 40).map((card) => (
                <li
                  key={card.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral">{TYPE_LABELS[card.type]}</Badge>
                      {card.review_status === "borrador_ia" && (
                        <Badge variant="alerta">Borrador para revisión</Badge>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-white">
                      {card.front}
                    </p>
                    <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                      {card.back}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditCard(card)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Editar
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* TAB 3: Import / Export */}
      {activeTab === "importar" && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleImportSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Importar Flashcards (CSV / JSON)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Detecta y rechaza automáticamente duplicados exactos o tarjetas con
              similitud Jaccard &ge; 85%.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fc-import-subject"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Asignatura destino
                </label>
                <select
                  id="fc-import-subject"
                  value={importSubjectId}
                  onChange={(e) => setImportSubjectId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {state.subjects.map((s) => (
                    <option key={s.correlative} value={s.correlative}>
                      #{s.correlative} {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="fc-import-format"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Formato
                </label>
                <select
                  id="fc-import-format"
                  value={importFormat}
                  onChange={(e) =>
                    setImportFormat(e.target.value as "csv" | "json")
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="csv">CSV (front,back,type,difficulty,tags,source)</option>
                  <option value="json">JSON (arreglo de objetos)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="fc-import-text"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Contenido CSV o JSON
              </label>
              <textarea
                id="fc-import-text"
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={
                  importFormat === "csv"
                    ? 'front,back,type,difficulty\n"¿Unidad funcional del riñón?","La nefrona","básica","básica"'
                    : '[{"front":"¿Unidad funcional del riñón?","back":"La nefrona","type":"basica"}]'
                }
                className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <button
              type="submit"
              className="min-h-10 rounded-xl bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800"
            >
              Validar e importar
            </button>

            {importReport && (
              <div
                role="status"
                className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <p className="font-bold text-slate-900 dark:text-white">
                  Importadas: {importReport.imported} · Duplicadas/Similares
                  rechazadas: {importReport.rejectedDuplicates}
                </p>
                {importReport.errors.map((err, idx) => (
                  <p key={idx} className="text-red-700 dark:text-red-300">
                    • {err}
                  </p>
                ))}
              </div>
            )}
          </form>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Exportar Mazo Actual ({filteredCards.length} tarjetas)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Descarga las tarjetas filtradas en formato CSV o JSON para respaldo
              local o intercambio académico.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  triggerTextDownload(
                    exportFlashcardsCsv(filteredCards),
                    "flashcards-med8es.csv",
                    "text/csv;charset=utf-8;"
                  )
                }
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                Exportar CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerTextDownload(
                    exportFlashcardsJson(filteredCards),
                    "flashcards-med8es.json",
                    "application/json;charset=utf-8;"
                  )
                }
                className="min-h-10 rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Exportar JSON
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
