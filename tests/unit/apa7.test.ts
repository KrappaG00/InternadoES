import { describe, expect, it } from "vitest";
import {
  exportBibliography,
  formatApa7Reference,
  generateReferenceFromDoiOrUrl,
  isValidDoiFormat,
  validateApa7Chapter,
} from "@/lib/portal/apa7";
import {
  numberFiguresInChapter,
  validateFigureMetadata,
} from "@/lib/portal/images";
import type { Citation, Figure, Reference, TheoryChapter } from "@/types/portal";

function makeRef(overrides: Partial<Reference> = {}): Reference {
  return {
    id: "ref-1",
    subjectId: 1,
    chapterId: "cap-1",
    authors: ["Harrison, T. R."],
    year: 2022,
    title: "Principios de Medicina Interna",
    source: "McGraw-Hill",
    doi: "10.1000/harrison21",
    type: "libro",
    apa_formatted:
      "Harrison, T. R. (2022). Principios de Medicina Interna. McGraw-Hill. https://doi.org/10.1000/harrison21",
    valid: true,
    review_status: "validado",
    ...overrides,
  };
}

function makeChapter(overrides: Partial<TheoryChapter> = {}): TheoryChapter {
  return {
    id: "cap-1",
    subjectId: 1,
    title: "Capítulo 1: Introducción",
    slug: "cap-1",
    order: 1,
    introduction: "El abordaje clínico se fundamenta en la evidencia (Harrison, 2022).",
    objectives: ["Identificar fundamentos"],
    development: "Desarrollo clínico detallado (Harrison, 2022).",
    keyConcepts: ["Semiología"],
    clinicalExamples: [],
    summary: "Resumen del capítulo.",
    selfAssessment: [],
    contentMarkdown: "El abordaje clínico se fundamenta en la evidencia (Harrison, 2022).",
    wordCount: 12,
    status: "borrador",
    version: "1.0.0",
    authorId: "docente-1",
    aiAssisted: false,
    ...overrides,
  };
}

function makeCitation(overrides: Partial<Citation> = {}): Citation {
  return {
    id: "cit-1",
    chapterId: "cap-1",
    referenceId: "ref-1",
    in_text_form: "(Harrison, 2022)",
    type: "parenthetical",
    validated: true,
    ...overrides,
  };
}

describe("APA 7 Formatter, Validator, Generator & Exporter", () => {
  it("formats APA 7 references with authors, year, title, source, DOI or URL", () => {
    const withDoi = formatApa7Reference(
      makeRef({
        authors: ["Alberts, B.", "Johnson, A."],
        year: 2022,
        title: "Biología molecular de la célula",
        source: "Panamericana",
        doi: "10.1234/cell.2022",
      })
    );
    expect(withDoi).toBe(
      "Alberts, B. & Johnson, A. (2022). Biología molecular de la célula. Panamericana. https://doi.org/10.1234/cell.2022"
    );

    const withUrl = formatApa7Reference({
      authors: ["MINSAL"],
      year: 2024,
      title: "Lineamientos técnicos",
      source: "Ministerio de Salud",
      url: "https://www.salud.gob.sv/guia",
      accessed_at: "2025-08-15",
      type: "norma",
    });
    expect(withUrl).toContain("MINSAL (2024). Lineamientos técnicos. Ministerio de Salud.");
    expect(withUrl).toContain("Recuperado el 2025-08-15 de https://www.salud.gob.sv/guia");
  });

  it("validates DOI format strictly", () => {
    expect(isValidDoiFormat("10.1056/NEJMoa2024816")).toBe(true);
    expect(isValidDoiFormat("https://doi.org/10.1000/xyz123")).toBe(true);
    expect(isValidDoiFormat("not-a-valid-doi")).toBe(false);
    expect(isValidDoiFormat("10.12/abc")).toBe(false);
  });

  it("passes validation when chapter citations and references match cleanly", () => {
    const res = validateApa7Chapter(makeChapter(), [makeRef()], [makeCitation()]);
    expect(res.valid).toBe(true);
    expect(res.canPublish).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("detects uncited references and blocks publishing", () => {
    const uncited = makeRef({ id: "ref-uncited", title: "Referencia olvidada" });
    const res = validateApa7Chapter(
      makeChapter(),
      [makeRef(), uncited],
      [makeCitation()]
    );
    expect(res.canPublish).toBe(false);
    expect(res.uncitedReferences.map((r) => r.id)).toContain("ref-uncited");
    expect(res.errors.some((e) => e.code === "UNCITED_REFERENCE")).toBe(true);
  });

  it("detects in-text citations without matching reference and blocks publishing", () => {
    const orphanCit = makeCitation({
      id: "cit-missing",
      referenceId: "ref-nonexistent",
      in_text_form: "(Sabiston, 2021)",
    });
    const res = validateApa7Chapter(
      makeChapter({
        contentMarkdown: "Texto con cita huérfana (Sabiston, 2021).",
      }),
      [makeRef()],
      [makeCitation(), orphanCit]
    );
    expect(res.canPublish).toBe(false);
    expect(res.missingReferenceCitations).toHaveLength(1);
    expect(res.errors.some((e) => e.code === "MISSING_REFERENCE")).toBe(true);
  });

  it("detects invalid DOI format and inconsistent years", () => {
    const badDoiRef = makeRef({ doi: "not-a-valid-doi" });
    const wrongYearCit = makeCitation({ in_text_form: "(Harrison, 2019)" });
    const res = validateApa7Chapter(makeChapter(), [badDoiRef], [wrongYearCit]);
    expect(res.canPublish).toBe(false);
    expect(res.errors.some((e) => e.code === "INVALID_DOI")).toBe(true);
    expect(res.errors.some((e) => e.code === "INCONSISTENT_YEAR")).toBe(true);
  });

  it("detects duplicate references and blocks publishing", () => {
    const refA = makeRef({ id: "ref-a" });
    const refB = makeRef({ id: "ref-b" });
    const res = validateApa7Chapter(
      makeChapter(),
      [refA, refB],
      [
        makeCitation({ id: "cit-a", referenceId: "ref-a" }),
        makeCitation({ id: "cit-b", referenceId: "ref-b" }),
      ]
    );
    expect(res.canPublish).toBe(false);
    expect(res.duplicateReferenceIds).toContain("ref-b");
    expect(res.errors.some((e) => e.code === "DUPLICATE_REFERENCE")).toBe(true);
  });

  it("generates APA 7 draft from DOI or URL with pendiente_revision_humana status", () => {
    const doiDraft = generateReferenceFromDoiOrUrl("10.1056/NEJMoa2024816");
    expect(doiDraft.review_status).toBe("pendiente_revision_humana");
    expect(doiDraft.doi).toBe("10.1056/NEJMoa2024816");
    expect(doiDraft.apa_formatted).toContain("https://doi.org/10.1056/NEJMoa2024816");

    const urlDraft = generateReferenceFromDoiOrUrl("https://www.who.int/publications");
    expect(urlDraft.review_status).toBe("pendiente_revision_humana");
    expect(urlDraft.type).toBe("web");
    expect(urlDraft.url).toBe("https://www.who.int/publications");
  });

  it("exports bibliography in RIS, BibTeX, and plain text formats", () => {
    const refs = [makeRef()];

    const ris = exportBibliography(refs, "ris");
    expect(ris).toContain("TY  - BOOK");
    expect(ris).toContain("AU  - Harrison, T. R.");
    expect(ris).toContain("PY  - 2022");
    expect(ris).toContain("DO  - 10.1000/harrison21");
    expect(ris).toContain("ER  - ");

    const bib = exportBibliography(refs, "bibtex");
    expect(bib).toContain("@book{");
    expect(bib).toContain("author = {Harrison, T. R.}");
    expect(bib).toContain("doi = {10.1000/harrison21}");

    const plain = exportBibliography(refs, "plain");
    expect(plain).toContain("Harrison, T. R. (2022). Principios de Medicina Interna.");
  });

  it("does not match short surnames as substrings inside longer surnames (Li vs Olivares)", () => {
    const liRef = makeRef({
      id: "ref-li",
      authors: ["Li, W."],
      year: 2024,
      title: "Guía breve",
    });
    const chapter = makeChapter({
      introduction: "Según la evidencia reciente (Olivares, 2024).",
      development: "Contenido clínico.",
      contentMarkdown: "Según la evidencia reciente (Olivares, 2024).",
    });

    const res = validateApa7Chapter(chapter, [liRef], []);
    expect(res.canPublish).toBe(false);
    expect(res.orphanInTextCitations).toContain("(Olivares, 2024)");
    expect(res.uncitedReferences.map((r) => r.id)).toContain("ref-li");
    expect(res.errors.some((e) => e.code === "MISSING_REFERENCE")).toBe(true);
    expect(res.errors.some((e) => e.code === "UNCITED_REFERENCE")).toBe(true);
  });

  it("matches 'First Last' author format against surname in parenthetical citations", () => {
    const garciaRef = makeRef({
      id: "ref-garcia",
      authors: ["María García"],
      year: 2024,
      title: "Semiología práctica",
    });
    const chapter = makeChapter({
      introduction: "Hallazgo documentado (García, 2024).",
      development: "Desarrollo clínico (García, 2024).",
      contentMarkdown: "Hallazgo documentado (García, 2024).",
    });

    const res = validateApa7Chapter(chapter, [garciaRef], []);
    expect(res.valid).toBe(true);
    expect(res.canPublish).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("validates every entry inside semicolon-separated multi-citation parentheses", () => {
    const refA = makeRef({
      id: "ref-a",
      authors: ["Alonso, A."],
      year: 2020,
      title: "Estudio A",
      doi: "10.1000/est-a",
    });
    const refB = makeRef({
      id: "ref-b",
      authors: ["Benítez, B."],
      year: 2021,
      title: "Estudio B",
      doi: "10.1000/est-b",
    });

    const validMulti = makeChapter({
      introduction: "Estudios previos (Alonso, 2020; Benítez, 2021).",
      development: "Continuación del análisis.",
      contentMarkdown: "Estudios previos (Alonso, 2020; Benítez, 2021).",
    });
    const validRes = validateApa7Chapter(validMulti, [refA, refB], []);
    expect(validRes.valid).toBe(true);
    expect(validRes.canPublish).toBe(true);

    const orphanMulti = makeChapter({
      introduction: "Referencias sin registro (Desconocido, 2020; Otro, 2021).",
      development: "Continuación.",
      contentMarkdown: "Contenido adicional sin citas.",
    });
    const orphanRes = validateApa7Chapter(orphanMulti, [refA], []);
    expect(orphanRes.canPublish).toBe(false);
    expect(orphanRes.orphanInTextCitations).toEqual([
      "(Desconocido, 2020)",
      "(Otro, 2021)",
    ]);
    expect(orphanRes.errors.filter((e) => e.code === "MISSING_REFERENCE")).toHaveLength(2);
  });
});

describe("Image Metadata Validator & Auto-Numbering", () => {
  const validFigure: Figure = {
    id: "fig-1",
    subjectId: 1,
    chapterId: "cap-1",
    title: "Diagrama nefrona",
    description: "Estructura funcional renal",
    alt_text: "Esquema anatómico de la nefrona con glomérulo y túbulos.",
    caption: "Estructura de la nefrona.",
    file_url: "data:image/svg+xml;utf8,<svg></svg>",
    source: "Elaboración propia Med8ES",
    author: "Equipo Med8ES",
    license: "CC BY-NC-SA 4.0",
    license_url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    review_status: "validado",
    created_at: "2025-08-15T00:00:00.000Z",
  };

  it("accepts complete figure metadata and rejects missing required fields", () => {
    expect(validateFigureMetadata(validFigure).valid).toBe(true);

    const invalid = validateFigureMetadata({
      ...validFigure,
      alt_text: "   ",
      license: "",
      license_url: "invalid-url",
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.alt_text).toBeDefined();
    expect(invalid.fieldErrors.license).toBeDefined();
    expect(invalid.fieldErrors.license_url).toBeDefined();
  });

  it("auto-numbers figures sequentially in chapter without duplicating prefix", () => {
    const numbered = numberFiguresInChapter([
      { ...validFigure, id: "f1", caption: "Figura 1. Esquema A" },
      { ...validFigure, id: "f2", caption: "Esquema B" },
    ]);
    expect(numbered).toHaveLength(2);
    expect(numbered[0]?.figureLabel).toBe("Figura 1");
    expect(numbered[0]?.formattedCaption).toBe("Figura 1. Esquema A");
    expect(numbered[1]?.figureLabel).toBe("Figura 2");
    expect(numbered[1]?.formattedCaption).toBe("Figura 2. Esquema B");
  });
});
