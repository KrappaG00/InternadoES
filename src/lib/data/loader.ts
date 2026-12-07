import {
  TopicIdSchema,
  type ClinicalCase,
  type GlossaryTerm,
  type MCQ,
  type Manifest,
  type TheoryModule,
  type TopicId,
} from "@/types/medical";

const dataCache = new Map<string, unknown>();
const inFlightCache = new Map<string, Promise<unknown>>();

async function fetchJsonCached<T>(url: string): Promise<T> {
  if (dataCache.has(url)) {
    return dataCache.get(url) as T;
  }

  const existingFlight = inFlightCache.get(url);
  if (existingFlight) {
    return existingFlight as Promise<T>;
  }

  const promise = (async () => {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(
        `Error al cargar datos médicos (${url}): HTTP ${response.status} ${response.statusText}`
      );
    }
    const data = (await response.json()) as T;
    dataCache.set(url, data);
    return data;
  })();

  inFlightCache.set(url, promise);
  try {
    return await promise;
  } finally {
    inFlightCache.delete(url);
  }
}

function assertValidTopicId(topicId: TopicId): void {
  const parsed = TopicIdSchema.safeParse(topicId);
  if (!parsed.success) {
    throw new Error(`Identificador de tema inválido: "${String(topicId)}"`);
  }
}

export function loadManifest(): Promise<Manifest> {
  return fetchJsonCached<Manifest>("/data/manifest.json");
}

export function loadTheory(topicId: TopicId): Promise<TheoryModule> {
  assertValidTopicId(topicId);
  return fetchJsonCached<TheoryModule>(`/data/theory/${topicId}.json`);
}

export function loadMcqs(topicId: TopicId): Promise<MCQ[]> {
  assertValidTopicId(topicId);
  return fetchJsonCached<MCQ[]>(`/data/mcqs/${topicId}.json`);
}

export function loadCases(topicId: TopicId): Promise<ClinicalCase[]> {
  assertValidTopicId(topicId);
  return fetchJsonCached<ClinicalCase[]>(`/data/cases/${topicId}.json`);
}

export function loadGlossary(): Promise<GlossaryTerm[]> {
  return fetchJsonCached<GlossaryTerm[]>("/data/glossary.json");
}

export async function loadMcqsForTopics(
  topicIds: readonly TopicId[]
): Promise<MCQ[]> {
  const chunks = await Promise.all(topicIds.map((id) => loadMcqs(id)));
  return chunks.flat();
}

export async function loadCasesForTopics(
  topicIds: readonly TopicId[]
): Promise<ClinicalCase[]> {
  const chunks = await Promise.all(topicIds.map((id) => loadCases(id)));
  return chunks.flat();
}

export function clearDataCache(): void {
  dataCache.clear();
  inFlightCache.clear();
}
