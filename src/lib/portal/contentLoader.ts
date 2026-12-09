import {
  CompactFlashcardChunkSchema,
  CompactGlossaryChunkSchema,
  CompactMcqChunkSchema,
  CompactTheoryChunkSchema,
  PortalManifestSchema,
  type Citation,
  type CompactFlashcardItem,
  type CompactGlossaryItem,
  type CompactMcqItem,
  type CompactTheoryChunk,
  type Figure,
  type Flashcard,
  type FlashcardSrsDelta,
  type GlossaryTerm,
  type PortalManifest,
  type PortalQuestion,
  type Reference,
  type TheoryChapter,
} from "@/types/portal";

export interface HydratedSubjectContent {
  subjectId: number;
  chapters: TheoryChapter[];
  references: Reference[];
  citations: Citation[];
  figures: Figure[];
  questions: PortalQuestion[];
  flashcards: Flashcard[];
  glossaryTerms: GlossaryTerm[];
}

export interface LoadChunkOptions {
  offlineCache?: boolean;
}

const DEFAULT_CREATED_AT = "2025-08-15T00:00:00.000Z";
const IDB_NAME = "med8es_portal_offline_v1";
const IDB_VERSION = 1;
const IDB_STORE = "chunks";

const memoryCache = new Map<string, unknown>();
const inFlightCache = new Map<string, Promise<unknown>>();

export function getPortalDataBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : "/data/portal";
  return base.replace(/\/+$/, "");
}

function assertValidSubjectId(subjectId: number): void {
  if (!Number.isInteger(subjectId) || subjectId < 1 || subjectId > 55) {
    throw new Error(`Identificador de asignatura inválido: "${String(subjectId)}"`);
  }
}

function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedChunkFromIdb<T>(key: string): Promise<T | null> {
  const db = await openOfflineDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        resolve((req.result as T | undefined) ?? null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function putCachedChunkToIdb<T>(key: string, value: T): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteSubjectFromIdb(subjectId: number): Promise<void> {
  assertValidSubjectId(subjectId);
  const db = await openOfflineDb();
  if (!db) return;
  const keys = [
    `subject:${subjectId}:theory`,
    `subject:${subjectId}:mcqs`,
    `subject:${subjectId}:flashcards`,
    `subject:${subjectId}:glossary`,
  ];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      for (const k of keys) {
        store.delete(k);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function fetchPortalJson<T>(
  cacheKey: string,
  url: string,
  options?: LoadChunkOptions
): Promise<T | null> {
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey) as T;
  }

  const existing = inFlightCache.get(cacheKey);
  if (existing) {
    return existing as Promise<T | null>;
  }

  const promise = (async (): Promise<T | null> => {
    if (options?.offlineCache) {
      const cached = await getCachedChunkFromIdb<T>(cacheKey);
      if (cached !== null) {
        memoryCache.set(cacheKey, cached);
        return cached;
      }
    }

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const data = (await response.json()) as T;
      memoryCache.set(cacheKey, data);
      if (options?.offlineCache) {
        await putCachedChunkToIdb(cacheKey, data);
      }
      return data;
    } catch {
      const idbFallback = await getCachedChunkFromIdb<T>(cacheKey);
      if (idbFallback !== null) {
        memoryCache.set(cacheKey, idbFallback);
        return idbFallback;
      }
      return null;
    }
  })();

  inFlightCache.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightCache.delete(cacheKey);
  }
}

// ============================================================================
// Compact -> Full Schema Hydrators
// ============================================================================

export function hydrateCompactMcq(
  subjectId: number,
  item: CompactMcqItem
): PortalQuestion {
  return {
    id: item.id,
    subjectId,
    topicId: item.t,
    stem: item.s,
    options: {
      A: item.o[0],
      B: item.o[1],
      C: item.o[2],
      D: item.o[3],
      E: item.o[4],
      F: item.o[5],
    },
    correctOption: item.c,
    explanation: item.e,
    difficulty: item.d,
    cognitiveLevel: item.l,
    source: item.src,
    reviewStatus: item.r ?? "borrador_ia",
    author: item.a ?? "Equipo Editorial Med8ES",
    createdAt: item.dt ?? DEFAULT_CREATED_AT,
  };
}

export function hydrateCompactFlashcard(
  subjectId: number,
  item: CompactFlashcardItem,
  srsDelta?: FlashcardSrsDelta
): Flashcard {
  return {
    id: item.id,
    subjectId,
    topicId: item.t,
    type: item.y,
    front: item.f,
    back: item.b,
    imageUrl: item.img,
    tags: item.g ?? [],
    difficulty: item.d,
    source: item.src,
    review_status: item.r ?? "borrador_ia",
    created_at: item.dt ?? DEFAULT_CREATED_AT,
    algorithm: srsDelta?.algorithm ?? "sm2",
    easeFactor: srsDelta?.easeFactor ?? 2.5,
    interval: srsDelta?.interval ?? 0,
    repetitions: srsDelta?.repetitions ?? 0,
    dueDate: srsDelta?.dueDate ?? item.dt ?? DEFAULT_CREATED_AT,
    lastReviewedAt: srsDelta?.lastReviewedAt,
    lapses: srsDelta?.lapses ?? 0,
    stability: srsDelta?.stability,
    difficultyFsrs: srsDelta?.difficultyFsrs,
    state: srsDelta?.state ?? "new",
  };
}

export function hydrateCompactGlossaryTerm(
  subjectId: number,
  item: CompactGlossaryItem
): GlossaryTerm {
  return {
    id: item.id,
    subjectId,
    term: item.m,
    definition: item.df,
    synonyms: item.syn ?? [],
    abbreviations: item.abbr ?? [],
    topicId: item.t,
    referenceId: item.ref,
    reviewStatus: item.r ?? "borrador_ia",
    createdAt: item.dt ?? DEFAULT_CREATED_AT,
  };
}

// ============================================================================
// Public Loaders
// ============================================================================

export async function loadPortalManifest(): Promise<PortalManifest | null> {
  const baseUrl = getPortalDataBaseUrl();
  const raw = await fetchPortalJson<unknown>(
    "portal:manifest",
    `${baseUrl}/manifest.json`
  );
  if (!raw) return null;
  const parsed = PortalManifestSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function loadSubjectTheory(
  subjectId: number,
  options?: LoadChunkOptions
): Promise<CompactTheoryChunk | null> {
  assertValidSubjectId(subjectId);
  const baseUrl = getPortalDataBaseUrl();
  const raw = await fetchPortalJson<unknown>(
    `subject:${subjectId}:theory`,
    `${baseUrl}/subjects/${subjectId}/theory.json`,
    options
  );
  if (!raw) return null;
  const parsed = CompactTheoryChunkSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function loadSubjectMcqs(
  subjectId: number,
  options?: LoadChunkOptions
): Promise<PortalQuestion[] | null> {
  assertValidSubjectId(subjectId);
  const baseUrl = getPortalDataBaseUrl();
  const raw = await fetchPortalJson<unknown>(
    `subject:${subjectId}:mcqs`,
    `${baseUrl}/subjects/${subjectId}/mcqs.json`,
    options
  );
  if (!raw) return null;
  const parsed = CompactMcqChunkSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.items.map((item) => hydrateCompactMcq(subjectId, item));
}

export async function loadSubjectFlashcards(
  subjectId: number,
  options?: LoadChunkOptions
): Promise<Flashcard[] | null> {
  assertValidSubjectId(subjectId);
  const baseUrl = getPortalDataBaseUrl();
  const raw = await fetchPortalJson<unknown>(
    `subject:${subjectId}:flashcards`,
    `${baseUrl}/subjects/${subjectId}/flashcards.json`,
    options
  );
  if (!raw) return null;
  const parsed = CompactFlashcardChunkSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.items.map((item) => hydrateCompactFlashcard(subjectId, item));
}

export async function loadSubjectGlossary(
  subjectId: number,
  options?: LoadChunkOptions
): Promise<GlossaryTerm[] | null> {
  assertValidSubjectId(subjectId);
  const baseUrl = getPortalDataBaseUrl();
  const raw = await fetchPortalJson<unknown>(
    `subject:${subjectId}:glossary`,
    `${baseUrl}/subjects/${subjectId}/glossary.json`,
    options
  );
  if (!raw) return null;
  const parsed = CompactGlossaryChunkSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.items.map((item) =>
    hydrateCompactGlossaryTerm(subjectId, item)
  );
}

export async function loadFullSubjectContent(
  subjectId: number,
  options?: LoadChunkOptions
): Promise<HydratedSubjectContent | null> {
  assertValidSubjectId(subjectId);
  const [theory, questions, flashcards, glossaryTerms] = await Promise.all([
    loadSubjectTheory(subjectId, options),
    loadSubjectMcqs(subjectId, options),
    loadSubjectFlashcards(subjectId, options),
    loadSubjectGlossary(subjectId, options),
  ]);

  if (!theory && !questions && !flashcards && !glossaryTerms) {
    return null;
  }

  return {
    subjectId,
    chapters: theory?.chapters ?? [],
    references: theory?.references ?? [],
    citations: theory?.citations ?? [],
    figures: theory?.figures ?? [],
    questions: questions ?? [],
    flashcards: flashcards ?? [],
    glossaryTerms: glossaryTerms ?? [],
  };
}

export async function clearPortalContentCache(): Promise<void> {
  memoryCache.clear();
  inFlightCache.clear();
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
