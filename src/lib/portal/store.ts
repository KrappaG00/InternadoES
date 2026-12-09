"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { z } from "zod";
import { MED8ES_SUBJECTS, SUBJECT_CONTENT_MINIMUMS } from "@/data/med8es-pensum";
import {
  MED8ES_SAMPLE_CHAPTERS,
  MED8ES_SAMPLE_CITATIONS,
  MED8ES_SAMPLE_FIGURES,
  MED8ES_SAMPLE_FLASHCARDS,
  MED8ES_SAMPLE_GLOSSARY,
  MED8ES_SAMPLE_QUESTIONS,
  MED8ES_SAMPLE_REFERENCES,
} from "@/data/med8es-sample-content";
import {
  computeSubjectContentProgress,
  getCompletenessBlockers,
  type DetailedContentProgress,
} from "@/lib/portal/completeness";
import {
  calculateCum,
  calculateCycleProgress,
  calculateUvProgress,
  computeSubjectStatuses,
  isInternadoUnlocked,
  isSubjectUnlocked,
  type CumSummary,
  type CycleProgressSummary,
  type UvProgressSummary,
} from "@/lib/portal/prerequisites";
import {
  deleteSubjectFromIdb,
  loadFullSubjectContent,
  loadPortalManifest,
} from "@/lib/portal/contentLoader";
import { validateFigureMetadata } from "@/lib/portal/images";
import {
  AuditLogEntrySchema,
  CitationSchema,
  FigureSchema,
  FlashcardSchema,
  FlashcardSrsDeltaSchema,
  GlossaryTermSchema,
  PersonalNoteSchema,
  PortalQuestionSchema,
  ReferenceSchema,
  SimulatorAttemptSchema,
  StudyPlanGoalSchema,
  SubjectSchema,
  SubjectStatusSchema,
  TheoryChapterSchema,
  UserRoleSchema,
  type AuditLogEntry,
  type Citation,
  type ContentProgress,
  type Figure,
  type Flashcard,
  type FlashcardSrsDelta,
  type GlossaryTerm,
  type PersonalNote,
  type PortalManifest,
  type PortalQuestion,
  type Reference,
  type SimulatorAttempt,
  type StudyPlanGoal,
  type Subject,
  type SubjectStatus,
  type TheoryChapter,
  type UserRole,
} from "@/types/portal";

const OPT_IN_STORAGE_KEY = "med8es_persistence_opt_in";
const STATE_STORAGE_KEY = "med8es_state_v1";

const STATIC_SAMPLE_IDS = {
  chapters: new Set(MED8ES_SAMPLE_CHAPTERS.map((c) => c.id)),
  references: new Set(MED8ES_SAMPLE_REFERENCES.map((r) => r.id)),
  citations: new Set(MED8ES_SAMPLE_CITATIONS.map((c) => c.id)),
  figures: new Set(MED8ES_SAMPLE_FIGURES.map((f) => f.id)),
  flashcards: new Set(MED8ES_SAMPLE_FLASHCARDS.map((f) => f.id)),
  questions: new Set(MED8ES_SAMPLE_QUESTIONS.map((q) => q.id)),
  glossaryTerms: new Set(MED8ES_SAMPLE_GLOSSARY.map((g) => g.id)),
};

export const PortalBackupStateSchema = z.object({
  subjects: z.array(SubjectSchema).optional(),
  rawSubjectStatuses: z.record(z.string().regex(/^\d+$/), SubjectStatusSchema).optional(),
  subjectGrades: z.record(z.string().regex(/^\d+$/), z.number().finite().min(0).max(10)).optional(),
  flashcardSrsDeltas: z.record(z.string(), FlashcardSrsDeltaSchema).optional(),
  theoryChapters: z.array(TheoryChapterSchema).optional(),
  references: z.array(ReferenceSchema).optional(),
  citations: z.array(CitationSchema).optional(),
  figures: z.array(FigureSchema).optional(),
  flashcards: z.array(FlashcardSchema).optional(),
  questions: z.array(PortalQuestionSchema).optional(),
  glossaryTerms: z.array(GlossaryTermSchema).optional(),
  personalNotes: z.array(PersonalNoteSchema).optional(),
  bookmarks: z.array(z.string()).optional(),
  offlineSubjects: z.array(z.number().int().min(1).max(55)).optional(),
  plannerGoals: z.array(StudyPlanGoalSchema).optional(),
  simulatorAttempts: z.array(SimulatorAttemptSchema).optional(),
  completedContentSubjects: z.array(z.number().int().min(1).max(55)).optional(),
  auditLog: z.array(AuditLogEntrySchema).optional(),
});

export const PortalBackupSchema = z.object({
  schemaVersion: z.number().int().positive().optional(),
  exportedAt: z.string().optional(),
  role: UserRoleSchema.optional(),
  state: PortalBackupStateSchema,
});

export interface PortalState {
  subjects: Subject[];
  rawSubjectStatuses: Record<number, SubjectStatus>;
  subjectGrades: Record<number, number>;
  theoryChapters: TheoryChapter[];
  references: Reference[];
  citations: Citation[];
  figures: Figure[];
  flashcards: Flashcard[];
  questions: PortalQuestion[];
  glossaryTerms: GlossaryTerm[];
  personalNotes: PersonalNote[];
  bookmarks: string[];
  offlineSubjects: number[];
  plannerGoals: StudyPlanGoal[];
  simulatorAttempts: SimulatorAttempt[];
  completedContentSubjects: number[];
  auditLog: AuditLogEntry[];
}

export interface PortalBatchImport {
  theoryChapters?: TheoryChapter[];
  references?: Reference[];
  citations?: Citation[];
  figures?: Figure[];
  flashcards?: Flashcard[];
  questions?: PortalQuestion[];
  glossaryTerms?: GlossaryTerm[];
}

export interface PortalContextValue {
  state: PortalState;
  role: UserRole;
  setRole: (role: UserRole) => void;
  subjectStatuses: Record<number, SubjectStatus>;
  uvProgress: UvProgressSummary;
  cumSummary: CumSummary;
  cycleProgress: CycleProgressSummary[];
  internadoUnlocked: boolean;
  manifest: PortalManifest | null;
  loadedSubjects: Record<number, boolean>;
  loadingSubjects: Record<number, boolean>;
  ensureSubjectLoaded: (
    subjectId: number,
    options?: { offlineCache?: boolean }
  ) => Promise<void>;
  ensureSubjectsLoaded: (subjectIds: readonly number[]) => Promise<void>;
  setSubjectStatus: (subjectId: number, status: SubjectStatus) => boolean;
  setSubjectGrade: (subjectId: number, grade: number | null) => void;
  addTheoryChapter: (chapter: TheoryChapter) => void;
  addReference: (reference: Reference) => void;
  addCitation: (citation: Citation) => void;
  addFigure: (figure: Figure) => void;
  addFlashcard: (flashcard: Flashcard) => void;
  reviewFlashcard: (flashcardId: string, updates: Partial<Flashcard>) => void;
  addQuestion: (question: PortalQuestion) => void;
  addGlossaryTerm: (term: GlossaryTerm) => void;
  addNote: (note: PersonalNote) => void;
  toggleBookmark: (itemId: string) => void;
  toggleOfflineSubject: (subjectId: number) => void;
  addPlannerGoal: (goal: StudyPlanGoal) => void;
  togglePlannerGoal: (goalId: string) => void;
  recordSimulatorAttempt: (attempt: SimulatorAttempt) => void;
  importBatch: (batch: PortalBatchImport) => void;
  getSubjectContentProgress: (subjectId: number) => DetailedContentProgress;
  markSubjectContentComplete: (subjectId: number) => {
    ok: boolean;
    reason?: string;
  };
  exportBackupJson: () => string;
  importBackupJson: (json: string) => { ok: boolean; error?: string };
  clearLocalData: () => void;
  localPersistenceEnabled: boolean;
  setLocalPersistenceEnabled: (enabled: boolean) => void;
}

export interface StaticIdRegistry {
  chapters: Set<string>;
  references: Set<string>;
  citations: Set<string>;
  figures: Set<string>;
  flashcards: Set<string>;
  questions: Set<string>;
  glossaryTerms: Set<string>;
}

function createStaticIdRegistry(): StaticIdRegistry {
  return {
    chapters: new Set(STATIC_SAMPLE_IDS.chapters),
    references: new Set(STATIC_SAMPLE_IDS.references),
    citations: new Set(STATIC_SAMPLE_IDS.citations),
    figures: new Set(STATIC_SAMPLE_IDS.figures),
    flashcards: new Set(STATIC_SAMPLE_IDS.flashcards),
    questions: new Set(STATIC_SAMPLE_IDS.questions),
    glossaryTerms: new Set(STATIC_SAMPLE_IDS.glossaryTerms),
  };
}

function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set(base.map((item) => item.id));
  const merged = [...base];
  for (const item of extra) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function applySrsDeltaToFlashcard(
  fc: Flashcard,
  deltas: Record<string, FlashcardSrsDelta>
): Flashcard {
  const delta = deltas[fc.id];
  if (!delta) return fc;
  return { ...fc, ...delta };
}

/**
 * Serializes ONLY user-mutable state (statuses, grades, SRS deltas, notes,
 * bookmarks, offline subjects, goals, attempts, audit log, and user/admin-created
 * or imported items). Bulk static content (MED8ES_SAMPLE_* and lazy-loaded chunks)
 * is NEVER written to localStorage, preventing QuotaExceededError.
 */
export function serializeUserStateForStorage(
  state: PortalState,
  role: UserRole,
  flashcardSrsDeltas: Record<string, FlashcardSrsDelta> = {},
  staticIds: StaticIdRegistry = STATIC_SAMPLE_IDS
): string {
  const userTheoryChapters = state.theoryChapters.filter(
    (c) => !staticIds.chapters.has(c.id)
  );
  const userReferences = state.references.filter(
    (r) => !staticIds.references.has(r.id)
  );
  const userCitations = state.citations.filter(
    (c) => !staticIds.citations.has(c.id)
  );
  const userFigures = state.figures.filter((f) => !staticIds.figures.has(f.id));
  const userFlashcards = state.flashcards.filter(
    (f) => !staticIds.flashcards.has(f.id)
  );
  const userQuestions = state.questions.filter(
    (q) => !staticIds.questions.has(q.id)
  );
  const userGlossaryTerms = state.glossaryTerms.filter(
    (g) => !staticIds.glossaryTerms.has(g.id)
  );

  return JSON.stringify({
    role,
    rawSubjectStatuses: state.rawSubjectStatuses,
    subjectGrades: state.subjectGrades,
    flashcardSrsDeltas,
    theoryChapters: userTheoryChapters,
    references: userReferences,
    citations: userCitations,
    figures: userFigures,
    flashcards: userFlashcards,
    questions: userQuestions,
    glossaryTerms: userGlossaryTerms,
    personalNotes: state.personalNotes,
    bookmarks: state.bookmarks,
    offlineSubjects: state.offlineSubjects,
    plannerGoals: state.plannerGoals,
    simulatorAttempts: state.simulatorAttempts,
    completedContentSubjects: state.completedContentSubjects,
    auditLog: state.auditLog,
  });
}

function createInitialState(): PortalState {
  const initialRawStatuses: Record<number, SubjectStatus> = {};
  for (const s of MED8ES_SUBJECTS) {
    initialRawStatuses[s.correlative] =
      s.prerequisites.length === 0 ? "no_iniciada" : "bloqueada";
  }

  return {
    subjects: MED8ES_SUBJECTS,
    rawSubjectStatuses: initialRawStatuses,
    subjectGrades: {},
    theoryChapters: MED8ES_SAMPLE_CHAPTERS,
    references: MED8ES_SAMPLE_REFERENCES,
    citations: MED8ES_SAMPLE_CITATIONS,
    figures: MED8ES_SAMPLE_FIGURES,
    flashcards: MED8ES_SAMPLE_FLASHCARDS,
    questions: MED8ES_SAMPLE_QUESTIONS,
    glossaryTerms: MED8ES_SAMPLE_GLOSSARY,
    personalNotes: [],
    bookmarks: [],
    offlineSubjects: [],
    plannerGoals: [],
    simulatorAttempts: [],
    completedContentSubjects: [],
    auditLog: [],
  };
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const storage = window.localStorage;
    const probeKey = "med8es_probe";
    storage.setItem(probeKey, "1");
    storage.removeItem(probeKey);
    return storage;
  } catch {
    return null;
  }
}

function removePortalStorageKeys(storage: Storage | null): void {
  if (!storage) return;
  try {
    storage.removeItem(OPT_IN_STORAGE_KEY);
    storage.removeItem(STATE_STORAGE_KEY);
  } catch {
    // Graceful no-op
  }
}

function makeAuditEntry(
  actorRole: UserRole,
  action: string,
  entityType: string,
  summary: string,
  entityId?: string
): AuditLogEntry {
  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    actorRole,
    action,
    entityType,
    entityId,
    summary,
  };
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PortalState>(() => createInitialState());
  const [role, setRoleState] = useState<UserRole>("estudiante");
  const [localPersistenceEnabled, setLocalPersistenceState] = useState<boolean>(false);
  const [manifest, setManifest] = useState<PortalManifest | null>(null);
  const [loadedSubjects, setLoadedSubjects] = useState<Record<number, boolean>>({});
  const [loadingSubjects, setLoadingSubjects] = useState<Record<number, boolean>>({});
  const [flashcardSrsDeltas, setFlashcardSrsDeltas] = useState<
    Record<string, FlashcardSrsDelta>
  >({});
  const staticIdsRef = React.useRef<StaticIdRegistry>(createStaticIdRegistry());
  const srsDeltasRef = React.useRef<Record<string, FlashcardSrsDelta>>({});
  srsDeltasRef.current = flashcardSrsDeltas;

  // Load lightweight manifest.json on mount
  useEffect(() => {
    let active = true;
    void loadPortalManifest().then((loaded) => {
      if (active && loaded) {
        setManifest(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Hydrate ONLY if user has explicitly opted in previously
  useEffect(() => {
    const storage = getSafeLocalStorage();
    if (!storage) return;

    try {
      const optIn = storage.getItem(OPT_IN_STORAGE_KEY);
      if (optIn === "true") {
        setLocalPersistenceState(true);
        const raw = storage.getItem(STATE_STORAGE_KEY);
        if (raw) {
          const rawParsed: unknown = JSON.parse(raw);
          const validation = PortalBackupStateSchema.safeParse(rawParsed);
          if (validation.success) {
            const incoming = validation.data;
            const incomingDeltas = incoming.flashcardSrsDeltas ?? {};
            if (Object.keys(incomingDeltas).length > 0) {
              setFlashcardSrsDeltas(incomingDeltas);
            }
            setState((prev) => ({
              ...prev,
              rawSubjectStatuses: incoming.rawSubjectStatuses
                ? { ...prev.rawSubjectStatuses, ...incoming.rawSubjectStatuses }
                : prev.rawSubjectStatuses,
              subjectGrades: incoming.subjectGrades ?? prev.subjectGrades,
              theoryChapters: mergeById(
                prev.theoryChapters,
                incoming.theoryChapters ?? []
              ),
              references: mergeById(prev.references, incoming.references ?? []),
              citations: mergeById(prev.citations, incoming.citations ?? []),
              figures: mergeById(prev.figures, incoming.figures ?? []),
              flashcards: mergeById(
                prev.flashcards,
                incoming.flashcards ?? []
              ).map((fc) => applySrsDeltaToFlashcard(fc, incomingDeltas)),
              questions: mergeById(prev.questions, incoming.questions ?? []),
              glossaryTerms: mergeById(
                prev.glossaryTerms,
                incoming.glossaryTerms ?? []
              ),
              personalNotes: incoming.personalNotes ?? prev.personalNotes,
              bookmarks: incoming.bookmarks ?? prev.bookmarks,
              offlineSubjects: incoming.offlineSubjects ?? prev.offlineSubjects,
              plannerGoals: incoming.plannerGoals ?? prev.plannerGoals,
              simulatorAttempts:
                incoming.simulatorAttempts ?? prev.simulatorAttempts,
              completedContentSubjects:
                incoming.completedContentSubjects ??
                prev.completedContentSubjects,
              auditLog: incoming.auditLog ?? prev.auditLog,
              subjects:
                Array.isArray(incoming.subjects) && incoming.subjects.length === 55
                  ? incoming.subjects
                  : prev.subjects,
            }));
            if (
              rawParsed &&
              typeof rawParsed === "object" &&
              "role" in rawParsed
            ) {
              const roleValidation = UserRoleSchema.safeParse(
                (rawParsed as { role?: unknown }).role
              );
              if (roleValidation.success) {
                setRoleState(roleValidation.data);
              }
            }
          }
        }
      }
    } catch {
      // Ignore corrupt or blocked storage
    }
  }, []);

  // Persist ONLY user-mutable state to localStorage when opt-in is explicitly enabled
  useEffect(() => {
    if (!localPersistenceEnabled) return;
    const storage = getSafeLocalStorage();
    if (!storage) return;

    try {
      storage.setItem(OPT_IN_STORAGE_KEY, "true");
      storage.setItem(
        STATE_STORAGE_KEY,
        serializeUserStateForStorage(
          state,
          role,
          flashcardSrsDeltas,
          staticIdsRef.current
        )
      );
    } catch {
      // Ignore quota exceeded / blocked storage
    }
  }, [state, role, flashcardSrsDeltas, localPersistenceEnabled]);

  const setLocalPersistenceEnabled = useCallback((enabled: boolean) => {
    setLocalPersistenceState(enabled);
    const storage = getSafeLocalStorage();
    if (!storage) return;

    if (enabled) {
      try {
        storage.setItem(OPT_IN_STORAGE_KEY, "true");
      } catch {
        // Ignore
      }
    } else {
      removePortalStorageKeys(storage);
    }
  }, []);

  const clearLocalData = useCallback(() => {
    const storage = getSafeLocalStorage();
    removePortalStorageKeys(storage);
    staticIdsRef.current = createStaticIdRegistry();
    setLocalPersistenceState(false);
    setRoleState("estudiante");
    setFlashcardSrsDeltas({});
    setLoadedSubjects({});
    setState(createInitialState());
  }, []);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    setState((prev) => ({
      ...prev,
      auditLog: [
        makeAuditEntry(nextRole, "cambio_rol", "rol", `Rol activo cambiado a ${nextRole}`),
        ...prev.auditLog.slice(0, 199),
      ],
    }));
  }, []);

  const subjectStatuses = useMemo(
    () => computeSubjectStatuses(state.subjects, state.rawSubjectStatuses),
    [state.subjects, state.rawSubjectStatuses]
  );

  const uvProgress = useMemo(
    () => calculateUvProgress(state.subjects, subjectStatuses),
    [state.subjects, subjectStatuses]
  );

  const cumSummary = useMemo(
    () => calculateCum(state.subjects, subjectStatuses, state.subjectGrades),
    [state.subjects, subjectStatuses, state.subjectGrades]
  );

  const cycleProgress = useMemo(
    () => calculateCycleProgress(state.subjects, subjectStatuses),
    [state.subjects, subjectStatuses]
  );

  const internadoUnlocked = useMemo(
    () => isInternadoUnlocked(state.subjects, subjectStatuses),
    [state.subjects, subjectStatuses]
  );

  const setSubjectStatus = useCallback(
    (subjectId: number, status: SubjectStatus): boolean => {
      const currentResolved = computeSubjectStatuses(
        state.subjects,
        state.rawSubjectStatuses
      );
      const unlocked = isSubjectUnlocked(subjectId, state.subjects, currentResolved);

      if (!unlocked && status !== "bloqueada") {
        return false;
      }

      setState((prev) => {
        const nextRaw = {
          ...prev.rawSubjectStatuses,
          [subjectId]: status,
        };
        return {
          ...prev,
          rawSubjectStatuses: nextRaw,
          auditLog: [
            makeAuditEntry(
              role,
              "actualizar_estado",
              "asignatura",
              `Asignatura #${subjectId} marcada como ${status}`,
              String(subjectId)
            ),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
      return true;
    },
    [state.subjects, state.rawSubjectStatuses, role]
  );

  const setSubjectGrade = useCallback(
    (subjectId: number, grade: number | null) => {
      setState((prev) => {
        const effectiveStatuses = computeSubjectStatuses(
          prev.subjects,
          prev.rawSubjectStatuses
        );
        const status = effectiveStatuses[subjectId];
        if (!status || status === "bloqueada") {
          return prev;
        }

        const nextGrades = { ...prev.subjectGrades };
        if (grade === null || !Number.isFinite(grade)) {
          delete nextGrades[subjectId];
        } else {
          nextGrades[subjectId] = Math.max(0, Math.min(10, Math.round(grade * 100) / 100));
        }
        return {
          ...prev,
          subjectGrades: nextGrades,
          auditLog: [
            makeAuditEntry(
              role,
              "actualizar_nota",
              "asignatura",
              grade === null
                ? `Nota eliminada en asignatura #${subjectId}`
                : `Nota ${nextGrades[subjectId]} registrada en asignatura #${subjectId}`,
              String(subjectId)
            ),
            ...prev.auditLog.slice(0, 199),
          ],
        };
      });
    },
    [role]
  );

  const addTheoryChapter = useCallback(
    (chapter: TheoryChapter) => {
      setState((prev) => ({
        ...prev,
        theoryChapters: [...prev.theoryChapters, chapter],
        auditLog: [
          makeAuditEntry(role, "crear", "teoria", `Capítulo añadido: ${chapter.title}`, chapter.id),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
    },
    [role]
  );

  const addReference = useCallback(
    (reference: Reference) => {
      setState((prev) => ({
        ...prev,
        references: [...prev.references, reference],
        auditLog: [
          makeAuditEntry(role, "crear", "referencia", `Referencia APA 7 añadida: ${reference.title}`, reference.id),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
    },
    [role]
  );

  const addCitation = useCallback((citation: Citation) => {
    setState((prev) => ({
      ...prev,
      citations: [...prev.citations, citation],
    }));
  }, []);

  const addFigure = useCallback(
    (figure: Figure) => {
      setState((prev) => ({
        ...prev,
        figures: [...prev.figures, figure],
        auditLog: [
          makeAuditEntry(role, "crear", "figura", `Figura añadida: ${figure.title}`, figure.id),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
    },
    [role]
  );

  const addFlashcard = useCallback(
    (flashcard: Flashcard) => {
      setState((prev) => ({
        ...prev,
        flashcards: [...prev.flashcards, flashcard],
      }));
    },
    []
  );

  const reviewFlashcard = useCallback(
    (flashcardId: string, updates: Partial<Flashcard>) => {
      const srsDelta: FlashcardSrsDelta = {
        algorithm: updates.algorithm,
        easeFactor: updates.easeFactor,
        interval: updates.interval,
        repetitions: updates.repetitions,
        dueDate: updates.dueDate,
        lastReviewedAt: updates.lastReviewedAt,
        lapses: updates.lapses,
        stability: updates.stability,
        difficultyFsrs: updates.difficultyFsrs,
        state: updates.state,
      };
      setFlashcardSrsDeltas((prev) => ({
        ...prev,
        [flashcardId]: { ...(prev[flashcardId] ?? {}), ...srsDelta },
      }));
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((fc) =>
          fc.id === flashcardId ? { ...fc, ...updates } : fc
        ),
      }));
    },
    []
  );

  const addQuestion = useCallback((question: PortalQuestion) => {
    setState((prev) => ({
      ...prev,
      questions: [...prev.questions, question],
    }));
  }, []);

  const addGlossaryTerm = useCallback((term: GlossaryTerm) => {
    setState((prev) => ({
      ...prev,
      glossaryTerms: [...prev.glossaryTerms, term],
    }));
  }, []);

  const addNote = useCallback((note: PersonalNote) => {
    setState((prev) => {
      const exists = prev.personalNotes.some((n) => n.id === note.id);
      return {
        ...prev,
        personalNotes: exists
          ? prev.personalNotes.map((n) => (n.id === note.id ? note : n))
          : [note, ...prev.personalNotes],
      };
    });
  }, []);

  const toggleBookmark = useCallback((itemId: string) => {
    setState((prev) => {
      const exists = prev.bookmarks.includes(itemId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== itemId)
          : [...prev.bookmarks, itemId],
      };
    });
  }, []);

  const ensureSubjectLoaded = useCallback(
    async (subjectId: number, options?: { offlineCache?: boolean }) => {
      if (subjectId < 1 || subjectId > 55) return;
      if (loadedSubjects[subjectId] && !options?.offlineCache) return;

      const resolvedManifest = manifest ?? (await loadPortalManifest());
      if (!manifest && resolvedManifest) {
        setManifest(resolvedManifest);
      }
      if (!resolvedManifest) return;

      const manifestEntry = resolvedManifest.subjects.find(
        (s) => s.subjectId === subjectId
      );
      if (!manifestEntry?.hasStaticData) {
        setLoadedSubjects((prev) => ({ ...prev, [subjectId]: true }));
        return;
      }

      setLoadingSubjects((prev) => ({ ...prev, [subjectId]: true }));
      try {
        const useOffline =
          options?.offlineCache ?? state.offlineSubjects.includes(subjectId);
        const content = await loadFullSubjectContent(subjectId, {
          offlineCache: useOffline,
        });
        if (content) {
          for (const c of content.chapters) staticIdsRef.current.chapters.add(c.id);
          for (const r of content.references) staticIdsRef.current.references.add(r.id);
          for (const ct of content.citations) staticIdsRef.current.citations.add(ct.id);
          for (const f of content.figures) staticIdsRef.current.figures.add(f.id);
          for (const q of content.questions) staticIdsRef.current.questions.add(q.id);
          for (const fc of content.flashcards) staticIdsRef.current.flashcards.add(fc.id);
          for (const gl of content.glossaryTerms) staticIdsRef.current.glossaryTerms.add(gl.id);

          const deltas = srsDeltasRef.current;
          const hydratedFlashcards = content.flashcards.map((fc) =>
            applySrsDeltaToFlashcard(fc, deltas)
          );

          setState((prev) => {
            const replaceSubjectStatic = <T extends { id: string; subjectId: number }>(
              existing: T[],
              incoming: T[],
              staticSet: Set<string>
            ): T[] => {
              const otherSubjects = existing.filter((i) => i.subjectId !== subjectId);
              const userForSubject = existing.filter(
                (i) => i.subjectId === subjectId && !staticSet.has(i.id)
              );
              return [...otherSubjects, ...incoming, ...userForSubject];
            };

            const loadedChapterIds = new Set(content.chapters.map((c) => c.id));
            const existingSubjectChapterIds = new Set(
              prev.theoryChapters
                .filter((c) => c.subjectId === subjectId)
                .map((c) => c.id)
            );
            const otherCitations = prev.citations.filter(
              (c) => !existingSubjectChapterIds.has(c.chapterId)
            );
            const userCitations = prev.citations.filter(
              (c) =>
                existingSubjectChapterIds.has(c.chapterId) &&
                !staticIdsRef.current.citations.has(c.id) &&
                !loadedChapterIds.has(c.chapterId)
            );

            return {
              ...prev,
              theoryChapters: replaceSubjectStatic(
                prev.theoryChapters,
                content.chapters,
                staticIdsRef.current.chapters
              ),
              references: replaceSubjectStatic(
                prev.references,
                content.references,
                staticIdsRef.current.references
              ),
              citations: [...otherCitations, ...content.citations, ...userCitations],
              figures: replaceSubjectStatic(
                prev.figures,
                content.figures,
                staticIdsRef.current.figures
              ),
              questions: replaceSubjectStatic(
                prev.questions,
                content.questions,
                staticIdsRef.current.questions
              ),
              flashcards: replaceSubjectStatic(
                prev.flashcards,
                hydratedFlashcards,
                staticIdsRef.current.flashcards
              ),
              glossaryTerms: replaceSubjectStatic(
                prev.glossaryTerms,
                content.glossaryTerms,
                staticIdsRef.current.glossaryTerms
              ),
            };
          });
        }
        setLoadedSubjects((prev) => ({ ...prev, [subjectId]: true }));
      } finally {
        setLoadingSubjects((prev) => ({ ...prev, [subjectId]: false }));
      }
    },
    [loadedSubjects, manifest, state.offlineSubjects]
  );

  const ensureSubjectsLoaded = useCallback(
    async (subjectIds: readonly number[]) => {
      const toLoad = subjectIds.filter(
        (id) => id >= 1 && id <= 55 && !loadedSubjects[id]
      );
      if (toLoad.length === 0) return;
      await Promise.all(toLoad.map((id) => ensureSubjectLoaded(id)));
    },
    [loadedSubjects, ensureSubjectLoaded]
  );

  const toggleOfflineSubject = useCallback(
    (subjectId: number) => {
      const willEnable = !state.offlineSubjects.includes(subjectId);
      setState((prev) => {
        const exists = prev.offlineSubjects.includes(subjectId);
        return {
          ...prev,
          offlineSubjects: exists
            ? prev.offlineSubjects.filter((id) => id !== subjectId)
            : [...prev.offlineSubjects, subjectId],
        };
      });
      if (willEnable) {
        void ensureSubjectLoaded(subjectId, { offlineCache: true });
      } else {
        void deleteSubjectFromIdb(subjectId);
      }
    },
    [state.offlineSubjects, ensureSubjectLoaded]
  );

  const addPlannerGoal = useCallback((goal: StudyPlanGoal) => {
    setState((prev) => ({
      ...prev,
      plannerGoals: [goal, ...prev.plannerGoals],
    }));
  }, []);

  const togglePlannerGoal = useCallback((goalId: string) => {
    setState((prev) => ({
      ...prev,
      plannerGoals: prev.plannerGoals.map((g) =>
        g.id === goalId ? { ...g, completed: !g.completed } : g
      ),
    }));
  }, []);

  const recordSimulatorAttempt = useCallback((attempt: SimulatorAttempt) => {
    setState((prev) => ({
      ...prev,
      simulatorAttempts: [attempt, ...prev.simulatorAttempts],
    }));
  }, []);

  const importBatch = useCallback(
    (batch: PortalBatchImport) => {
      setState((prev) => ({
        ...prev,
        theoryChapters: batch.theoryChapters
          ? [...prev.theoryChapters, ...batch.theoryChapters]
          : prev.theoryChapters,
        references: batch.references
          ? [...prev.references, ...batch.references]
          : prev.references,
        citations: batch.citations
          ? [...prev.citations, ...batch.citations]
          : prev.citations,
        figures: batch.figures ? [...prev.figures, ...batch.figures] : prev.figures,
        flashcards: batch.flashcards
          ? [...prev.flashcards, ...batch.flashcards]
          : prev.flashcards,
        questions: batch.questions
          ? [...prev.questions, ...batch.questions]
          : prev.questions,
        glossaryTerms: batch.glossaryTerms
          ? [...prev.glossaryTerms, ...batch.glossaryTerms]
          : prev.glossaryTerms,
        auditLog: [
          makeAuditEntry(role, "importar_lote", "contenido", "Importación en lote ejecutada"),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
    },
    [role]
  );

  const getSubjectContentProgress = useCallback(
    (subjectId: number): DetailedContentProgress => {
      const manifestEntry = manifest?.subjects.find(
        (s) => s.subjectId === subjectId
      );
      if (manifestEntry && manifestEntry.hasStaticData && !loadedSubjects[subjectId]) {
        const staticIds = staticIdsRef.current;
        const userChapters = state.theoryChapters.filter(
          (c) => c.subjectId === subjectId && !staticIds.chapters.has(c.id)
        );
        const userQuestions = state.questions.filter(
          (q) => q.subjectId === subjectId && !staticIds.questions.has(q.id)
        );
        const userFlashcards = state.flashcards.filter(
          (f) => f.subjectId === subjectId && !staticIds.flashcards.has(f.id)
        );
        const userGlossary = state.glossaryTerms.filter(
          (g) => g.subjectId === subjectId && !staticIds.glossaryTerms.has(g.id)
        );
        const userFigures = state.figures.filter(
          (f) => f.subjectId === subjectId && !staticIds.figures.has(f.id)
        );
        const userRefs = state.references.filter(
          (r) => r.subjectId === subjectId && !staticIds.references.has(r.id)
        );

        const theoryWordCount =
          manifestEntry.theoryWordCount +
          userChapters.reduce((sum, c) => sum + Math.max(0, c.wordCount), 0);
        const questionsCount = manifestEntry.questionsCount + userQuestions.length;
        const flashcardsCount = manifestEntry.flashcardsCount + userFlashcards.length;
        const glossaryCount = manifestEntry.glossaryCount + userGlossary.length;
        const figuresCount = manifestEntry.figuresCount + userFigures.length;
        const referencesCount = manifestEntry.referencesCount + userRefs.length;

        const theoryTarget = SUBJECT_CONTENT_MINIMUMS.theoryWords;
        const questionsTarget = SUBJECT_CONTENT_MINIMUMS.questions;
        const flashcardsTarget = SUBJECT_CONTENT_MINIMUMS.flashcards;
        const glossaryTarget = SUBJECT_CONTENT_MINIMUMS.glossaryTerms;

        const rawCompletionPercentage =
          Math.round(
            ((Math.min(1, theoryWordCount / theoryTarget) +
              Math.min(1, questionsCount / questionsTarget) +
              Math.min(1, flashcardsCount / flashcardsTarget) +
              Math.min(1, glossaryCount / glossaryTarget)) /
              4) *
              10000
          ) / 100;

        const unvalidatedReferencesCount =
          manifestEntry.unvalidatedReferencesCount +
          userRefs.filter((r) => !r.valid).length;
        const hasApa7Blockers =
          unvalidatedReferencesCount > 0 || manifestEntry.hasChapterApa7Errors;
        const unlicensedFiguresCount =
          manifestEntry.unlicensedFiguresCount +
          userFigures.filter((f) => !validateFigureMetadata(f).valid).length;
        const hasFigureBlockers = unlicensedFiguresCount > 0;
        const meetsMinimums =
          theoryWordCount >= theoryTarget &&
          questionsCount >= questionsTarget &&
          flashcardsCount >= flashcardsTarget &&
          glossaryCount >= glossaryTarget;
        const canMarkComplete =
          meetsMinimums && !hasApa7Blockers && !hasFigureBlockers;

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
          completionPercentage: canMarkComplete
            ? rawCompletionPercentage
            : Math.min(99, rawCompletionPercentage),
          canMarkComplete,
          unvalidatedReferencesCount,
          unlicensedFiguresCount,
          hasApa7Blockers,
          hasFigureBlockers,
        };
      }

      return computeSubjectContentProgress(subjectId, {
        theoryChapters: state.theoryChapters,
        questions: state.questions,
        flashcards: state.flashcards,
        glossaryTerms: state.glossaryTerms,
        figures: state.figures,
        references: state.references,
        citations: state.citations,
      });
    },
    [
      manifest,
      loadedSubjects,
      state.theoryChapters,
      state.questions,
      state.flashcards,
      state.glossaryTerms,
      state.figures,
      state.references,
      state.citations,
    ]
  );

  const markSubjectContentComplete = useCallback(
    (subjectId: number): { ok: boolean; reason?: string } => {
      const progress = getSubjectContentProgress(subjectId);
      if (!progress.canMarkComplete) {
        const blockers = getCompletenessBlockers(progress);
        return {
          ok: false,
          reason:
            blockers.length > 0
              ? blockers.join(" ")
              : `No cumple mínimos obligatorios (Teoría ${progress.theoryWordCount}/${progress.theoryTarget}, Preguntas ${progress.questionsCount}/${progress.questionsTarget}, Flashcards ${progress.flashcardsCount}/${progress.flashcardsTarget}, Glosario ${progress.glossaryCount}/${progress.glossaryTarget}).`,
        };
      }

      setState((prev) => ({
        ...prev,
        completedContentSubjects: prev.completedContentSubjects.includes(subjectId)
          ? prev.completedContentSubjects
          : [...prev.completedContentSubjects, subjectId],
        auditLog: [
          makeAuditEntry(
            role,
            "contenido_completo",
            "asignatura",
            `Asignatura #${subjectId} marcada como contenido completo`,
            String(subjectId)
          ),
          ...prev.auditLog.slice(0, 199),
        ],
      }));
      return { ok: true };
    },
    [getSubjectContentProgress, role]
  );

  const exportBackupJson = useCallback((): string => {
    const userState = JSON.parse(
      serializeUserStateForStorage(
        state,
        role,
        flashcardSrsDeltas,
        staticIdsRef.current
      )
    ) as Record<string, unknown>;
    return JSON.stringify(
      {
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        role,
        state: userState,
      },
      null,
      2
    );
  }, [role, state, flashcardSrsDeltas]);

  const importBackupJson = useCallback(
    (json: string): { ok: boolean; error?: string } => {
      try {
        const rawParsed: unknown = JSON.parse(json);
        const validation = PortalBackupSchema.safeParse(rawParsed);
        if (!validation.success) {
          return { ok: false, error: "Formato de respaldo JSON inválido." };
        }
        const { state: incoming, role: incomingRole } = validation.data;
        const incomingDeltas = incoming.flashcardSrsDeltas ?? {};
        if (Object.keys(incomingDeltas).length > 0) {
          setFlashcardSrsDeltas((prev) => ({ ...prev, ...incomingDeltas }));
        }
        setState((prev) => ({
          ...prev,
          rawSubjectStatuses: incoming.rawSubjectStatuses
            ? { ...prev.rawSubjectStatuses, ...incoming.rawSubjectStatuses }
            : prev.rawSubjectStatuses,
          subjectGrades: incoming.subjectGrades ?? prev.subjectGrades,
          theoryChapters: mergeById(
            prev.theoryChapters,
            incoming.theoryChapters ?? []
          ),
          references: mergeById(prev.references, incoming.references ?? []),
          citations: mergeById(prev.citations, incoming.citations ?? []),
          figures: mergeById(prev.figures, incoming.figures ?? []),
          flashcards: mergeById(
            prev.flashcards,
            incoming.flashcards ?? []
          ).map((fc) => applySrsDeltaToFlashcard(fc, incomingDeltas)),
          questions: mergeById(prev.questions, incoming.questions ?? []),
          glossaryTerms: mergeById(
            prev.glossaryTerms,
            incoming.glossaryTerms ?? []
          ),
          personalNotes: incoming.personalNotes ?? prev.personalNotes,
          bookmarks: incoming.bookmarks ?? prev.bookmarks,
          offlineSubjects: incoming.offlineSubjects ?? prev.offlineSubjects,
          plannerGoals: incoming.plannerGoals ?? prev.plannerGoals,
          simulatorAttempts:
            incoming.simulatorAttempts ?? prev.simulatorAttempts,
          completedContentSubjects:
            incoming.completedContentSubjects ?? prev.completedContentSubjects,
          subjects:
            Array.isArray(incoming.subjects) && incoming.subjects.length === 55
              ? incoming.subjects
              : prev.subjects,
          auditLog: [
            makeAuditEntry(role, "restaurar_respaldo", "sistema", "Respaldo JSON restaurado"),
            ...(incoming.auditLog ?? prev.auditLog).slice(0, 199),
          ],
        }));
        if (incomingRole) {
          setRoleState(incomingRole);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: "No se pudo parsear el archivo JSON." };
      }
    },
    [role]
  );

  const value = useMemo<PortalContextValue>(
    () => ({
      state,
      role,
      setRole,
      subjectStatuses,
      uvProgress,
      cumSummary,
      cycleProgress,
      internadoUnlocked,
      manifest,
      loadedSubjects,
      loadingSubjects,
      ensureSubjectLoaded,
      ensureSubjectsLoaded,
      setSubjectStatus,
      setSubjectGrade,
      addTheoryChapter,
      addReference,
      addCitation,
      addFigure,
      addFlashcard,
      reviewFlashcard,
      addQuestion,
      addGlossaryTerm,
      addNote,
      toggleBookmark,
      toggleOfflineSubject,
      addPlannerGoal,
      togglePlannerGoal,
      recordSimulatorAttempt,
      importBatch,
      getSubjectContentProgress,
      markSubjectContentComplete,
      exportBackupJson,
      importBackupJson,
      clearLocalData,
      localPersistenceEnabled,
      setLocalPersistenceEnabled,
    }),
    [
      state,
      role,
      setRole,
      subjectStatuses,
      uvProgress,
      cumSummary,
      cycleProgress,
      internadoUnlocked,
      manifest,
      loadedSubjects,
      loadingSubjects,
      ensureSubjectLoaded,
      ensureSubjectsLoaded,
      setSubjectStatus,
      setSubjectGrade,
      addTheoryChapter,
      addReference,
      addCitation,
      addFigure,
      addFlashcard,
      reviewFlashcard,
      addQuestion,
      addGlossaryTerm,
      addNote,
      toggleBookmark,
      toggleOfflineSubject,
      addPlannerGoal,
      togglePlannerGoal,
      recordSimulatorAttempt,
      importBatch,
      getSubjectContentProgress,
      markSubjectContentComplete,
      exportBackupJson,
      importBackupJson,
      clearLocalData,
      localPersistenceEnabled,
      setLocalPersistenceEnabled,
    ]
  );

  return React.createElement(PortalContext.Provider, { value }, children);
}

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal debe usarse dentro de <PortalProvider>");
  }
  return ctx;
}
