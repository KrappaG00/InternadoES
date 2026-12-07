import type { AreaId, MCQ, MCQOption, TopicId } from "@/types/medical";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;
export type OptionLetter = (typeof OPTION_LETTERS)[number];

export type ExamCountPreset = 10 | 25 | 50 | 100 | 200 | 500 | "libre";
export type ExamMode = "estudio" | "examen";

export interface ExamConfig {
  count: ExamCountPreset;
  customCount?: number;
  mode: ExamMode;
  infinite?: boolean;
}

export interface ShuffledOption extends MCQOption {
  letter: OptionLetter;
}

export interface ExamQuestion extends MCQ {
  shuffledOptions: ShuffledOption[];
  correctLetter: OptionLetter;
}

export interface ExamSession {
  id: string;
  config: ExamConfig;
  questions: ExamQuestion[];
  pool: readonly MCQ[];
  createdAt: string;
}

export interface BreakdownEntry {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
}

export interface MissedQuestionDetail {
  question: ExamQuestion;
  selectedOptionId: string | null;
  selectedLetter: OptionLetter | null;
  selectedText: string | null;
  correctLetter: OptionLetter;
  correctText: string;
}

export interface ExamResult {
  sessionId: string;
  mode: ExamMode;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  gradeOnTen: number;
  elapsedSeconds: number;
  byArea: Partial<Record<AreaId, BreakdownEntry>>;
  byTopic: Partial<Record<TopicId, BreakdownEntry>>;
  missedQuestions: MissedQuestionDetail[];
  completedAt: string;
}

/**
 * Unbiased Fisher-Yates (Knuth) shuffle. Returns a new array without mutating input.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i]!;
    result[i] = result[j]!;
    result[j] = tmp;
  }
  return result;
}

export function shuffleQuestionOptions(
  question: MCQ,
  rng: () => number = Math.random
): ExamQuestion {
  const shuffled = fisherYatesShuffle(question.options, rng);
  let correctLetter: OptionLetter | null = null;

  const shuffledOptions: ShuffledOption[] = shuffled.map((opt, idx) => {
    const letter = OPTION_LETTERS[idx];
    if (!letter) {
      throw new Error(
        `Question ${question.id} has ${shuffled.length} options; expected 6.`
      );
    }
    if (opt.id === question.correctOptionId) {
      correctLetter = letter;
    }
    return {
      ...opt,
      letter,
    };
  });

  if (!correctLetter) {
    throw new Error(
      `Question ${question.id} correctOptionId "${question.correctOptionId}" not found in options.`
    );
  }

  return {
    ...question,
    shuffledOptions,
    correctLetter,
  };
}

function generateSessionId(rng: () => number): string {
  const rand = Math.floor(rng() * 1_000_000_000)
    .toString(36)
    .padStart(6, "0");
  return `sim-${Date.now().toString(36)}-${rand}`;
}

export function createExamSession(
  questions: readonly MCQ[],
  config: ExamConfig,
  rng: () => number = Math.random
): ExamSession {
  if (questions.length === 0) {
    throw new Error(
      "No hay preguntas disponibles para iniciar el simulador."
    );
  }

  // First Fisher-Yates shuffle: randomize question order
  const shuffledPool = fisherYatesShuffle(questions, rng);

  let targetCount: number;
  if (config.count === "libre") {
    if (config.infinite) {
      // Serve initial batch of 1 shuffled question; caller draws more via drawNextInfiniteQuestion
      targetCount = 1;
    } else if (
      typeof config.customCount === "number" &&
      Number.isFinite(config.customCount)
    ) {
      targetCount = Math.max(
        1,
        Math.min(Math.floor(config.customCount), shuffledPool.length)
      );
    } else {
      targetCount = shuffledPool.length;
    }
  } else {
    targetCount = Math.min(config.count, shuffledPool.length);
  }

  const selected = shuffledPool.slice(0, targetCount);
  // Second Fisher-Yates shuffle: randomize the 6 options (A-F) for every question
  const examQuestions = selected.map((q) => shuffleQuestionOptions(q, rng));

  return {
    id: generateSessionId(rng),
    config,
    questions: examQuestions,
    pool: shuffledPool,
    createdAt: new Date().toISOString(),
  };
}

export function drawNextInfiniteQuestion(
  session: ExamSession,
  rng: () => number = Math.random
): ExamQuestion {
  const index = Math.floor(rng() * session.pool.length);
  const picked = session.pool[index];
  if (!picked) {
    throw new Error("Question pool is empty.");
  }
  return shuffleQuestionOptions(picked, rng);
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function gradeExamSession(
  session: ExamSession,
  answers: Readonly<Record<string, string>>,
  elapsedSeconds = 0,
  questionsOverride?: readonly ExamQuestion[]
): ExamResult {
  const questions = questionsOverride ?? session.questions;
  const totalQuestions = questions.length;

  let answeredCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const byArea: Partial<Record<AreaId, BreakdownEntry>> = {};
  const byTopic: Partial<Record<TopicId, BreakdownEntry>> = {};
  const missedQuestions: MissedQuestionDetail[] = [];

  for (const q of questions) {
    const selectedOptionId = answers[q.id] ?? null;
    const isAnswered = selectedOptionId !== null && selectedOptionId !== "";
    const isCorrect = isAnswered && selectedOptionId === q.correctOptionId;

    if (!byArea[q.areaId]) {
      byArea[q.areaId] = {
        total: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        percentage: 0,
      };
    }
    if (!byTopic[q.topicId]) {
      byTopic[q.topicId] = {
        total: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        percentage: 0,
      };
    }

    const areaEntry = byArea[q.areaId]!;
    const topicEntry = byTopic[q.topicId]!;
    areaEntry.total += 1;
    topicEntry.total += 1;

    if (!isAnswered) {
      unansweredCount += 1;
      areaEntry.unanswered += 1;
      topicEntry.unanswered += 1;
    } else {
      answeredCount += 1;
      if (isCorrect) {
        correctCount += 1;
        areaEntry.correct += 1;
        topicEntry.correct += 1;
      } else {
        incorrectCount += 1;
        areaEntry.incorrect += 1;
        topicEntry.incorrect += 1;
      }
    }

    if (!isCorrect) {
      const selectedOpt = isAnswered
        ? q.shuffledOptions.find((o) => o.id === selectedOptionId) ?? null
        : null;
      const correctOpt = q.shuffledOptions.find(
        (o) => o.id === q.correctOptionId
      );
      missedQuestions.push({
        question: q,
        selectedOptionId,
        selectedLetter: selectedOpt?.letter ?? null,
        selectedText: selectedOpt?.text ?? null,
        correctLetter: q.correctLetter,
        correctText: correctOpt?.text ?? "",
      });
    }
  }

  for (const entry of Object.values(byArea)) {
    if (entry && entry.total > 0) {
      entry.percentage = roundTwo((entry.correct / entry.total) * 100);
    }
  }
  for (const entry of Object.values(byTopic)) {
    if (entry && entry.total > 0) {
      entry.percentage = roundTwo((entry.correct / entry.total) * 100);
    }
  }

  const percentage =
    totalQuestions > 0 ? roundTwo((correctCount / totalQuestions) * 100) : 0;
  const gradeOnTen =
    totalQuestions > 0 ? roundTwo((correctCount / totalQuestions) * 10) : 0;

  return {
    sessionId: session.id,
    mode: session.config.mode,
    totalQuestions,
    answeredCount,
    correctCount,
    incorrectCount,
    unansweredCount,
    percentage,
    gradeOnTen,
    elapsedSeconds: Number.isFinite(elapsedSeconds)
      ? Math.max(0, Math.floor(elapsedSeconds))
      : 0,
    byArea,
    byTopic,
    missedQuestions,
    completedAt: new Date().toISOString(),
  };
}
