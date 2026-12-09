import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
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
import { computeSubjectContentProgress } from "@/lib/portal/completeness";
import {
  getPortalDataBaseUrl,
  hydrateCompactFlashcard,
  hydrateCompactGlossaryTerm,
  hydrateCompactMcq,
} from "@/lib/portal/contentLoader";
import { serializeUserStateForStorage, type PortalState } from "@/lib/portal/store";
import {
  CompactFlashcardChunkSchema,
  CompactGlossaryChunkSchema,
  CompactMcqChunkSchema,
  CompactTheoryChunkSchema,
  OPTION_LETTERS,
  PortalManifestSchema,
  type SubjectStatus,
} from "@/types/portal";
import { validatePortalData } from "../../scripts/validate-portal-data";

const PORTAL_DIR = path.resolve(process.cwd(), "public/data/portal");

describe("M9: Portal Static Manifest, Subject #1 Targets, Lazy Loader & Decoupled Store", () => {
  const originalBaseUrl = process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL;

  afterEach(() => {
    if (originalBaseUrl === undefined) {
      delete process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL = originalBaseUrl;
    }
  });

  it("getPortalDataBaseUrl defaults to /data/portal and respects NEXT_PUBLIC_PORTAL_DATA_BASE_URL", () => {
    delete process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL;
    expect(getPortalDataBaseUrl()).toBe("/data/portal");

    process.env.NEXT_PUBLIC_PORTAL_DATA_BASE_URL = "https://cdn.med8es.example.com/portal///";
    expect(getPortalDataBaseUrl()).toBe("https://cdn.med8es.example.com/portal");
  });

  it("public/data/portal/manifest.json indexes all 55 subjects and passes validatePortalData()", () => {
    const manifestPath = path.join(PORTAL_DIR, "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const parsed = PortalManifestSchema.parse(
      JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    );
    expect(parsed.totalSubjects).toBe(55);
    expect(parsed.subjects).toHaveLength(55);

    const subject1 = parsed.subjects.find((s) => s.subjectId === 1);
    expect(subject1).toBeDefined();
    expect(subject1?.hasStaticData).toBe(true);
    expect(subject1?.theoryWordCount).toBeGreaterThanOrEqual(SUBJECT_CONTENT_MINIMUMS.theoryWords);
    expect(subject1?.questionsCount).toBe(SUBJECT_CONTENT_MINIMUMS.questions);
    expect(subject1?.flashcardsCount).toBe(SUBJECT_CONTENT_MINIMUMS.flashcards);
    expect(subject1?.glossaryCount).toBe(SUBJECT_CONTENT_MINIMUMS.glossaryTerms);
    expect(subject1?.canMarkComplete).toBe(true);

    const report = validatePortalData();
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.completeSubjectsCount).toBeGreaterThanOrEqual(1);
  });

  it("Subject #1 compact chunks hydrate cleanly, meet 50k/3k/1,760/150 targets, and enable contenido completo seal", () => {
    const sub1Dir = path.join(PORTAL_DIR, "subjects/1");
    const theory = CompactTheoryChunkSchema.parse(
      JSON.parse(fs.readFileSync(path.join(sub1Dir, "theory.json"), "utf8"))
    );
    const mcqs = CompactMcqChunkSchema.parse(
      JSON.parse(fs.readFileSync(path.join(sub1Dir, "mcqs.json"), "utf8"))
    );
    const flashcards = CompactFlashcardChunkSchema.parse(
      JSON.parse(fs.readFileSync(path.join(sub1Dir, "flashcards.json"), "utf8"))
    );
    const glossary = CompactGlossaryChunkSchema.parse(
      JSON.parse(fs.readFileSync(path.join(sub1Dir, "glossary.json"), "utf8"))
    );

    const hydratedQuestions = mcqs.items.map((item) => hydrateCompactMcq(1, item));
    const hydratedFlashcards = flashcards.items.map((item) =>
      hydrateCompactFlashcard(1, item, { repetitions: 2, interval: 6 })
    );
    const hydratedGlossary = glossary.items.map((item) =>
      hydrateCompactGlossaryTerm(1, item)
    );

    expect(hydratedFlashcards[0]?.repetitions).toBe(2);
    expect(hydratedFlashcards[0]?.interval).toBe(6);

    // Verify all 6 answer options A-F are represented in Subject #1 MCQs
    const dist = new Map<string, number>();
    for (const q of hydratedQuestions) {
      dist.set(q.correctOption, (dist.get(q.correctOption) ?? 0) + 1);
    }
    for (const letter of OPTION_LETTERS) {
      expect(dist.get(letter) ?? 0).toBeGreaterThan(0);
    }

    const progress = computeSubjectContentProgress(1, {
      theoryChapters: theory.chapters,
      references: theory.references,
      citations: theory.citations,
      figures: theory.figures,
      questions: hydratedQuestions,
      flashcards: hydratedFlashcards,
      glossaryTerms: hydratedGlossary,
    });

    expect(progress.theoryWordCount).toBeGreaterThanOrEqual(50000);
    expect(progress.questionsCount).toBe(3000);
    expect(progress.flashcardsCount).toBe(1760);
    expect(progress.glossaryCount).toBe(150);
    expect(progress.hasApa7Blockers).toBe(false);
    expect(progress.hasFigureBlockers).toBe(false);
    expect(progress.canMarkComplete).toBe(true);
  });

  it("serializeUserStateForStorage omits bulk static content and preserves user-mutable state & SRS deltas", () => {
    const rawStatuses: Record<number, SubjectStatus> = {};
    for (const s of MED8ES_SUBJECTS) {
      rawStatuses[s.correlative] = s.prerequisites.length === 0 ? "no_iniciada" : "bloqueada";
    }
    rawStatuses[1] = "aprobada";

    const state: PortalState = {
      subjects: MED8ES_SUBJECTS,
      rawSubjectStatuses: rawStatuses,
      subjectGrades: { 1: 9.2 },
      theoryChapters: MED8ES_SAMPLE_CHAPTERS,
      references: MED8ES_SAMPLE_REFERENCES,
      citations: MED8ES_SAMPLE_CITATIONS,
      figures: MED8ES_SAMPLE_FIGURES,
      flashcards: MED8ES_SAMPLE_FLASHCARDS,
      questions: MED8ES_SAMPLE_QUESTIONS,
      glossaryTerms: MED8ES_SAMPLE_GLOSSARY,
      personalNotes: [
        {
          id: "note-user-1",
          subjectId: 1,
          title: "Repaso ácido-base",
          content: "pH = pKa + log([HCO3-]/0.03*pCO2)",
          tags: ["quimica"],
          updatedAt: "2026-12-09T00:00:00.000Z",
        },
      ],
      bookmarks: ["subject-1"],
      offlineSubjects: [1],
      plannerGoals: [],
      simulatorAttempts: [],
      completedContentSubjects: [1],
      auditLog: [],
    };

    const serialized = serializeUserStateForStorage(state, "estudiante", {
      "fc-qui118-1": { repetitions: 3, interval: 10, easeFactor: 2.6 },
    });

    const parsed = JSON.parse(serialized) as Record<string, unknown>;
    expect(parsed.subjects).toBeUndefined();
    expect(parsed.theoryChapters).toEqual([]);
    expect(parsed.questions).toEqual([]);
    expect(parsed.flashcards).toEqual([]);
    expect(parsed.glossaryTerms).toEqual([]);
    expect(parsed.personalNotes).toHaveLength(1);
    expect(parsed.completedContentSubjects).toEqual([1]);
    expect(
      (parsed.flashcardSrsDeltas as Record<string, { interval: number }>)["fc-qui118-1"]
        ?.interval
    ).toBe(10);
    // Payload stays tiny (< 10 KB) instead of megabytes
    expect(serialized.length).toBeLessThan(10 * 1024);
  });
});
