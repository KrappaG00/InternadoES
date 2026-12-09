import { SUBJECT_CONTENT_MINIMUMS } from "@/data/med8es-pensum";
import { validateApa7Chapter } from "@/lib/portal/apa7";
import { validateFigureMetadata } from "@/lib/portal/images";
import type {
  Citation,
  ContentProgress,
  Figure,
  Flashcard,
  GlossaryTerm,
  PortalQuestion,
  Reference,
  TheoryChapter,
} from "@/types/portal";

export interface SubjectContentData {
  theoryChapters: TheoryChapter[];
  questions: PortalQuestion[];
  flashcards: Flashcard[];
  glossaryTerms: GlossaryTerm[];
  figures: Figure[];
  references: Reference[];
  citations?: Citation[];
}

export interface DetailedContentProgress extends ContentProgress {
  unvalidatedReferencesCount: number;
  unlicensedFiguresCount: number;
  hasApa7Blockers: boolean;
  hasFigureBlockers: boolean;
}

export function computeSubjectContentProgress(
  subjectId: number,
  data: SubjectContentData
): DetailedContentProgress {
  const subjectChapters = data.theoryChapters.filter((c) => c.subjectId === subjectId);
  const subjectQuestions = data.questions.filter((q) => q.subjectId === subjectId);
  const subjectFlashcards = data.flashcards.filter((f) => f.subjectId === subjectId);
  const subjectGlossary = data.glossaryTerms.filter((g) => g.subjectId === subjectId);
  const subjectFigures = data.figures.filter((f) => f.subjectId === subjectId);
  const subjectReferences = data.references.filter((r) => r.subjectId === subjectId);

  const theoryWordCount = subjectChapters.reduce(
    (sum, c) => sum + (Number.isFinite(c.wordCount) ? Math.max(0, c.wordCount) : 0),
    0
  );
  const questionsCount = subjectQuestions.length;
  const flashcardsCount = subjectFlashcards.length;
  const glossaryCount = subjectGlossary.length;
  const figuresCount = subjectFigures.length;
  const referencesCount = subjectReferences.length;

  const theoryTarget = SUBJECT_CONTENT_MINIMUMS.theoryWords;
  const questionsTarget = SUBJECT_CONTENT_MINIMUMS.questions;
  const flashcardsTarget = SUBJECT_CONTENT_MINIMUMS.flashcards;
  const glossaryTarget = SUBJECT_CONTENT_MINIMUMS.glossaryTerms;

  const tPct = Math.min(1, theoryWordCount / theoryTarget);
  const qPct = Math.min(1, questionsCount / questionsTarget);
  const fPct = Math.min(1, flashcardsCount / flashcardsTarget);
  const gPct = Math.min(1, glossaryCount / glossaryTarget);

  const rawCompletionPercentage =
    Math.round(((tPct + qPct + fPct + gPct) / 4) * 10000) / 100;

  let unvalidatedReferencesCount = 0;
  for (const ref of subjectReferences) {
    if (!ref.valid) {
      unvalidatedReferencesCount += 1;
    }
  }

  let hasChapterApa7Errors = false;
  if (data.citations && subjectChapters.length > 0) {
    for (const ch of subjectChapters) {
      const apaResult = validateApa7Chapter(ch, subjectReferences, data.citations);
      if (!apaResult.valid) {
        hasChapterApa7Errors = true;
        break;
      }
    }
  }

  let unlicensedFiguresCount = 0;
  for (const fig of subjectFigures) {
    const figValidation = validateFigureMetadata(fig);
    if (!figValidation.valid) {
      unlicensedFiguresCount += 1;
    }
  }

  const hasApa7Blockers = unvalidatedReferencesCount > 0 || hasChapterApa7Errors;
  const hasFigureBlockers = unlicensedFiguresCount > 0;

  const meetsMinimums =
    theoryWordCount >= theoryTarget &&
    questionsCount >= questionsTarget &&
    flashcardsCount >= flashcardsTarget &&
    glossaryCount >= glossaryTarget;

  const canMarkComplete = meetsMinimums && !hasApa7Blockers && !hasFigureBlockers;
  const completionPercentage = canMarkComplete
    ? rawCompletionPercentage
    : Math.min(99, rawCompletionPercentage);

  return {
    subjectId,
    theoryWordCount,
    theoryTarget,
    questionsCount,
    questionsTarget,
    flashcardsCount,
    flashcardsTarget,
    glossaryCount,
    glossaryTarget,
    figuresCount,
    referencesCount,
    completionPercentage,
    canMarkComplete,
    unvalidatedReferencesCount,
    unlicensedFiguresCount,
    hasApa7Blockers,
    hasFigureBlockers,
  };
}

export function getCompletenessBlockers(
  progress: ContentProgress &
    Partial<
      Pick<
        DetailedContentProgress,
        | "unvalidatedReferencesCount"
        | "unlicensedFiguresCount"
        | "hasApa7Blockers"
        | "hasFigureBlockers"
      >
    >
): string[] {
  const blockers: string[] = [];

  if (progress.theoryWordCount < progress.theoryTarget) {
    const missing = progress.theoryTarget - progress.theoryWordCount;
    blockers.push(
      `Teoría insuficiente: ${progress.theoryWordCount.toLocaleString("es-ES")} / ${progress.theoryTarget.toLocaleString("es-ES")} palabras (faltan ${missing.toLocaleString("es-ES")} palabras).`
    );
  }

  if (progress.questionsCount < progress.questionsTarget) {
    const missing = progress.questionsTarget - progress.questionsCount;
    blockers.push(
      `Banco de preguntas insuficiente: ${progress.questionsCount.toLocaleString("es-ES")} / ${progress.questionsTarget.toLocaleString("es-ES")} preguntas de 6 opciones (faltan ${missing.toLocaleString("es-ES")}).`
    );
  }

  if (progress.flashcardsCount < progress.flashcardsTarget) {
    const missing = progress.flashcardsTarget - progress.flashcardsCount;
    blockers.push(
      `Flashcards insuficientes: ${progress.flashcardsCount.toLocaleString("es-ES")} / ${progress.flashcardsTarget.toLocaleString("es-ES")} tarjetas (faltan ${missing.toLocaleString("es-ES")}).`
    );
  }

  if (progress.glossaryCount < progress.glossaryTarget) {
    const missing = progress.glossaryTarget - progress.glossaryCount;
    blockers.push(
      `Glosario insuficiente: ${progress.glossaryCount.toLocaleString("es-ES")} / ${progress.glossaryTarget.toLocaleString("es-ES")} términos (faltan ${missing.toLocaleString("es-ES")}).`
    );
  }

  if (progress.hasApa7Blockers || (progress.unvalidatedReferencesCount ?? 0) > 0) {
    blockers.push(
      `Referencias o citas APA 7 pendientes de validación (${progress.unvalidatedReferencesCount ?? 1} incidencia(s)).`
    );
  }

  if (progress.hasFigureBlockers || (progress.unlicensedFiguresCount ?? 0) > 0) {
    blockers.push(
      `Figuras sin licencia, atribución o texto alternativo completo (${progress.unlicensedFiguresCount ?? 1} figura(s)).`
    );
  }

  return blockers;
}
