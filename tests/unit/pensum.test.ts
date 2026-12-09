import { describe, expect, it } from "vitest";
import {
  CAREER_STAGES,
  MED8ES_CYCLES,
  MED8ES_STUDY_PLAN,
  MED8ES_SUBJECTS,
  getStageForYear,
} from "@/data/med8es-pensum";
import {
  MED8ES_SAMPLE_CHAPTERS,
  MED8ES_SAMPLE_FIGURES,
  MED8ES_SAMPLE_FLASHCARDS,
  MED8ES_SAMPLE_GLOSSARY,
  MED8ES_SAMPLE_QUESTIONS,
  MED8ES_SAMPLE_REFERENCES,
} from "@/data/med8es-sample-content";
import { validatePrerequisiteDag } from "@/lib/portal/prerequisites";
import {
  CareerStageSchema,
  FigureSchema,
  FlashcardSchema,
  GlossaryTermSchema,
  PortalQuestionSchema,
  ReferenceSchema,
  StudyPlanSchema,
  TheoryChapterSchema,
} from "@/types/portal";

describe("Med8ES D00101 2025 Pensum & Sample Content", () => {
  it("matches official D00101 2025 metadata and passes StudyPlanSchema", () => {
    const parsed = StudyPlanSchema.safeParse(MED8ES_STUDY_PLAN);
    expect(parsed.success).toBe(true);

    expect(MED8ES_STUDY_PLAN.university).toBe("Universidad de El Salvador");
    expect(MED8ES_STUDY_PLAN.faculty).toBe("Facultad de Medicina");
    expect(MED8ES_STUDY_PLAN.career).toBe("Doctorado en Medicina");
    expect(MED8ES_STUDY_PLAN.code).toBe("D00101");
    expect(MED8ES_STUDY_PLAN.planYear).toBe(2025);
    expect(MED8ES_STUDY_PLAN.modality).toBe("Presencial");
    expect(MED8ES_STUDY_PLAN.totalSubjects).toBe(55);
    expect(MED8ES_STUDY_PLAN.totalUv).toBe(306);
    expect(MED8ES_STUDY_PLAN.academicCredits).toBe(490);
    expect(MED8ES_STUDY_PLAN.minPassingGrade).toBe(6.0);
    expect(MED8ES_STUDY_PLAN.minCum).toBe(7.0);
    expect(MED8ES_STUDY_PLAN.totalCycles).toBe(14);
    expect(MED8ES_STUDY_PLAN.totalYears).toBe(7);
    expect(MED8ES_STUDY_PLAN.socialServiceYears).toBe(1);
    expect(MED8ES_STUDY_PLAN.internadoCycles).toEqual([13, 14]);
    expect(MED8ES_CYCLES).toHaveLength(14);
  });

  it("maps years 1..8 to the 4 career stages (Preclínica, Externado, Internado, Servicio social)", () => {
    expect(CAREER_STAGES).toHaveLength(4);
    for (const stage of CAREER_STAGES) {
      expect(CareerStageSchema.safeParse(stage).success).toBe(true);
    }

    expect(CAREER_STAGES.map((s) => s.id)).toEqual([
      "preclinica",
      "externado",
      "internado",
      "servicio_social",
    ]);

    expect(getStageForYear(1).name).toBe("Preclínica");
    expect(getStageForYear(2).name).toBe("Preclínica");
    expect(getStageForYear(3).name).toBe("Preclínica");
    expect(getStageForYear(4).name).toBe("Externado");
    expect(getStageForYear(5).name).toBe("Externado");
    expect(getStageForYear(6).name).toBe("Externado");
    expect(getStageForYear(7).name).toBe("Internado");
    expect(getStageForYear(8).name).toBe("Servicio social");
  });

  it("contains exactly 55 subjects, 306 total UV, and unique correlatives/codes", () => {
    expect(MED8ES_SUBJECTS).toHaveLength(55);

    const totalUv = MED8ES_SUBJECTS.reduce((sum, s) => sum + s.uv, 0);
    expect(totalUv).toBe(306);

    const correlatives = new Set(MED8ES_SUBJECTS.map((s) => s.correlative));
    expect(correlatives.size).toBe(55);
    for (let i = 1; i <= 55; i++) {
      expect(correlatives.has(i)).toBe(true);
    }

    const codes = new Set(MED8ES_SUBJECTS.map((s) => s.code));
    expect(codes.size).toBe(55);
  });

  it("has a valid prerequisite DAG with no cycles or invalid references", () => {
    const result = validatePrerequisiteDag(MED8ES_SUBJECTS);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("models clinical Internado subjects 50-55 faithfully (including #51 CLG7101)", () => {
    const clinical = MED8ES_SUBJECTS.filter((s) => s.correlative >= 50);
    expect(clinical).toHaveLength(6);

    const clinicalUv = clinical.reduce((sum, s) => sum + s.uv, 0);
    expect(clinicalUv).toBe(100);

    for (const s of clinical) {
      expect(s.isInternado).toBe(true);
      expect(s.year).toBe(7);
      expect(s.prerequisites).toEqual([46, 47, 48, 49]);
    }

    const s51 = MED8ES_SUBJECTS.find((s) => s.correlative === 51);
    expect(s51?.code).toBe("CLG7101");
    expect(s51?.name).toBe("Clínica Ginecológica y Obstétrica");
  });

  it("provides valid sample content batch for every one of the 55 subjects (< 1 MB)", () => {
    for (const subject of MED8ES_SUBJECTS) {
      const id = subject.correlative;

      const chapters = MED8ES_SAMPLE_CHAPTERS.filter((c) => c.subjectId === id);
      expect(chapters.length).toBeGreaterThanOrEqual(1);
      expect(TheoryChapterSchema.safeParse(chapters[0]).success).toBe(true);

      const refs = MED8ES_SAMPLE_REFERENCES.filter((r) => r.subjectId === id);
      expect(refs.length).toBeGreaterThanOrEqual(1);
      expect(ReferenceSchema.safeParse(refs[0]).success).toBe(true);

      const figs = MED8ES_SAMPLE_FIGURES.filter((f) => f.subjectId === id);
      expect(figs.length).toBeGreaterThanOrEqual(1);
      expect(FigureSchema.safeParse(figs[0]).success).toBe(true);

      const mcqs = MED8ES_SAMPLE_QUESTIONS.filter((q) => q.subjectId === id);
      expect(mcqs.length).toBeGreaterThanOrEqual(2);
      for (const q of mcqs) {
        expect(PortalQuestionSchema.safeParse(q).success).toBe(true);
        expect(Object.keys(q.options)).toEqual(["A", "B", "C", "D", "E", "F"]);
      }

      const cards = MED8ES_SAMPLE_FLASHCARDS.filter((f) => f.subjectId === id);
      expect(cards.length).toBeGreaterThanOrEqual(2);
      for (const c of cards) {
        expect(FlashcardSchema.safeParse(c).success).toBe(true);
      }

      const terms = MED8ES_SAMPLE_GLOSSARY.filter((g) => g.subjectId === id);
      expect(terms.length).toBeGreaterThanOrEqual(2);
      for (const t of terms) {
        expect(GlossaryTermSchema.safeParse(t).success).toBe(true);
      }
    }

    // Verify sample payload stays compact (< 1 MB)
    const serializedSize = JSON.stringify({
      chapters: MED8ES_SAMPLE_CHAPTERS,
      refs: MED8ES_SAMPLE_REFERENCES,
      figs: MED8ES_SAMPLE_FIGURES,
      mcqs: MED8ES_SAMPLE_QUESTIONS,
      cards: MED8ES_SAMPLE_FLASHCARDS,
      terms: MED8ES_SAMPLE_GLOSSARY,
    }).length;
    expect(serializedSize).toBeLessThan(1024 * 1024);
  });

  it("uses Med8ES branding and contains no non-APA 'UES' strings in sample content", () => {
    const serializedNonApa = JSON.stringify({
      chapters: MED8ES_SAMPLE_CHAPTERS,
      figs: MED8ES_SAMPLE_FIGURES,
      mcqs: MED8ES_SAMPLE_QUESTIONS,
      cards: MED8ES_SAMPLE_FLASHCARDS,
      terms: MED8ES_SAMPLE_GLOSSARY,
    });
    expect(serializedNonApa).toContain("Med8ES");
    expect(serializedNonApa).not.toMatch(/\bUES\b/i);
  });
});
