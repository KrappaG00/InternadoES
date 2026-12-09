import { describe, expect, it } from "vitest";
import { SUBJECT_CONTENT_MINIMUMS } from "@/data/med8es-pensum";
import {
  computeSubjectContentProgress,
  getCompletenessBlockers,
} from "@/lib/portal/completeness";
import { exportGlossaryCsv } from "@/lib/portal/pdfExport";
import { PortalBackupStateSchema } from "@/lib/portal/store";
import {
  FigureSchema,
  FlashcardSchema,
  type Figure,
  type Flashcard,
  type GlossaryTerm,
  type PortalQuestion,
  type Reference,
  type TheoryChapter,
} from "@/types/portal";

function makeChapter(subjectId: number, wordCount: number): TheoryChapter {
  return {
    id: `chap-${subjectId}`,
    subjectId,
    title: "Capítulo de prueba",
    slug: "capitulo-prueba",
    order: 1,
    introduction: "Introducción",
    objectives: ["Objetivo 1"],
    development: "Desarrollo",
    keyConcepts: ["Concepto 1"],
    clinicalExamples: [],
    summary: "Resumen",
    selfAssessment: [],
    contentMarkdown: "# Capítulo de prueba",
    wordCount,
    status: "validado",
    version: "1.0.0",
    authorId: "docente",
    aiAssisted: false,
  };
}

function makeQuestion(subjectId: number, idx: number): PortalQuestion {
  return {
    id: `q-${idx}`,
    subjectId,
    stem: `Pregunta ${idx}`,
    options: { A: "1", B: "2", C: "3", D: "4", E: "5", F: "6" },
    correctOption: "A",
    explanation: "Explicación",
    difficulty: "basica",
    cognitiveLevel: "recordar",
    source: "Test",
    reviewStatus: "validado",
    author: "docente",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeFlashcard(subjectId: number, idx: number): Flashcard {
  return {
    id: `fc-${idx}`,
    subjectId,
    type: "basica",
    front: `Frente ${idx}`,
    back: `Reverso ${idx}`,
    tags: [],
    difficulty: "basica",
    source: "Test",
    review_status: "validado",
    created_at: "2026-01-01T00:00:00.000Z",
    algorithm: "sm2",
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    dueDate: "2026-01-01T00:00:00.000Z",
    lapses: 0,
    state: "new",
  };
}

function makeGlossaryTerm(subjectId: number, idx: number): GlossaryTerm {
  return {
    id: `gl-${idx}`,
    subjectId,
    term: `Término ${idx}`,
    definition: `Definición ${idx}`,
    synonyms: [],
    abbreviations: [],
    reviewStatus: "validado",
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("Content-Completeness Gate (src/lib/portal/completeness.ts)", () => {
  it("blocks completion when below any of the 4 minimums and reports exact Spanish blockers", () => {
    const progress = computeSubjectContentProgress(1, {
      theoryChapters: [makeChapter(1, 1200)],
      questions: [makeQuestion(1, 1)],
      flashcards: [makeFlashcard(1, 1)],
      glossaryTerms: [makeGlossaryTerm(1, 1)],
      figures: [],
      references: [],
    });

    expect(progress.canMarkComplete).toBe(false);
    expect(progress.theoryTarget).toBe(50000);
    expect(progress.questionsTarget).toBe(3000);
    expect(progress.flashcardsTarget).toBe(1760);
    expect(progress.glossaryTarget).toBe(150);

    const blockers = getCompletenessBlockers(progress);
    expect(blockers).toHaveLength(4);
    expect(blockers[0]).toMatch(/Teoría insuficiente/i);
    expect(blockers[1]).toMatch(/Banco de preguntas insuficiente/i);
    expect(blockers[2]).toMatch(/Flashcards insuficientes/i);
    expect(blockers[3]).toMatch(/Glosario insuficiente/i);
  });

  it("allows completion ONLY when all 4 minimums are met and no APA 7 / figure blockers exist", () => {
    const questions = Array.from({ length: SUBJECT_CONTENT_MINIMUMS.questions }, (_, i) =>
      makeQuestion(1, i)
    );
    const flashcards = Array.from({ length: SUBJECT_CONTENT_MINIMUMS.flashcards }, (_, i) =>
      makeFlashcard(1, i)
    );
    const glossaryTerms = Array.from(
      { length: SUBJECT_CONTENT_MINIMUMS.glossaryTerms },
      (_, i) => makeGlossaryTerm(1, i)
    );
    const validRef: Reference = {
      id: "ref-1",
      subjectId: 1,
      authors: ["Kasper, D."],
      year: 2022,
      title: "Harrison",
      source: "McGraw-Hill",
      type: "libro",
      apa_formatted: "Kasper, D. (2022). Harrison. McGraw-Hill.",
      valid: true,
      review_status: "validado",
    };
    const validFig: Figure = {
      id: "fig-1",
      subjectId: 1,
      title: "Esquema renal",
      description: "Descripción",
      alt_text: "Nefrona anatómica",
      caption: "Figura 1. Nefrona",
      file_url: "/icons/icon-192.png",
      source: "Wikimedia Commons",
      author: "Autor X",
      license: "CC BY-SA 4.0",
      license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
      review_status: "validado",
      created_at: "2026-01-01T00:00:00.000Z",
    };

    const progress = computeSubjectContentProgress(1, {
      theoryChapters: [makeChapter(1, 50000)],
      questions,
      flashcards,
      glossaryTerms,
      figures: [validFig],
      references: [validRef],
    });

    expect(progress.canMarkComplete).toBe(true);
    expect(progress.completionPercentage).toBe(100);
    expect(getCompletenessBlockers(progress)).toHaveLength(0);
  });

  it("blocks completion when minimums are met but an unvalidated reference or unlicensed figure exists", () => {
    const questions = Array.from({ length: 3000 }, (_, i) => makeQuestion(2, i));
    const flashcards = Array.from({ length: 1760 }, (_, i) => makeFlashcard(2, i));
    const glossaryTerms = Array.from({ length: 150 }, (_, i) => makeGlossaryTerm(2, i));

    const invalidRef: Reference = {
      id: "ref-bad",
      subjectId: 2,
      authors: ["Autor"],
      year: 2024,
      title: "Sin validar",
      source: "Web",
      type: "web",
      apa_formatted: "Autor (2024).",
      valid: false,
      review_status: "borrador",
    };
    const invalidFig: Figure = {
      id: "fig-bad",
      subjectId: 2,
      title: "Figura incompleta",
      description: "Desc",
      alt_text: "",
      caption: "Cap",
      file_url: "/img.png",
      source: "",
      author: "",
      license: "",
      license_url: "not-a-url",
      review_status: "borrador",
      created_at: "2026-01-01T00:00:00.000Z",
    };

    const progress = computeSubjectContentProgress(2, {
      theoryChapters: [makeChapter(2, 50000)],
      questions,
      flashcards,
      glossaryTerms,
      figures: [invalidFig],
      references: [invalidRef],
    });

    expect(progress.canMarkComplete).toBe(false);
    expect(progress.completionPercentage).toBeLessThanOrEqual(99);
    expect(progress.hasApa7Blockers).toBe(true);
    expect(progress.hasFigureBlockers).toBe(true);

    const blockers = getCompletenessBlockers(progress);
    expect(blockers.some((b) => /APA 7/i.test(b))).toBe(true);
    expect(blockers.some((b) => /Figuras/i.test(b))).toBe(true);
  });

  it("caps completionPercentage at 99 when 49,999 words are present (!canMarkComplete)", () => {
    const questions = Array.from({ length: SUBJECT_CONTENT_MINIMUMS.questions }, (_, i) =>
      makeQuestion(3, i)
    );
    const flashcards = Array.from({ length: SUBJECT_CONTENT_MINIMUMS.flashcards }, (_, i) =>
      makeFlashcard(3, i)
    );
    const glossaryTerms = Array.from(
      { length: SUBJECT_CONTENT_MINIMUMS.glossaryTerms },
      (_, i) => makeGlossaryTerm(3, i)
    );

    const progress = computeSubjectContentProgress(3, {
      theoryChapters: [makeChapter(3, 49999)],
      questions,
      flashcards,
      glossaryTerms,
      figures: [],
      references: [],
    });

    expect(progress.canMarkComplete).toBe(false);
    expect(progress.completionPercentage).toBe(99);
    expect(progress.completionPercentage).toBeLessThan(100);
  });

  it("rejects javascript:/vbscript:/data:text/html URLs in FigureSchema and FlashcardSchema", () => {
    const baseFig = {
      id: "fig-xss",
      subjectId: 1,
      title: "Figura",
      description: "Desc",
      alt_text: "Alt",
      caption: "Cap",
      file_url: "/icons/icon-192.png",
      source: "Fuente",
      author: "Autor",
      license: "CC BY 4.0",
      license_url: "https://creativecommons.org/licenses/by/4.0/",
      review_status: "validado" as const,
      created_at: "2026-01-01T00:00:00.000Z",
    };

    expect(FigureSchema.safeParse(baseFig).success).toBe(true);
    expect(
      FigureSchema.safeParse({
        ...baseFig,
        file_url: "data:image/png;base64,iVBORw0KGgo=",
      }).success
    ).toBe(true);

    expect(
      FigureSchema.safeParse({
        ...baseFig,
        license_url: "javascript:alert(document.cookie)",
      }).success
    ).toBe(false);
    expect(
      FigureSchema.safeParse({
        ...baseFig,
        license_url: "vbscript:msgbox(1)",
      }).success
    ).toBe(false);
    expect(
      FigureSchema.safeParse({
        ...baseFig,
        file_url: "javascript:alert(1)",
      }).success
    ).toBe(false);
    expect(
      FigureSchema.safeParse({
        ...baseFig,
        file_url: "data:text/html,<script>alert(1)</script>",
      }).success
    ).toBe(false);

    expect(
      FlashcardSchema.safeParse({
        ...makeFlashcard(1, 1),
        imageUrl: "javascript:alert(1)",
      }).success
    ).toBe(false);
    expect(
      FlashcardSchema.safeParse({
        ...makeFlashcard(1, 2),
        imageUrl: "/icons/icon-192.png",
      }).success
    ).toBe(true);
  });

  it("validates localStorage hydration payload via PortalBackupStateSchema and rejects corrupt fields", () => {
    expect(
      PortalBackupStateSchema.safeParse({
        theoryChapters: "corrupt-non-array",
      }).success
    ).toBe(false);

    expect(
      PortalBackupStateSchema.safeParse({
        subjectGrades: { "1": 15 },
      }).success
    ).toBe(false);

    expect(
      PortalBackupStateSchema.safeParse({
        rawSubjectStatuses: { "1": "aprobada" },
        subjectGrades: { "1": 8.5 },
        completedContentSubjects: [1],
      }).success
    ).toBe(true);
  });

  it("neutralizes CSV formula injection in exportGlossaryCsv", () => {
    const evilTerms: GlossaryTerm[] = [
      {
        id: "g-1",
        subjectId: 1,
        term: "=CMD|'/C calc'!A0",
        definition: '+1+1',
        synonyms: ["@SUM(1+1)"],
        abbreviations: ["-2+3"],
        reviewStatus: "validado",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "g-2",
        subjectId: 1,
        term: '=HYPERLINK("http://evil.com","Click")',
        definition: "\t=1+1",
        synonyms: [],
        abbreviations: [],
        reviewStatus: "validado",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    const csv = exportGlossaryCsv(evilTerms);
    expect(csv).toContain("'=CMD|'/C calc'!A0");
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'@SUM(1+1)");
    expect(csv).toContain("'-2+3");
    expect(csv).toContain('"\'=HYPERLINK(""http://evil.com"",""Click"")"');
    expect(csv).toContain("'\t=1+1");
  });
});
