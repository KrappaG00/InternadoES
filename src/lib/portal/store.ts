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
import { UES_SUBJECTS } from "@/data/ues-pensum";
import {
  UES_SAMPLE_CHAPTERS,
  UES_SAMPLE_CITATIONS,
  UES_SAMPLE_FIGURES,
  UES_SAMPLE_FLASHCARDS,
  UES_SAMPLE_GLOSSARY,
  UES_SAMPLE_QUESTIONS,
  UES_SAMPLE_REFERENCES,
} from "@/data/ues-sample-content";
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
  AuditLogEntrySchema,
  CitationSchema,
  FigureSchema,
  FlashcardSchema,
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
  type GlossaryTerm,
  type PersonalNote,
  type PortalQuestion,
  type Reference,
  type SimulatorAttempt,
  type StudyPlanGoal,
  type Subject,
  type SubjectStatus,
  type TheoryChapter,
  type UserRole,
} from "@/types/portal";

const OPT_IN_STORAGE_KEY = "ues_portal_persistence_opt_in";
const STATE_STORAGE_KEY = "ues_portal_state_v1";

export const PortalBackupStateSchema = z.object({
  subjects: z.array(SubjectSchema).optional(),
  rawSubjectStatuses: z.record(z.string().regex(/^\d+$/), SubjectStatusSchema).optional(),
  subjectGrades: z.record(z.string().regex(/^\d+$/), z.number().finite().min(0).max(10)).optional(),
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

function createInitialState(): PortalState {
  const initialRawStatuses: Record<number, SubjectStatus> = {};
  for (const s of UES_SUBJECTS) {
    initialRawStatuses[s.correlative] =
      s.prerequisites.length === 0 ? "no_iniciada" : "bloqueada";
  }

  return {
    subjects: UES_SUBJECTS,
    rawSubjectStatuses: initialRawStatuses,
    subjectGrades: {},
    theoryChapters: UES_SAMPLE_CHAPTERS,
    references: UES_SAMPLE_REFERENCES,
    citations: UES_SAMPLE_CITATIONS,
    figures: UES_SAMPLE_FIGURES,
    flashcards: UES_SAMPLE_FLASHCARDS,
    questions: UES_SAMPLE_QUESTIONS,
    glossaryTerms: UES_SAMPLE_GLOSSARY,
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
    const probeKey = "ues_portal_probe";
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
            setState((prev) => ({
              ...prev,
              ...incoming,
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

  // Persist to localStorage ONLY when opt-in is explicitly enabled
  useEffect(() => {
    if (!localPersistenceEnabled) return;
    const storage = getSafeLocalStorage();
    if (!storage) return;

    try {
      storage.setItem(OPT_IN_STORAGE_KEY, "true");
      storage.setItem(STATE_STORAGE_KEY, JSON.stringify({ ...state, role }));
    } catch {
      // Ignore quota exceeded / blocked storage
    }
  }, [state, role, localPersistenceEnabled]);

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
    setLocalPersistenceState(false);
    setRoleState("estudiante");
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

  const toggleOfflineSubject = useCallback((subjectId: number) => {
    setState((prev) => {
      const exists = prev.offlineSubjects.includes(subjectId);
      return {
        ...prev,
        offlineSubjects: exists
          ? prev.offlineSubjects.filter((id) => id !== subjectId)
          : [...prev.offlineSubjects, subjectId],
      };
    });
  }, []);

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
    return JSON.stringify(
      {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        role,
        state,
      },
      null,
      2
    );
  }, [role, state]);

  const importBackupJson = useCallback(
    (json: string): { ok: boolean; error?: string } => {
      try {
        const rawParsed: unknown = JSON.parse(json);
        const validation = PortalBackupSchema.safeParse(rawParsed);
        if (!validation.success) {
          return { ok: false, error: "Formato de respaldo JSON inválido." };
        }
        const { state: incoming, role: incomingRole } = validation.data;
        setState((prev) => ({
          ...prev,
          ...incoming,
          subjects:
            Array.isArray(incoming.subjects) && incoming.subjects.length === 55
              ? incoming.subjects
              : prev.subjects,
          auditLog: [
            makeAuditEntry(role, "restaurar_respaldo", "sistema", "Respaldo JSON restaurado"),
            ...prev.auditLog.slice(0, 199),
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
