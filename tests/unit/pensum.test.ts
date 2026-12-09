import { describe, expect, it } from "vitest";
import { UES_CYCLES, UES_STUDY_PLAN, UES_SUBJECTS } from "@/data/ues-pensum";
import {
  UES_SAMPLE_CHAPTERS,
  UES_SAMPLE_FIGURES,
  UES_SAMPLE_FLASHCARDS,
  UES_SAMPLE_GLOSSARY,
  UES_SAMPLE_QUESTIONS,
  UES_SAMPLE_REFERENCES,
} from "@/data/ues-sample-content";
import { validatePrerequisiteDag } from "@/lib/portal/prerequisites";
import {
  FigureSchema,
  FlashcardSchema,
  GlossaryTermSchema,
  PortalQuestionSchema,
  ReferenceSchema,
  StudyPlanSchema,
  TheoryChapterSchema,
} from "@/types/portal";

describe("UES D00101 2025 Pensum & Sample Content", () => {
  it("matches official D00101 2025 metadata and passes StudyPlanSchema", () => {
    const parsed = StudyPlanSchema.safeParse(UES_STUDY_PLAN);
    expect(parsed.success).toBe(true);

    expect(UES_STUDY_PLAN.university).toBe("Universidad de El Salvador");
    expect(UES_STUDY_PLAN.faculty).toBe("Facultad de Medicina");
    expect(UES_STUDY_PLAN.career).toBe("Doctorado en Medicina");
    expect(UES_STUDY_PLAN.code).toBe("D00101");
    expect(UES_STUDY_PLAN.planYear).toBe(2025);
    expect(UES_STUDY_PLAN.modality).toBe("Presencial");
    expect(UES_STUDY_PLAN.totalSubjects).toBe(55);
    expect(UES_STUDY_PLAN.totalUv).toBe(306);
    expect(UES_STUDY_PLAN.academicCredits).toBe(490);
    expect(UES_STUDY_PLAN.minPassingGrade).toBe(6.0);
    expect(UES_STUDY_PLAN.minCum).toBe(7.0);
    expect(UES_STUDY_PLAN.totalCycles).toBe(14);
    expect(UES_STUDY_PLAN.totalYears).toBe(7);
    expect(UES_STUDY_PLAN.socialServiceYears).toBe(1);
    expect(UES_STUDY_PLAN.internadoCycles).toEqual([13, 14]);
    expect(UES_CYCLES).toHaveLength(14);
  });

  it("contains exactly 55 subjects, 306 total UV, and unique correlatives/codes", () => {
    expect(UES_SUBJECTS).toHaveLength(55);

    const totalUv = UES_SUBJECTS.reduce((sum, s) => sum + s.uv, 0);
    expect(totalUv).toBe(306);

    const correlatives = new Set(UES_SUBJECTS.map((s) => s.correlative));
    expect(correlatives.size).toBe(55);
    for (let i = 1; i <= 55; i++) {
      expect(correlatives.has(i)).toBe(true);
    }

    const codes = new Set(UES_SUBJECTS.map((s) => s.code));
    expect(codes.size).toBe(55);
  });

  it("has a valid prerequisite DAG with no cycles or invalid references", () => {
    const result = validatePrerequisiteDag(UES_SUBJECTS);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("models clinical Internado subjects 50-55 faithfully (including #51 CLG7101)", () => {
    const clinical = UES_SUBJECTS.filter((s) => s.correlative >= 50);
    expect(clinical).toHaveLength(6);

    const clinicalUv = clinical.reduce((sum, s) => sum + s.uv, 0);
    expect(clinicalUv).toBe(100);

    for (const s of clinical) {
      expect(s.isInternado).toBe(true);
      expect(s.year).toBe(7);
      expect(s.prerequisites).toEqual([46, 47, 48, 49]);
    }

    const s51 = UES_SUBJECTS.find((s) => s.correlative === 51);
    expect(s51?.code).toBe("CLG7101");
    expect(s51?.name).toBe("Clínica Ginecológica y Obstétrica");
  });

  it("provides valid sample content batch for every one of the 55 subjects (< 1 MB)", () => {
    for (const subject of UES_SUBJECTS) {
      const id = subject.correlative;

      const chapters = UES_SAMPLE_CHAPTERS.filter((c) => c.subjectId === id);
      expect(chapters.length).toBeGreaterThanOrEqual(1);
      expect(TheoryChapterSchema.safeParse(chapters[0]).success).toBe(true);

      const refs = UES_SAMPLE_REFERENCES.filter((r) => r.subjectId === id);
      expect(refs.length).toBeGreaterThanOrEqual(1);
      expect(ReferenceSchema.safeParse(refs[0]).success).toBe(true);

      const figs = UES_SAMPLE_FIGURES.filter((f) => f.subjectId === id);
      expect(figs.length).toBeGreaterThanOrEqual(1);
      expect(FigureSchema.safeParse(figs[0]).success).toBe(true);

      const mcqs = UES_SAMPLE_QUESTIONS.filter((q) => q.subjectId === id);
      expect(mcqs.length).toBeGreaterThanOrEqual(2);
      for (const q of mcqs) {
        expect(PortalQuestionSchema.safeParse(q).success).toBe(true);
        expect(Object.keys(q.options)).toEqual(["A", "B", "C", "D", "E", "F"]);
      }

      const cards = UES_SAMPLE_FLASHCARDS.filter((f) => f.subjectId === id);
      expect(cards.length).toBeGreaterThanOrEqual(2);
      for (const c of cards) {
        expect(FlashcardSchema.safeParse(c).success).toBe(true);
      }

      const terms = UES_SAMPLE_GLOSSARY.filter((g) => g.subjectId === id);
      expect(terms.length).toBeGreaterThanOrEqual(2);
      for (const t of terms) {
        expect(GlossaryTermSchema.safeParse(t).success).toBe(true);
      }
    }

    // Verify sample payload stays compact (< 1 MB)
    const serializedSize = JSON.stringify({
      chapters: UES_SAMPLE_CHAPTERS,
      refs: UES_SAMPLE_REFERENCES,
      figs: UES_SAMPLE_FIGURES,
      mcqs: UES_SAMPLE_QUESTIONS,
      cards: UES_SAMPLE_FLASHCARDS,
      terms: UES_SAMPLE_GLOSSARY,
    }).length;
    expect(serializedSize).toBeLessThan(1024 * 1024);
  });
});
