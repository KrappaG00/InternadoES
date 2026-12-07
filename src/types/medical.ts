import { z } from "zod";

export const AREA_IDS = [
  "medicina-interna",
  "cirugia",
  "pediatria",
  "ginecologia-obstetricia",
  "temas-generales",
] as const;

export const AreaIdSchema = z.enum(AREA_IDS);
export type AreaId = z.infer<typeof AreaIdSchema>;

export const TOPIC_IDS = [
  "mi-hta",
  "mi-dm",
  "mi-ci",
  "mi-irc",
  "mi-neu",
  "cir-abdomen",
  "cir-trauma",
  "cir-asepsia",
  "cir-fracturas",
  "cir-suturas",
  "ped-gea",
  "ped-ivrs",
  "ped-nac",
  "ped-crisis",
  "ped-electrolitos",
  "go-nacer",
  "go-hpp",
  "go-the",
  "go-sepsis",
  "go-parto",
  "tg-dengue",
  "tg-influenza",
  "tg-febril",
  "tg-rcp",
  "tg-ram",
] as const;

export const TopicIdSchema = z.enum(TOPIC_IDS);
export type TopicId = z.infer<typeof TopicIdSchema>;

export const TOPIC_TO_AREA: Record<TopicId, AreaId> = {
  "mi-hta": "medicina-interna",
  "mi-dm": "medicina-interna",
  "mi-ci": "medicina-interna",
  "mi-irc": "medicina-interna",
  "mi-neu": "medicina-interna",
  "cir-abdomen": "cirugia",
  "cir-trauma": "cirugia",
  "cir-asepsia": "cirugia",
  "cir-fracturas": "cirugia",
  "cir-suturas": "cirugia",
  "ped-gea": "pediatria",
  "ped-ivrs": "pediatria",
  "ped-nac": "pediatria",
  "ped-crisis": "pediatria",
  "ped-electrolitos": "pediatria",
  "go-nacer": "ginecologia-obstetricia",
  "go-hpp": "ginecologia-obstetricia",
  "go-the": "ginecologia-obstetricia",
  "go-sepsis": "ginecologia-obstetricia",
  "go-parto": "ginecologia-obstetricia",
  "tg-dengue": "temas-generales",
  "tg-influenza": "temas-generales",
  "tg-febril": "temas-generales",
  "tg-rcp": "temas-generales",
  "tg-ram": "temas-generales",
};

export const DifficultySchema = z.enum(["basico", "intermedio", "avanzado"]);
export type Difficulty = z.infer<typeof DifficultySchema>;

// ============================================================================
// Manifest
// ============================================================================

export const ManifestAreaSchema = z.object({
  id: AreaIdSchema,
  name: z.string().min(1),
  description: z.string().min(1),
  topicIds: z.array(TopicIdSchema).length(5),
});
export type ManifestArea = z.infer<typeof ManifestAreaSchema>;

export const ManifestTopicSchema = z.object({
  id: TopicIdSchema,
  areaId: AreaIdSchema,
  number: z.string().min(1),
  title: z.string().min(1),
  bibliography: z.string().min(1),
  theoryPath: z.string().min(1),
  mcqsPath: z.string().min(1),
  casesPath: z.string().min(1),
  expectedMcqCount: z.number().int().min(2000).default(2000),
  expectedCaseCount: z.number().int().min(48).default(48),
});
export type ManifestTopic = z.infer<typeof ManifestTopicSchema>;

export const ManifestSchema = z.object({
  version: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  glossaryPath: z.string().min(1),
  areas: z.array(ManifestAreaSchema).length(5),
  topics: z.array(ManifestTopicSchema).length(25),
});
export type Manifest = z.infer<typeof ManifestSchema>;

// ============================================================================
// MCQ (6-Option Multiple Choice Question)
// ============================================================================

export const MCQOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});
export type MCQOption = z.infer<typeof MCQOptionSchema>;

export const MCQSchema = z
  .object({
    id: z.string().min(1),
    topicId: TopicIdSchema,
    areaId: AreaIdSchema,
    subtopic: z.string().min(1),
    difficulty: DifficultySchema,
    stem: z.string().min(10),
    options: z.array(MCQOptionSchema).length(6),
    correctOptionId: z.string().min(1),
    explanation: z.string().min(1),
    reference: z.string().min(1),
  })
  .refine(
    (q) => q.options.some((opt) => opt.id === q.correctOptionId),
    {
      message: "correctOptionId must match one of the 6 options",
      path: ["correctOptionId"],
    }
  )
  .refine(
    (q) => new Set(q.options.map((opt) => opt.id)).size === 6,
    {
      message: "All 6 option IDs must be distinct",
      path: ["options"],
    }
  )
  .refine(
    (q) =>
      new Set(q.options.map((opt) => opt.text.trim().toLowerCase())).size === 6,
    {
      message: "All 6 option texts must be distinct",
      path: ["options"],
    }
  );
export type MCQ = z.infer<typeof MCQSchema>;

// ============================================================================
// Clinical Cases (Interactive Branching DAG + Patient Vitals)
// ============================================================================

export const VitalsSeveritySchema = z.enum([
  "estable",
  "alerta",
  "critico",
  "recuperacion",
]);
export type VitalsSeverity = z.infer<typeof VitalsSeveritySchema>;

export const PatientVitalsSchema = z.object({
  pa: z.string().min(1),
  fc: z.number().finite().nonnegative(),
  fr: z.number().finite().nonnegative(),
  temp: z.number().finite(),
  spo2: z.number().finite().min(0).max(100),
  glasgow: z.number().int().min(3).max(15).optional(),
  statusLabel: z.string().min(1),
  statusSeverity: VitalsSeveritySchema,
});
export type PatientVitals = z.infer<typeof PatientVitalsSchema>;

export const CaseDecisionOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  isOptimal: z.boolean(),
  scoreDelta: z.number(),
  patientReaction: z.string().min(1),
  vitalsAfter: PatientVitalsSchema,
  newFindings: z.string().optional(),
  clinicalRationale: z.string().min(1),
  nextNodeId: z.string().min(1).nullable(),
});
export type CaseDecisionOption = z.infer<typeof CaseDecisionOptionSchema>;

export const CaseNodeSchema = z.object({
  id: z.string().min(1),
  stageTitle: z.string().min(1),
  prompt: z.string().min(1),
  options: z.array(CaseDecisionOptionSchema).min(2),
});
export type CaseNode = z.infer<typeof CaseNodeSchema>;

export const PatientProfileSchema = z.object({
  age: z.number().finite().nonnegative(),
  sex: z.enum(["M", "F"]),
  context: z.string().min(1),
});
export type PatientProfile = z.infer<typeof PatientProfileSchema>;

export const ClinicalCaseSchema = z
  .object({
    id: z.string().min(1),
    topicId: TopicIdSchema,
    areaId: AreaIdSchema,
    title: z.string().min(1),
    difficulty: DifficultySchema,
    setting: z.string().min(1),
    patientProfile: PatientProfileSchema,
    initialPresentation: z.string().min(1),
    initialVitals: PatientVitalsSchema,
    startNodeId: z.string().min(1),
    nodes: z.record(z.string(), CaseNodeSchema),
    finalSummary: z.string().min(1),
    reference: z.string().min(1),
  })
  .refine((c) => Boolean(c.nodes[c.startNodeId]), {
    message: "startNodeId must exist in nodes",
    path: ["startNodeId"],
  });
export type ClinicalCase = z.infer<typeof ClinicalCaseSchema>;

// ============================================================================
// Pedagogical Theory Module
// ============================================================================

export const TheoryTableSchema = z.object({
  headers: z.array(z.string().min(1)).min(1),
  rows: z.array(z.array(z.string())).min(1),
});
export type TheoryTable = z.infer<typeof TheoryTableSchema>;

export const TheorySectionSchema = z.object({
  id: z.string().min(1),
  heading: z.string().min(1),
  contentMarkdown: z.string().min(1),
  clinicalPearls: z.array(z.string().min(1)).optional(),
  redFlags: z.array(z.string().min(1)).optional(),
  tables: z.array(TheoryTableSchema).optional(),
});
export type TheorySection = z.infer<typeof TheorySectionSchema>;

export const TheoryModuleSchema = z.object({
  topicId: TopicIdSchema,
  areaId: AreaIdSchema,
  title: z.string().min(1),
  bibliography: z.string().min(1),
  estimatedMinutes: z.number().int().positive(),
  learningObjectives: z.array(z.string().min(1)).min(1),
  sections: z.array(TheorySectionSchema).min(1),
});
export type TheoryModule = z.infer<typeof TheoryModuleSchema>;

// ============================================================================
// Medical Glossary
// ============================================================================

export const GlossaryTermSchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1),
  areaIds: z.array(AreaIdSchema).min(1),
  topicIds: z.array(TopicIdSchema).min(1),
  category: z.string().min(1),
  meaning: z.string().min(1),
  pathophysiology: z.string().min(1),
  appearance: z.string().min(1),
  visualDiagramKey: z.string().optional(),
});
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;
