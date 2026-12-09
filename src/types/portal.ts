import { z } from "zod";

// ============================================================================
// Roles & Status Enums
// ============================================================================

export const USER_ROLES = [
  "estudiante",
  "docente",
  "administrador",
  "invitado",
] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const SUBJECT_STATUSES = [
  "no_iniciada",
  "en_curso",
  "aprobada",
  "bloqueada",
] as const;
export const SubjectStatusSchema = z.enum(SUBJECT_STATUSES);
export type SubjectStatus = z.infer<typeof SubjectStatusSchema>;

export const REVIEW_STATUSES = [
  "borrador",
  "borrador_ia",
  "en_revision",
  "validado",
  "obsoleto",
] as const;
export const ReviewStatusSchema = z.enum(REVIEW_STATUSES);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

// ============================================================================
// Career Stages, Study Plan, Cycles & Subjects (D00101 2025)
// ============================================================================

export const CAREER_STAGE_IDS = [
  "preclinica",
  "externado",
  "internado",
  "servicio_social",
] as const;
export const CareerStageIdSchema = z.enum(CAREER_STAGE_IDS);
export type CareerStageId = z.infer<typeof CareerStageIdSchema>;

export const CareerStageSchema = z.object({
  id: CareerStageIdSchema,
  name: z.string().min(1),
  years: z.array(z.number().int().min(1).max(8)).min(1),
  description: z.string().min(1),
});
export type CareerStage = z.infer<typeof CareerStageSchema>;

export const CycleSchema = z.object({
  number: z.number().int().min(1).max(14),
  roman: z.string().min(1),
  year: z.number().int().min(1).max(7),
  name: z.string().min(1),
  isInternado: z.boolean().default(false),
});
export type Cycle = z.infer<typeof CycleSchema>;

export const SubjectSchema = z.object({
  correlative: z.number().int().min(1).max(55),
  code: z.string().min(4),
  name: z.string().min(1),
  uv: z.number().int().positive(),
  cycle: z.number().int().min(1).max(14),
  cycleLabel: z.string().min(1).optional(),
  year: z.number().int().min(1).max(7),
  prerequisites: z.array(z.number().int().min(1).max(55)),
  prerequisiteNote: z.string().optional(),
  isInternado: z.boolean().optional(),
  porValidar: z.boolean().optional(),
});
export type Subject = z.infer<typeof SubjectSchema>;

export const StudyPlanSchema = z.object({
  university: z.string().min(1),
  faculty: z.string().min(1),
  career: z.string().min(1),
  code: z.string().min(1),
  planYear: z.number().int(),
  modality: z.string().min(1),
  totalSubjects: z.number().int().positive(),
  totalUv: z.number().int().positive(),
  academicCredits: z.number().int().positive(),
  minPassingGrade: z.number().positive(),
  minCum: z.number().positive(),
  totalCycles: z.number().int().positive(),
  totalYears: z.number().int().positive(),
  socialServiceYears: z.number().int().positive(),
  internadoCycles: z.array(z.number().int()),
  degreeTitle: z.string().min(1),
  approvalAgreement: z.string().min(1),
  officialStampDate: z.string().min(1),
  cycles: z.array(CycleSchema),
  subjects: z.array(SubjectSchema),
});
export type StudyPlan = z.infer<typeof StudyPlanSchema>;

// ============================================================================
// Theory, APA 7 References, Citations & Figures
// ============================================================================

export const TheorySectionSchema = z.object({
  id: z.string().min(1),
  chapterId: z.string().min(1),
  title: z.string().min(1),
  order: z.number().int().min(1),
  level: z.number().int().min(1).max(4).default(2),
  contentMarkdown: z.string().min(1),
  wordCount: z.number().int().min(0),
});
export type TheorySection = z.infer<typeof TheorySectionSchema>;

export const TheoryChapterSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  parentId: z.string().nullable().optional(),
  title: z.string().min(1),
  slug: z.string().min(1),
  order: z.number().int().min(1),
  introduction: z.string().min(1),
  objectives: z.array(z.string().min(1)).min(1),
  development: z.string().min(1),
  keyConcepts: z.array(z.string().min(1)).min(1),
  clinicalExamples: z.array(z.string().min(1)).default([]),
  summary: z.string().min(1),
  selfAssessment: z.array(z.string().min(1)).default([]),
  contentMarkdown: z.string().min(1),
  wordCount: z.number().int().min(0),
  status: ReviewStatusSchema,
  version: z.string().min(1),
  authorId: z.string().min(1),
  reviewerId: z.string().optional(),
  lastReviewedAt: z.string().optional(),
  aiAssisted: z.boolean().default(false),
  sections: z.array(TheorySectionSchema).optional(),
});
export type TheoryChapter = z.infer<typeof TheoryChapterSchema>;

export const REFERENCE_TYPES = [
  "libro",
  "capitulo_libro",
  "articulo",
  "guia_clinica",
  "documento_institucional",
  "tesis",
  "web",
  "dataset",
  "norma",
] as const;
export const ReferenceTypeSchema = z.enum(REFERENCE_TYPES);
export type ReferenceType = z.infer<typeof ReferenceTypeSchema>;

export const ReferenceSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  chapterId: z.string().optional(),
  authors: z.array(z.string().min(1)).min(1),
  year: z.union([z.number().int(), z.string().min(1)]),
  title: z.string().min(1),
  source: z.string().min(1),
  doi: z.string().optional(),
  url: z.string().optional(),
  type: ReferenceTypeSchema,
  accessed_at: z.string().optional(),
  apa_formatted: z.string().min(1),
  valid: z.boolean(),
  review_status: ReviewStatusSchema,
});
export type Reference = z.infer<typeof ReferenceSchema>;

export const CITATION_TYPES = [
  "parenthetical",
  "narrative",
  "quote",
] as const;
export const CitationTypeSchema = z.enum(CITATION_TYPES);
export type CitationType = z.infer<typeof CitationTypeSchema>;

export const CitationSchema = z.object({
  id: z.string().min(1),
  chapterId: z.string().min(1),
  referenceId: z.string().min(1),
  in_text_form: z.string().min(1),
  page: z.string().optional(),
  type: CitationTypeSchema,
  validated: z.boolean(),
});
export type Citation = z.infer<typeof CitationSchema>;

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^\/(?!\/)/.test(trimmed)) return true;
  if (/^data:image\/[a-z0-9.+-]+[,;]/i.test(trimmed)) return true;
  return isSafeHttpUrl(trimmed);
}

export const FigureSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  chapterId: z.string().optional(),
  title: z.string().min(1),
  description: z.string().min(1),
  alt_text: z.string().min(1),
  caption: z.string().min(1),
  file_url: z.string().min(1).refine(isSafeImageUrl, {
    message: "file_url debe iniciar con https://, http://, / o data:image/",
  }),
  source: z.string().min(1),
  author: z.string().min(1),
  license: z.string().min(1),
  license_url: z.string().min(1).refine(isSafeHttpUrl, {
    message: "license_url debe iniciar con http:// o https://",
  }),
  review_status: ReviewStatusSchema,
  created_at: z.string().min(1),
});
export type Figure = z.infer<typeof FigureSchema>;

// ============================================================================
// Flashcards (5 Types + SM-2 / FSRS)
// ============================================================================

export const FLASHCARD_TYPES = [
  "basica",
  "cloze",
  "imagen",
  "caso_clinico",
  "definicion",
] as const;
export const FlashcardTypeSchema = z.enum(FLASHCARD_TYPES);
export type FlashcardType = z.infer<typeof FlashcardTypeSchema>;

export const DIFFICULTY_LEVELS = [
  "basica",
  "intermedia",
  "avanzada",
] as const;
export const DifficultyLevelSchema = z.enum(DIFFICULTY_LEVELS);
export type DifficultyLevel = z.infer<typeof DifficultyLevelSchema>;

export const FlashcardSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  topicId: z.string().optional(),
  type: FlashcardTypeSchema,
  front: z.string().min(1),
  back: z.string().min(1),
  imageUrl: z
    .string()
    .refine((val) => val === "" || isSafeImageUrl(val), {
      message: "imageUrl debe iniciar con https://, http://, / o data:image/",
    })
    .optional(),
  tags: z.array(z.string()).default([]),
  difficulty: DifficultyLevelSchema,
  source: z.string().min(1),
  review_status: ReviewStatusSchema,
  created_at: z.string().min(1),
  // SM-2 & FSRS spaced-repetition fields
  algorithm: z.enum(["sm2", "fsrs"]).default("sm2"),
  easeFactor: z.number().min(1.3).default(2.5),
  interval: z.number().min(0).default(0),
  repetitions: z.number().int().min(0).default(0),
  dueDate: z.string().min(1),
  lastReviewedAt: z.string().optional(),
  lapses: z.number().int().min(0).default(0),
  stability: z.number().min(0).optional(),
  difficultyFsrs: z.number().min(0).max(10).optional(),
  state: z.enum(["new", "learning", "review", "relearning"]).default("new"),
});
export type Flashcard = z.infer<typeof FlashcardSchema>;

// ============================================================================
// Simulator Questions (6 Options A-F) & Attempts
// ============================================================================

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;
export const OptionLetterSchema = z.enum(OPTION_LETTERS);
export type OptionLetter = z.infer<typeof OptionLetterSchema>;

export const COGNITIVE_LEVELS = [
  "recordar",
  "comprender",
  "aplicar",
  "analizar",
] as const;
export const CognitiveLevelSchema = z.enum(COGNITIVE_LEVELS);
export type CognitiveLevel = z.infer<typeof CognitiveLevelSchema>;

export const PortalQuestionOptionsSchema = z.object({
  A: z.string().min(1),
  B: z.string().min(1),
  C: z.string().min(1),
  D: z.string().min(1),
  E: z.string().min(1),
  F: z.string().min(1),
});
export type PortalQuestionOptions = z.infer<typeof PortalQuestionOptionsSchema>;

export const PortalQuestionSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  topicId: z.string().optional(),
  stem: z.string().min(1),
  options: PortalQuestionOptionsSchema,
  correctOption: OptionLetterSchema,
  explanation: z.string().min(1),
  difficulty: DifficultyLevelSchema,
  cognitiveLevel: CognitiveLevelSchema,
  source: z.string().min(1),
  reviewStatus: ReviewStatusSchema,
  author: z.string().min(1),
  createdAt: z.string().min(1),
});
export type PortalQuestion = z.infer<typeof PortalQuestionSchema>;

export const SimulatorAttemptSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55).optional(),
  cycle: z.number().int().min(1).max(14).optional(),
  mode: z.string().min(1),
  totalQuestions: z.number().int().min(1),
  correctCount: z.number().int().min(0),
  scorePercentage: z.number().min(0).max(100),
  durationSeconds: z.number().min(0),
  weakTopics: z.array(z.string()).default([]),
  completedAt: z.string().min(1),
});
export type SimulatorAttempt = z.infer<typeof SimulatorAttemptSchema>;

// ============================================================================
// Glossary, Study Planner, Notes, Progress & Audit Log
// ============================================================================

export const GlossaryTermSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  term: z.string().min(1),
  definition: z.string().min(1),
  synonyms: z.array(z.string()).default([]),
  abbreviations: z.array(z.string()).default([]),
  topicId: z.string().optional(),
  referenceId: z.string().optional(),
  reviewStatus: ReviewStatusSchema,
  createdAt: z.string().min(1),
});
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;

export const StudyPlanGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subjectId: z.number().int().min(1).max(55).optional(),
  cycle: z.number().int().min(1).max(14).optional(),
  targetDate: z.string().optional(),
  targetHours: z.number().min(0).optional(),
  completed: z.boolean().default(false),
  isInternadoMode: z.boolean().default(false),
  createdAt: z.string().min(1),
});
export type StudyPlanGoal = z.infer<typeof StudyPlanGoalSchema>;

export const ContentProgressSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  theoryWordCount: z.number().int().min(0),
  theoryTarget: z.number().int().positive().default(50000),
  questionsCount: z.number().int().min(0),
  questionsTarget: z.number().int().positive().default(3000),
  flashcardsCount: z.number().int().min(0),
  flashcardsTarget: z.number().int().positive().default(1760),
  glossaryCount: z.number().int().min(0),
  glossaryTarget: z.number().int().positive().default(150),
  figuresCount: z.number().int().min(0),
  referencesCount: z.number().int().min(0),
  completionPercentage: z.number().min(0).max(100),
  canMarkComplete: z.boolean(),
});
export type ContentProgress = z.infer<typeof ContentProgressSchema>;

export const PersonalNoteSchema = z.object({
  id: z.string().min(1),
  subjectId: z.number().int().min(1).max(55),
  chapterId: z.string().optional(),
  title: z.string().min(1),
  content: z.string(),
  tags: z.array(z.string()).default([]),
  updatedAt: z.string().min(1),
});
export type PersonalNote = z.infer<typeof PersonalNoteSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  actorRole: UserRoleSchema,
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().optional(),
  summary: z.string().min(1),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

// ============================================================================
// Static Portal Manifest & Compact Lazy-Loaded Subject Chunks (M9)
// ============================================================================

export const PortalManifestSubjectSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  code: z.string().min(1),
  name: z.string().min(1),
  hasStaticData: z.boolean(),
  theoryWordCount: z.number().int().min(0),
  questionsCount: z.number().int().min(0),
  flashcardsCount: z.number().int().min(0),
  glossaryCount: z.number().int().min(0),
  figuresCount: z.number().int().min(0),
  referencesCount: z.number().int().min(0),
  unvalidatedReferencesCount: z.number().int().min(0).default(0),
  unlicensedFiguresCount: z.number().int().min(0).default(0),
  hasChapterApa7Errors: z.boolean().default(false),
  canMarkComplete: z.boolean(),
});
export type PortalManifestSubject = z.infer<typeof PortalManifestSubjectSchema>;

export const PortalManifestSchema = z.object({
  schemaVersion: z.number().int().positive(),
  generatedAt: z.string().min(1),
  totalSubjects: z.number().int().min(1).max(55),
  subjects: z.array(PortalManifestSubjectSchema),
});
export type PortalManifest = z.infer<typeof PortalManifestSchema>;

export const CompactTheoryChunkSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  chapters: z.array(TheoryChapterSchema),
  references: z.array(ReferenceSchema),
  citations: z.array(CitationSchema),
  figures: z.array(FigureSchema),
});
export type CompactTheoryChunk = z.infer<typeof CompactTheoryChunkSchema>;

export const CompactMcqItemSchema = z.object({
  id: z.string().min(1),
  t: z.string().optional(),
  s: z.string().min(1),
  o: z.tuple([
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
    z.string().min(1),
  ]),
  c: OptionLetterSchema,
  e: z.string().min(1),
  d: DifficultyLevelSchema,
  l: CognitiveLevelSchema,
  src: z.string().min(1),
  r: ReviewStatusSchema.optional(),
  a: z.string().optional(),
  dt: z.string().optional(),
});
export type CompactMcqItem = z.infer<typeof CompactMcqItemSchema>;

export const CompactMcqChunkSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  items: z.array(CompactMcqItemSchema),
});
export type CompactMcqChunk = z.infer<typeof CompactMcqChunkSchema>;

export const CompactFlashcardItemSchema = z.object({
  id: z.string().min(1),
  t: z.string().optional(),
  y: FlashcardTypeSchema,
  f: z.string().min(1),
  b: z.string().min(1),
  img: z.string().optional(),
  g: z.array(z.string()).optional(),
  d: DifficultyLevelSchema,
  src: z.string().min(1),
  r: ReviewStatusSchema.optional(),
  dt: z.string().optional(),
});
export type CompactFlashcardItem = z.infer<typeof CompactFlashcardItemSchema>;

export const CompactFlashcardChunkSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  items: z.array(CompactFlashcardItemSchema),
});
export type CompactFlashcardChunk = z.infer<typeof CompactFlashcardChunkSchema>;

export const CompactGlossaryItemSchema = z.object({
  id: z.string().min(1),
  m: z.string().min(1),
  df: z.string().min(1),
  syn: z.array(z.string()).optional(),
  abbr: z.array(z.string()).optional(),
  t: z.string().optional(),
  ref: z.string().optional(),
  r: ReviewStatusSchema.optional(),
  dt: z.string().optional(),
});
export type CompactGlossaryItem = z.infer<typeof CompactGlossaryItemSchema>;

export const CompactGlossaryChunkSchema = z.object({
  subjectId: z.number().int().min(1).max(55),
  items: z.array(CompactGlossaryItemSchema),
});
export type CompactGlossaryChunk = z.infer<typeof CompactGlossaryChunkSchema>;

export const FlashcardSrsDeltaSchema = z.object({
  algorithm: z.enum(["sm2", "fsrs"]).optional(),
  easeFactor: z.number().min(1.3).optional(),
  interval: z.number().min(0).optional(),
  repetitions: z.number().int().min(0).optional(),
  dueDate: z.string().min(1).optional(),
  lastReviewedAt: z.string().optional(),
  lapses: z.number().int().min(0).optional(),
  stability: z.number().min(0).optional(),
  difficultyFsrs: z.number().min(0).max(10).optional(),
  state: z.enum(["new", "learning", "review", "relearning"]).optional(),
});
export type FlashcardSrsDelta = z.infer<typeof FlashcardSrsDeltaSchema>;

