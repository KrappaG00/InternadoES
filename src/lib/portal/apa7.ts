import type {
  Citation,
  Reference,
  ReferenceType,
  ReviewStatus,
  TheoryChapter,
} from "@/types/portal";

export interface Apa7Issue {
  code:
    | "UNCITED_REFERENCE"
    | "MISSING_REFERENCE"
    | "INVALID_DOI"
    | "INCONSISTENT_YEAR"
    | "DUPLICATE_REFERENCE"
    | "MISSING_FIELDS";
  severity: "error" | "warning";
  message: string;
  referenceId?: string;
  citationId?: string;
}

export interface Apa7ValidationResult {
  valid: boolean;
  canPublish: boolean;
  errors: Apa7Issue[];
  warnings: Apa7Issue[];
  uncitedReferences: Reference[];
  missingReferenceCitations: Citation[];
  orphanInTextCitations: string[];
  duplicateReferenceIds: string[];
  summary: string;
}

export interface GeneratedApa7Draft {
  authors: string[];
  year: number | string;
  title: string;
  source: string;
  doi?: string;
  url?: string;
  type: ReferenceType;
  accessed_at: string;
  apa_formatted: string;
  valid: boolean;
  review_status: "pendiente_revision_humana";
}

export type BibliographyExportFormat = "ris" | "bibtex" | "plain";

const DOI_CORE_REGEX = /^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i;

export function normalizeDoi(rawDoi: string): string {
  return rawDoi
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "")
    .trim();
}

export function isValidDoiFormat(rawDoi: string): boolean {
  const trimmed = rawDoi.trim();
  if (!trimmed) return false;
  // Reject non-DOI strings even if someone passes random URLs without doi.org
  if (/^https?:\/\//i.test(trimmed) && !/^https?:\/\/(?:dx\.)?doi\.org\//i.test(trimmed)) {
    return false;
  }
  const normalized = normalizeDoi(trimmed);
  return DOI_CORE_REGEX.test(normalized);
}

function formatAuthorsApa7(authors: string[]): string {
  const cleaned = authors.map((a) => a.trim()).filter(Boolean);
  if (cleaned.length === 0) return "Autor institucional";
  if (cleaned.length === 1) return cleaned[0] ?? "Autor institucional";
  if (cleaned.length === 2) return `${cleaned[0]} & ${cleaned[1]}`;
  if (cleaned.length <= 20) {
    return `${cleaned.slice(0, -1).join(", ")}, & ${cleaned[cleaned.length - 1]}`;
  }
  return `${cleaned.slice(0, 19).join(", ")}, ... ${cleaned[cleaned.length - 1]}`;
}

export function formatApa7Reference(
  ref: Pick<
    Reference,
    "authors" | "year" | "title" | "source" | "doi" | "url" | "accessed_at" | "type"
  >
): string {
  const authorStr = formatAuthorsApa7(ref.authors);
  const yearStr =
    ref.year !== undefined && String(ref.year).trim() !== ""
      ? String(ref.year).trim()
      : "s.f.";
  const titleStr = ref.title.trim().replace(/\.$/, "");
  const sourceStr = ref.source.trim().replace(/\.$/, "");

  const locatorParts: string[] = [];
  if (ref.doi && ref.doi.trim()) {
    const cleanDoi = normalizeDoi(ref.doi);
    locatorParts.push(`https://doi.org/${cleanDoi}`);
  } else if (ref.url && ref.url.trim()) {
    if (ref.accessed_at && ref.accessed_at.trim()) {
      locatorParts.push(`Recuperado el ${ref.accessed_at.trim()} de ${ref.url.trim()}`);
    } else {
      locatorParts.push(ref.url.trim());
    }
  }

  const base = `${authorStr} (${yearStr}). ${titleStr}. ${sourceStr}.`;
  return locatorParts.length > 0 ? `${base} ${locatorParts.join(" ")}` : base;
}

function extractInTextYears(inTextForm: string): string[] {
  const matches = inTextForm.match(/\b(19\d{2}|20\d{2}|s\.f\.)\b/gi);
  return matches ? matches.map((m) => m.toLowerCase()) : [];
}

const SINGLE_IN_TEXT_ENTRY_REGEX =
  /^[A-ZÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ.\s&-]*,\s*(?:\d{4}|s\.f\.)(?:\s*,\s*p{1,2}\.?\s*\d+(?:\s*[-–]\s*\d+)?)?$/;

function extractParentheticalInTextFromMarkdown(markdown: string): string[] {
  const found: string[] = [];
  const parenRegex = /\(([^()]+)\)/g;
  let match: RegExpExecArray | null = parenRegex.exec(markdown);
  while (match !== null) {
    const inner = match[1] ?? "";
    const entries = inner.split(";");
    for (const rawEntry of entries) {
      const entry = rawEntry.trim();
      if (SINGLE_IN_TEXT_ENTRY_REGEX.test(entry)) {
        found.push(`(${entry})`);
      }
    }
    match = parenRegex.exec(markdown);
  }
  return found;
}

export function extractAuthorSurnames(author: string): string[] {
  const trimmed = author.trim().toLowerCase();
  if (!trimmed) return [];

  if (trimmed.includes(",")) {
    const surnamePart = (trimmed.split(",")[0] ?? "").trim();
    return surnamePart ? [surnamePart] : [];
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  if (words.length === 1) return [words[0] as string];

  const lastWord = words[words.length - 1] as string;
  return lastWord === trimmed ? [trimmed] : [lastWord, trimmed];
}

function normalizeForDup(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function validateApa7Chapter(
  chapter: Pick<TheoryChapter, "id" | "contentMarkdown" | "introduction" | "development">,
  references: Reference[],
  citations: Citation[]
): Apa7ValidationResult {
  const errors: Apa7Issue[] = [];
  const warnings: Apa7Issue[] = [];

  const chapterRefs = references.filter(
    (r) => !r.chapterId || r.chapterId === chapter.id
  );
  const chapterCitations = citations.filter((c) => c.chapterId === chapter.id);
  const refById = new Map(references.map((r) => [r.id, r]));

  // 1. Validate DOI format & required fields on references
  for (const ref of chapterRefs) {
    if (!ref.authors.length || !ref.title.trim() || !ref.source.trim()) {
      errors.push({
        code: "MISSING_FIELDS",
        severity: "error",
        message: `La referencia "${ref.title || ref.id}" carece de campos APA 7 obligatorios (autor, título o fuente).`,
        referenceId: ref.id,
      });
    }
    if (ref.doi && ref.doi.trim().length > 0 && !isValidDoiFormat(ref.doi)) {
      errors.push({
        code: "INVALID_DOI",
        severity: "error",
        message: `DOI inválido en "${ref.title}": "${ref.doi}". Debe seguir el formato 10.xxxx/...`,
        referenceId: ref.id,
      });
    }
  }

  // 2. Detect duplicate references (same normalized DOI or same normalized title+year+firstAuthor)
  const seenKeys = new Map<string, string>();
  const seenDois = new Map<string, string>();
  const duplicateReferenceIds: string[] = [];

  for (const ref of chapterRefs) {
    const firstAuthor = normalizeForDup(ref.authors[0] ?? "");
    const titleKey = normalizeForDup(ref.title);
    const yearKey = String(ref.year).trim().toLowerCase();
    const compositeKey = `${firstAuthor}::${yearKey}::${titleKey}`;

    if (seenKeys.has(compositeKey)) {
      duplicateReferenceIds.push(ref.id);
      errors.push({
        code: "DUPLICATE_REFERENCE",
        severity: "error",
        message: `Referencia duplicada detectada: "${ref.title}" (${ref.year}).`,
        referenceId: ref.id,
      });
    } else {
      seenKeys.set(compositeKey, ref.id);
    }

    if (ref.doi && isValidDoiFormat(ref.doi)) {
      const normDoi = normalizeDoi(ref.doi).toLowerCase();
      if (seenDois.has(normDoi)) {
        if (!duplicateReferenceIds.includes(ref.id)) {
          duplicateReferenceIds.push(ref.id);
          errors.push({
            code: "DUPLICATE_REFERENCE",
            severity: "error",
            message: `DOI duplicado en bibliografía: ${normDoi} ("${ref.title}").`,
            referenceId: ref.id,
          });
        }
      } else {
        seenDois.set(normDoi, ref.id);
      }
    }
  }

  // 3. Detect citations without matching references & inconsistent years
  const missingReferenceCitations: Citation[] = [];
  const citedRefIds = new Set<string>();

  for (const cit of chapterCitations) {
    const matchedRef = refById.get(cit.referenceId);
    if (!matchedRef) {
      missingReferenceCitations.push(cit);
      errors.push({
        code: "MISSING_REFERENCE",
        severity: "error",
        message: `Cita en texto "${cit.in_text_form}" sin referencia bibliográfica correspondiente (${cit.referenceId}).`,
        citationId: cit.id,
      });
      continue;
    }

    citedRefIds.add(matchedRef.id);

    const citYears = extractInTextYears(cit.in_text_form);
    const refYear = String(matchedRef.year).trim().toLowerCase();
    if (citYears.length > 0 && !citYears.includes(refYear)) {
      errors.push({
        code: "INCONSISTENT_YEAR",
        severity: "error",
        message: `Año inconsistente en cita "${cit.in_text_form}": la referencia "${matchedRef.title}" registra el año ${matchedRef.year}.`,
        citationId: cit.id,
        referenceId: matchedRef.id,
      });
    }
  }

  // Also inspect markdown text for parenthetical citations not backed by any reference
  const combinedText = `${chapter.introduction}\n${chapter.development}\n${chapter.contentMarkdown}`;
  const inlineCitations = extractParentheticalInTextFromMarkdown(combinedText);
  const orphanInTextCitations: string[] = [];

  for (const inline of inlineCitations) {
    const yearMatch = inline.match(/(\d{4}|s\.f\.)/i);
    const citYear = (yearMatch?.[1] ?? "").toLowerCase();
    const authorPart = (inline.replace(/^\(/, "").split(",")[0] ?? "")
      .replace(/\s+et\s+al\.?/i, "")
      .trim()
      .toLowerCase();

    const authorSegments = authorPart
      .split(/\s+(?:&|y)\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);
    const primaryAuthor = authorSegments[0] ?? authorPart;

    const matchedByCitation = chapterCitations.some(
      (c) => c.in_text_form.toLowerCase() === inline.toLowerCase()
    );
    const matchedByRef = chapterRefs.find((r) => {
      const rSurnames = extractAuthorSurnames(r.authors[0] ?? "");
      const rYear = String(r.year).trim().toLowerCase();
      return primaryAuthor !== "" && rSurnames.includes(primaryAuthor) && rYear === citYear;
    });

    if (matchedByRef) {
      citedRefIds.add(matchedByRef.id);
    } else if (!matchedByCitation) {
      orphanInTextCitations.push(inline);
      errors.push({
        code: "MISSING_REFERENCE",
        severity: "error",
        message: `Cita en texto ${inline} no coincide con ninguna referencia registrada en APA 7.`,
      });
    }
  }

  // 4. Detect uncited references
  const uncitedReferences: Reference[] = [];
  for (const ref of chapterRefs) {
    if (!citedRefIds.has(ref.id)) {
      uncitedReferences.push(ref);
      errors.push({
        code: "UNCITED_REFERENCE",
        severity: "error",
        message: `Referencia no citada en el capítulo: "${ref.title}" (${ref.year}). Toda referencia debe citarse en el texto.`,
        referenceId: ref.id,
      });
    }
  }

  if (chapterRefs.length === 0) {
    warnings.push({
      code: "MISSING_FIELDS",
      severity: "warning",
      message: "El capítulo aún no tiene referencias APA 7 registradas.",
    });
  }

  const canPublish = errors.length === 0;
  const summary = canPublish
    ? `Validación APA 7 aprobada (${chapterRefs.length} referencia(s), ${chapterCitations.length} cita(s)).`
    : `Publicación bloqueada: ${errors.length} error(es) APA 7 detectado(s).`;

  return {
    valid: canPublish,
    canPublish,
    errors,
    warnings,
    uncitedReferences,
    missingReferenceCitations,
    orphanInTextCitations,
    duplicateReferenceIds,
    summary,
  };
}

export function generateReferenceFromDoiOrUrl(input: string): GeneratedApa7Draft {
  const trimmed = input.trim();
  const today = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  if (isValidDoiFormat(trimmed)) {
    const cleanDoi = normalizeDoi(trimmed);
    const prefix = cleanDoi.split("/")[0] ?? "10.0000";
    const draft: GeneratedApa7Draft = {
      authors: ["Autor por verificar"],
      year: currentYear,
      title: `Documento científico identificado por DOI (${cleanDoi})`,
      source: `Editorial académica (prefijo ${prefix})`,
      doi: cleanDoi,
      url: `https://doi.org/${cleanDoi}`,
      type: "articulo",
      accessed_at: today,
      apa_formatted: "",
      valid: false,
      review_status: "pendiente_revision_humana",
    };
    draft.apa_formatted = formatApa7Reference(draft);
    return draft;
  }

  let parsedHost = "Sitio web institucional";
  let cleanUrl = trimmed;
  try {
    const urlObj = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    parsedHost = urlObj.hostname.replace(/^www\./, "");
    cleanUrl = urlObj.toString();
  } catch {
    // Keep raw trimmed string if URL constructor fails
  }

  const draft: GeneratedApa7Draft = {
    authors: [parsedHost],
    year: currentYear,
    title: `Recurso consultado en ${parsedHost}`,
    source: parsedHost,
    url: cleanUrl,
    type: "web",
    accessed_at: today,
    apa_formatted: "",
    valid: false,
    review_status: "pendiente_revision_humana",
  };
  draft.apa_formatted = formatApa7Reference(draft);
  return draft;
}

function toRisType(type: ReferenceType): string {
  switch (type) {
    case "libro":
      return "BOOK";
    case "capitulo_libro":
      return "CHAP";
    case "articulo":
      return "JOUR";
    case "tesis":
      return "THES";
    case "web":
      return "ELEC";
    default:
      return "GEN";
  }
}

function toBibtexType(type: ReferenceType): string {
  switch (type) {
    case "libro":
      return "book";
    case "capitulo_libro":
      return "incollection";
    case "articulo":
      return "article";
    case "tesis":
      return "phdthesis";
    default:
      return "misc";
  }
}

export function exportBibliography(
  references: Reference[],
  format: BibliographyExportFormat
): string {
  if (format === "plain") {
    return references
      .map((ref) => ref.apa_formatted?.trim() || formatApa7Reference(ref))
      .join("\n\n");
  }

  if (format === "ris") {
    return references
      .map((ref) => {
        const lines: string[] = [`TY  - ${toRisType(ref.type)}`];
        for (const author of ref.authors) {
          lines.push(`AU  - ${author}`);
        }
        lines.push(`PY  - ${ref.year}`);
        lines.push(`TI  - ${ref.title}`);
        lines.push(ref.type === "articulo" ? `JO  - ${ref.source}` : `PB  - ${ref.source}`);
        if (ref.doi) lines.push(`DO  - ${normalizeDoi(ref.doi)}`);
        if (ref.url) lines.push(`UR  - ${ref.url}`);
        lines.push("ER  - ");
        return lines.join("\n");
      })
      .join("\n\n");
  }

  // BibTeX
  return references
    .map((ref, idx) => {
      const firstAuthor = ((ref.authors[0] ?? "ref").split(",")[0] ?? "ref")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const key = `${firstAuthor || "ref"}${ref.year}_${idx + 1}`;
      const entryType = toBibtexType(ref.type);
      const sourceField =
        ref.type === "articulo" ? "journal" : ref.type === "libro" ? "publisher" : "howpublished";

      const fields: string[] = [
        `  author = {${ref.authors.join(" and ")}}`,
        `  year = {${ref.year}}`,
        `  title = {${ref.title}}`,
        `  ${sourceField} = {${ref.source}}`,
      ];
      if (ref.doi) fields.push(`  doi = {${normalizeDoi(ref.doi)}}`);
      if (ref.url) fields.push(`  url = {${ref.url}}`);

      return `@${entryType}{${key},\n${fields.join(",\n")}\n}`;
    })
    .join("\n\n");
}

export function normalizeDraftReviewStatus(
  status: ReviewStatus | "pendiente_revision_humana"
): ReviewStatus {
  return status === "pendiente_revision_humana" ? "en_revision" : status;
}
