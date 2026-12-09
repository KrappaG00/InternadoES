import type {
  DifficultyLevel,
  Flashcard,
  FlashcardType,
} from "@/types/portal";

export type Sm2Quality = 0 | 1 | 2 | 3 | 4 | 5;
export type FsrsRating = 1 | 2 | 3 | 4;
export type FlashcardMasteryStatus = "nueva" | "en_revision" | "dominada";

export interface SrsScheduleResult extends Flashcard {
  intervalDays: number;
  nextReviewAt: string;
  status: FlashcardMasteryStatus;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  isExactDuplicate: boolean;
  isHighSimilarity: boolean;
  similarity: number;
  matchedCard?: Flashcard;
  message?: string;
}

export interface CsvParseError {
  row: number;
  message: string;
}

export interface CsvFlashcardImportResult {
  cards: Flashcard[];
  errors: CsvParseError[];
}

const MS_PER_DAY = 86_400_000;
const MAX_INTERVAL_DAYS = 36500;
const MIN_STABILITY = 0.1;
const MAX_STABILITY = 36500;
const MAX_JS_DATE_MS = 8_640_000_000_000_000;

// Standard FSRS-4.5 default parameter weights
const FSRS_W = [
  0.40255, // w0: initial stability for Again
  1.18385, // w1: initial stability for Hard
  3.173,   // w2: initial stability for Good
  15.69105,// w3: initial stability for Easy
  7.1949,  // w4: initial difficulty base
  0.5345,  // w5: initial difficulty slope
  1.4604,  // w6: difficulty delta
  0.0046,  // w7: mean reversion weight
  1.54575, // w8: stability gain base
  0.1192,  // w9: stability decay exponent
  1.01925, // w10: retrievability factor
  1.9395,  // w11: fail stability base
  0.11,    // w12: fail difficulty exponent
  0.29605, // w13: fail stability exponent
  2.2698,  // w14: fail retrievability factor
  0.2315,  // w15: hard penalty
  2.9898,  // w16: easy bonus
] as const;

const FSRS_FACTOR = 19 / 81;
const FSRS_DECAY = -0.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function normalizeNow(now: Date): Date {
  const ms = now instanceof Date ? now.getTime() : Number.NaN;
  if (!Number.isFinite(ms)) {
    return new Date();
  }
  return new Date(clamp(ms, -MAX_JS_DATE_MS, MAX_JS_DATE_MS));
}

function safeNextReviewIso(baseNow: Date, intervalDays: number): string {
  const safeDays = clamp(
    Number.isFinite(intervalDays) ? Math.round(intervalDays) : 1,
    1,
    MAX_INTERVAL_DAYS
  );
  const targetMs = clamp(
    baseNow.getTime() + safeDays * MS_PER_DAY,
    -MAX_JS_DATE_MS,
    MAX_JS_DATE_MS
  );
  return new Date(targetMs).toISOString();
}

export function getFlashcardMasteryStatus(
  card: Pick<Flashcard, "repetitions" | "interval" | "lastReviewedAt">
): FlashcardMasteryStatus {
  if (!card.lastReviewedAt && card.repetitions === 0 && card.interval === 0) {
    return "nueva";
  }
  if (card.repetitions >= 3 && card.interval >= 21) {
    return "dominada";
  }
  return "en_revision";
}

export function toFlashcardUpdates(result: SrsScheduleResult): Partial<Flashcard> {
  return {
    algorithm: result.algorithm,
    easeFactor: result.easeFactor,
    interval: result.interval,
    repetitions: result.repetitions,
    dueDate: result.dueDate,
    lastReviewedAt: result.lastReviewedAt,
    lapses: result.lapses,
    stability: result.stability,
    difficultyFsrs: result.difficultyFsrs,
    state: result.state,
  };
}

/**
 * Genuine SM-2 spaced-repetition scheduler.
 * Quality scale: 0 (total blackout) to 5 (perfect recall).
 */
export function scheduleNextReviewSM2(
  card: Flashcard,
  quality: Sm2Quality,
  now: Date = new Date()
): SrsScheduleResult {
  const safeNow = normalizeNow(now);
  const prevEase = Number.isFinite(card.easeFactor) ? Math.max(1.3, card.easeFactor) : 2.5;
  const prevReps = Number.isFinite(card.repetitions) ? Math.max(0, Math.floor(card.repetitions)) : 0;
  const prevInterval = Number.isFinite(card.interval) ? Math.max(0, card.interval) : 0;
  const prevLapses = Number.isFinite(card.lapses) ? Math.max(0, Math.floor(card.lapses)) : 0;

  const qDiff = 5 - quality;
  const rawEase = prevEase + (0.1 - qDiff * (0.08 + qDiff * 0.02));
  const easeFactor = Math.max(1.3, roundTo(rawEase, 3));

  let repetitions: number;
  let intervalDays: number;
  let lapses: number;
  let state: Flashcard["state"];

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    lapses = prevLapses + 1;
    state = prevReps > 0 ? "relearning" : "learning";
  } else {
    repetitions = prevReps + 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 6;
    } else {
      intervalDays = clamp(Math.round(prevInterval * easeFactor), 1, MAX_INTERVAL_DAYS);
    }
    lapses = prevLapses;
    state = "review";
  }

  const nowIso = safeNow.toISOString();
  const nextReviewAt = safeNextReviewIso(safeNow, intervalDays);

  const updated: Flashcard = {
    ...card,
    algorithm: "sm2",
    easeFactor,
    interval: intervalDays,
    repetitions,
    dueDate: nextReviewAt,
    lastReviewedAt: nowIso,
    lapses,
    state,
  };

  return {
    ...updated,
    intervalDays,
    nextReviewAt,
    status: getFlashcardMasteryStatus(updated),
  };
}

function initialFsrsDifficulty(rating: FsrsRating): number {
  const d0 = FSRS_W[4] - Math.exp(FSRS_W[5] * (rating - 1)) + 1;
  return roundTo(clamp(d0, 1, 10), 3);
}

/**
 * Genuine FSRS-style stability/difficulty spaced-repetition scheduler.
 * Rating scale: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
 */
export function scheduleNextReviewFSRS(
  card: Flashcard,
  rating: FsrsRating,
  now: Date = new Date()
): SrsScheduleResult {
  const safeNow = normalizeNow(now);
  const prevReps = Number.isFinite(card.repetitions) ? Math.max(0, Math.floor(card.repetitions)) : 0;
  const prevLapses = Number.isFinite(card.lapses) ? Math.max(0, Math.floor(card.lapses)) : 0;
  const hasValidStability =
    typeof card.stability === "number" &&
    Number.isFinite(card.stability) &&
    card.stability > 0;
  const hasValidDifficulty =
    typeof card.difficultyFsrs === "number" &&
    Number.isFinite(card.difficultyFsrs);
  const isInitial =
    !hasValidStability ||
    !hasValidDifficulty ||
    !card.lastReviewedAt;

  let nextStability: number;
  let nextDifficulty: number;
  let repetitions: number;
  let lapses: number;
  let state: Flashcard["state"];

  if (isInitial) {
    nextStability = FSRS_W[rating - 1] ?? FSRS_W[2];
    nextDifficulty = initialFsrsDifficulty(rating);
    if (rating === 1) {
      repetitions = 0;
      lapses = prevLapses + 1;
      state = "learning";
    } else {
      repetitions = 1;
      lapses = prevLapses;
      state = "review";
    }
  } else {
    const prevS = clamp(card.stability as number, MIN_STABILITY, MAX_STABILITY);
    const prevD = clamp(card.difficultyFsrs as number, 1, 10);
    const lastMs = new Date(card.lastReviewedAt as string).getTime();
    const prevIntervalFallback = Number.isFinite(card.interval) ? Math.max(0, card.interval) : 0;
    const elapsedDays = Number.isFinite(lastMs)
      ? Math.max(0, (safeNow.getTime() - lastMs) / MS_PER_DAY)
      : prevIntervalFallback;

    const retrievability = Math.pow(
      1 + FSRS_FACTOR * (elapsedDays / prevS),
      FSRS_DECAY
    );

    const deltaD = -FSRS_W[6] * (rating - 3);
    const dampedD = prevD + deltaD * ((10 - prevD) / 9);
    const meanRevertedD =
      FSRS_W[7] * initialFsrsDifficulty(4) + (1 - FSRS_W[7]) * dampedD;
    nextDifficulty = roundTo(clamp(meanRevertedD, 1, 10), 3);

    if (rating === 1) {
      const rawFailS =
        FSRS_W[11] *
        Math.pow(nextDifficulty, -FSRS_W[12]) *
        (Math.pow(prevS + 1, FSRS_W[13]) - 1) *
        Math.exp(FSRS_W[14] * (1 - retrievability));
      nextStability = Number.isFinite(rawFailS)
        ? clamp(rawFailS, MIN_STABILITY, MAX_STABILITY)
        : MIN_STABILITY;
      repetitions = 0;
      lapses = prevLapses + 1;
      state = "relearning";
    } else {
      const hardPenalty = rating === 2 ? FSRS_W[15] : 1;
      const easyBonus = rating === 4 ? FSRS_W[16] : 1;
      const gain =
        Math.exp(FSRS_W[8]) *
        (11 - nextDifficulty) *
        Math.pow(prevS, -FSRS_W[9]) *
        (Math.exp(FSRS_W[10] * (1 - retrievability)) - 1) *
        hardPenalty *
        easyBonus;
      const rawNextS = prevS * (1 + gain);
      nextStability = Number.isFinite(rawNextS)
        ? clamp(rawNextS, MIN_STABILITY, MAX_STABILITY)
        : MAX_STABILITY;
      repetitions = prevReps + 1;
      lapses = prevLapses;
      state = "review";
    }
  }

  nextStability = clamp(roundTo(nextStability, 3), MIN_STABILITY, MAX_STABILITY);
  const intervalDays =
    rating === 1 ? 1 : clamp(Math.round(nextStability), 1, MAX_INTERVAL_DAYS);

  const nowIso = safeNow.toISOString();
  const nextReviewAt = safeNextReviewIso(safeNow, intervalDays);

  const updated: Flashcard = {
    ...card,
    algorithm: "fsrs",
    interval: intervalDays,
    repetitions,
    dueDate: nextReviewAt,
    lastReviewedAt: nowIso,
    lapses,
    stability: nextStability,
    difficultyFsrs: nextDifficulty,
    state,
  };

  return {
    ...updated,
    intervalDays,
    nextReviewAt,
    status: getFlashcardMasteryStatus(updated),
  };
}

/**
 * Normalizes text for duplicate & similarity comparison:
 * lowercase, strip accents/diacritics, strip punctuation, collapse whitespace.
 */
export function normalizeCardText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(normalized: string): Set<string> {
  if (!normalized) return new Set();
  return new Set(normalized.split(" ").filter((t) => t.length > 0));
}

export function jaccardSimilarity(textA: string, textB: string): number {
  const setA = tokenize(normalizeCardText(textA));
  const setB = tokenize(normalizeCardText(textB));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Detects exact normalized duplicates and high-similarity flashcards (Jaccard >= 0.85).
 */
export function detectDuplicateFlashcards(
  existing: readonly Flashcard[],
  candidate: Pick<Flashcard, "front" | "back"> & { id?: string }
): DuplicateCheckResult {
  const candFrontNorm = normalizeCardText(candidate.front);
  const candBackNorm = normalizeCardText(candidate.back);

  let bestSimilarity = 0;
  let bestMatch: Flashcard | undefined;

  for (const card of existing) {
    if (candidate.id && card.id === candidate.id) continue;

    const existingFrontNorm = normalizeCardText(card.front);
    const existingBackNorm = normalizeCardText(card.back);

    if (
      candFrontNorm.length > 0 &&
      existingFrontNorm === candFrontNorm &&
      (candBackNorm.length === 0 || existingBackNorm === candBackNorm || existingFrontNorm === candFrontNorm)
    ) {
      return {
        isDuplicate: true,
        isExactDuplicate: true,
        isHighSimilarity: true,
        similarity: 1,
        matchedCard: card,
        message: `Duplicado exacto detectado con la tarjeta "${card.front.slice(0, 60)}"`,
      };
    }

    const frontSim = jaccardSimilarity(candidate.front, card.front);
    const combinedSim = jaccardSimilarity(
      `${candidate.front} ${candidate.back}`,
      `${card.front} ${card.back}`
    );
    const sim = Math.max(frontSim, combinedSim);

    if (sim > bestSimilarity) {
      bestSimilarity = sim;
      bestMatch = card;
    }
  }

  const roundedSim = roundTo(bestSimilarity, 3);
  if (roundedSim >= 0.85 && bestMatch) {
    return {
      isDuplicate: true,
      isExactDuplicate: false,
      isHighSimilarity: true,
      similarity: roundedSim,
      matchedCard: bestMatch,
      message: `Similitud alta (${Math.round(roundedSim * 100)}%) con la tarjeta "${bestMatch.front.slice(0, 60)}"`,
    };
  }

  return {
    isDuplicate: false,
    isExactDuplicate: false,
    isHighSimilarity: false,
    similarity: roundedSim,
  };
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function mapFlashcardType(raw: string | undefined): FlashcardType {
  const norm = normalizeCardText(raw ?? "");
  if (norm === "cloze") return "cloze";
  if (norm === "imagen" || norm === "image") return "imagen";
  if (norm === "caso" || norm === "caso clinico" || norm === "casoclinico") {
    return "caso_clinico";
  }
  if (norm === "definicion" || norm === "definition") return "definicion";
  return "basica";
}

function mapDifficulty(raw: string | undefined): DifficultyLevel {
  const norm = normalizeCardText(raw ?? "");
  if (norm === "intermedia" || norm === "media") return "intermedia";
  if (norm === "avanzada" || norm === "dificil") return "avanzada";
  return "basica";
}

/**
 * Parses CSV text into Flashcard records for a given subjectId (1..55).
 * Supports English and Spanish column headers: front/frente, back/reverso, type/tipo, difficulty/dificultad, tags/etiquetas, source/fuente.
 */
export function parseFlashcardsCsv(
  csvText: string,
  subjectId: number
): CsvFlashcardImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { cards: [], errors: [{ row: 1, message: "El archivo CSV está vacío." }] };
  }

  const headerRow = rows[0] ?? [];
  const firstRowNorm = headerRow.map((c) => normalizeCardText(c));
  const hasHeader =
    firstRowNorm.includes("front") ||
    firstRowNorm.includes("frente") ||
    firstRowNorm.includes("back") ||
    firstRowNorm.includes("reverso");

  const headers = hasHeader
    ? firstRowNorm
    : ["front", "back", "type", "difficulty", "tags", "source"];

  const idxFront = headers.findIndex((h) => h === "front" || h === "frente" || h === "pregunta");
  const idxBack = headers.findIndex((h) => h === "back" || h === "reverso" || h === "respuesta");
  const idxType = headers.findIndex((h) => h === "type" || h === "tipo");
  const idxDiff = headers.findIndex((h) => h === "difficulty" || h === "dificultad");
  const idxTags = headers.findIndex((h) => h === "tags" || h === "etiquetas");
  const idxSource = headers.findIndex((h) => h === "source" || h === "fuente");
  const idxImage = headers.findIndex((h) => h === "imageurl" || h === "imagen" || h === "image");

  if (idxFront === -1 || idxBack === -1) {
    return {
      cards: [],
      errors: [
        {
          row: 1,
          message: "Faltan columnas obligatorias 'front' (o 'frente') y 'back' (o 'reverso').",
        },
      ],
    };
  }

  const startIndex = hasHeader ? 1 : 0;
  const nowIso = new Date().toISOString();
  const cards: Flashcard[] = [];
  const errors: CsvParseError[] = [];

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const rowNumber = i + 1;
    const front = (row[idxFront] ?? "").trim();
    const back = (row[idxBack] ?? "").trim();

    if (!front || !back) {
      errors.push({
        row: rowNumber,
        message: "Falta contenido en 'front' o 'back'.",
      });
      continue;
    }

    const tagsRaw = idxTags >= 0 ? row[idxTags] ?? "" : "";
    const tags = tagsRaw
      .split(/[;|]/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const card: Flashcard = {
      id: `fc-csv-${subjectId}-${Date.now()}-${i}`,
      subjectId: clamp(Math.round(subjectId), 1, 55),
      type: mapFlashcardType(idxType >= 0 ? row[idxType] : undefined),
      front,
      back,
      imageUrl: idxImage >= 0 && row[idxImage]?.trim() ? row[idxImage]?.trim() : undefined,
      tags,
      difficulty: mapDifficulty(idxDiff >= 0 ? row[idxDiff] : undefined),
      source: (idxSource >= 0 ? row[idxSource]?.trim() : "") || "Importación CSV",
      review_status: "borrador",
      created_at: nowIso,
      algorithm: "sm2",
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      dueDate: nowIso,
      lapses: 0,
      state: "new",
    };

    cards.push(card);
  }

  return { cards, errors };
}

export function exportFlashcardsJson(cards: readonly Flashcard[]): string {
  return JSON.stringify(cards, null, 2);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportFlashcardsCsv(cards: readonly Flashcard[]): string {
  const header = [
    "id",
    "subjectId",
    "type",
    "front",
    "back",
    "difficulty",
    "tags",
    "source",
    "algorithm",
    "interval",
    "repetitions",
    "dueDate",
    "state",
  ].join(",");

  const lines = cards.map((c) =>
    [
      escapeCsvCell(c.id),
      String(c.subjectId),
      escapeCsvCell(c.type),
      escapeCsvCell(c.front),
      escapeCsvCell(c.back),
      escapeCsvCell(c.difficulty),
      escapeCsvCell(c.tags.join(";")),
      escapeCsvCell(c.source),
      escapeCsvCell(c.algorithm),
      String(c.interval),
      String(c.repetitions),
      escapeCsvCell(c.dueDate),
      escapeCsvCell(c.state),
    ].join(",")
  );

  return [header, ...lines].join("\n");
}
