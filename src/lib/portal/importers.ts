import { formatApa7Reference, generateReferenceFromDoiOrUrl } from "@/lib/portal/apa7";
import { validatePrerequisiteDag } from "@/lib/portal/prerequisites";
import {
  detectDuplicateFlashcards,
  normalizeCardText,
  parseFlashcardsCsv,
} from "@/lib/portal/srs";
import {
  OPTION_LETTERS,
  SubjectSchema,
  type CognitiveLevel,
  type DifficultyLevel,
  type Flashcard,
  type OptionLetter,
  type PortalQuestion,
  type Reference,
  type Subject,
  type TheoryChapter,
  type TheorySection,
} from "@/types/portal";

export interface ImportRowError {
  row: number;
  message: string;
}

export interface QuestionsImportResult {
  questions: PortalQuestion[];
  errors: ImportRowError[];
  duplicatesSkipped: number;
}

export interface CurriculumImportResult {
  valid: boolean;
  subjects: Subject[];
  errors: string[];
}

export interface TheoryImportResult {
  chapter: TheoryChapter;
  references: Reference[];
  warnings: string[];
}

export interface FlashcardsImportResult {
  flashcards: Flashcard[];
  errors: ImportRowError[];
  duplicatesSkipped: number;
}

function clampSubjectId(subjectId: number): number {
  if (!Number.isFinite(subjectId)) return 1;
  return Math.min(55, Math.max(1, Math.round(subjectId)));
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function normalizeStemKey(stem: string, options: Record<OptionLetter, string>): string {
  const parts = [
    normalizeCardText(stem),
    ...OPTION_LETTERS.map((letter) => normalizeCardText(options[letter])),
  ];
  return parts.join("||");
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function parseDifficulty(raw: unknown): DifficultyLevel {
  const norm = normalizeHeader(String(raw ?? ""));
  if (norm === "intermedia" || norm === "media" || norm === "intermediate") {
    return "intermedia";
  }
  if (norm === "avanzada" || norm === "dificil" || norm === "advanced" || norm === "hard") {
    return "avanzada";
  }
  return "basica";
}

function parseCognitiveLevel(raw: unknown): CognitiveLevel {
  const norm = normalizeHeader(String(raw ?? ""));
  if (norm === "comprender" || norm === "comprension") return "comprender";
  if (norm === "aplicar" || norm === "aplicacion") return "aplicar";
  if (norm === "analizar" || norm === "analisis") return "analizar";
  return "recordar";
}

function parseCorrectOption(raw: unknown): OptionLetter | null {
  const upper = String(raw ?? "").trim().toUpperCase();
  if ((OPTION_LETTERS as readonly string[]).includes(upper)) {
    return upper as OptionLetter;
  }
  return null;
}

function validateAndBuildQuestion(
  raw: {
    stem: unknown;
    options: Partial<Record<OptionLetter, unknown>>;
    correctOption: unknown;
    explanation: unknown;
    difficulty?: unknown;
    cognitiveLevel?: unknown;
    source?: unknown;
    topicId?: unknown;
  },
  subjectId: number,
  rowNumber: number,
  seenKeys: Set<string>,
  index: number
): { question?: PortalQuestion; error?: string; isDuplicate?: boolean } {
  const stem = String(raw.stem ?? "").trim();
  if (!stem) {
    return { error: `Fila ${rowNumber}: el enunciado (stem) está vacío.` };
  }

  const options = {} as Record<OptionLetter, string>;
  const distinctNorms = new Set<string>();

  for (const letter of OPTION_LETTERS) {
    const val = String(raw.options[letter] ?? "").trim();
    if (!val) {
      return {
        error: `Fila ${rowNumber}: la opción ${letter} es obligatoria y no puede estar vacía.`,
      };
    }
    const normOpt = normalizeCardText(val);
    if (distinctNorms.has(normOpt)) {
      return {
        error: `Fila ${rowNumber}: las 6 opciones (A-F) deben ser distintas entre sí (opción ${letter} repetida).`,
      };
    }
    distinctNorms.add(normOpt);
    options[letter] = val;
  }

  const correctOption = parseCorrectOption(raw.correctOption);
  if (!correctOption) {
    return {
      error: `Fila ${rowNumber}: 'correctOption' debe ser una letra válida entre A y F.`,
    };
  }

  const explanation = String(raw.explanation ?? "").trim();
  if (!explanation) {
    return {
      error: `Fila ${rowNumber}: la explicación (explanation) es obligatoria.`,
    };
  }

  const dupKey = normalizeStemKey(stem, options);
  if (seenKeys.has(dupKey)) {
    return {
      error: `Fila ${rowNumber}: pregunta duplicada detectada ("${stem.slice(0, 50)}").`,
      isDuplicate: true,
    };
  }
  seenKeys.add(dupKey);

  const nowIso = new Date().toISOString();
  const safeSubjectId = clampSubjectId(subjectId);

  return {
    question: {
      id: `q-imp-${safeSubjectId}-${Date.now()}-${index}`,
      subjectId: safeSubjectId,
      topicId:
        typeof raw.topicId === "string" && raw.topicId.trim().length > 0
          ? raw.topicId.trim()
          : undefined,
      stem,
      options,
      correctOption,
      explanation,
      difficulty: parseDifficulty(raw.difficulty),
      cognitiveLevel: parseCognitiveLevel(raw.cognitiveLevel),
      source:
        typeof raw.source === "string" && raw.source.trim().length > 0
          ? raw.source.trim()
          : "Importación validada",
      reviewStatus: "borrador",
      author: "Importador Portal UES",
      createdAt: nowIso,
    },
  };
}

export function importQuestionsCsv(
  text: string,
  subjectId: number
): QuestionsImportResult {
  const rows = parseCsvRows(text);
  if (rows.length === 0) {
    return {
      questions: [],
      errors: [{ row: 1, message: "El archivo CSV de preguntas está vacío." }],
      duplicatesSkipped: 0,
    };
  }

  const headers = (rows[0] ?? []).map(normalizeHeader);
  const idxStem = headers.findIndex((h) =>
    ["stem", "enunciado", "pregunta", "question"].includes(h)
  );
  const idxA = headers.findIndex((h) => ["optiona", "a", "opciona"].includes(h));
  const idxB = headers.findIndex((h) => ["optionb", "b", "opcionb"].includes(h));
  const idxC = headers.findIndex((h) => ["optionc", "c", "opcionc"].includes(h));
  const idxD = headers.findIndex((h) => ["optiond", "d", "opciond"].includes(h));
  const idxE = headers.findIndex((h) => ["optione", "e", "opcione"].includes(h));
  const idxF = headers.findIndex((h) => ["optionf", "f", "opcionf"].includes(h));
  const idxCorrect = headers.findIndex((h) =>
    ["correctoption", "correcta", "respuesta", "correct"].includes(h)
  );
  const idxExp = headers.findIndex((h) =>
    ["explanation", "explicacion", "justificacion", "rationale"].includes(h)
  );
  const idxDiff = headers.findIndex((h) => ["difficulty", "dificultad"].includes(h));
  const idxCog = headers.findIndex((h) =>
    ["cognitivelevel", "nivelcognitivo", "nivel"].includes(h)
  );
  const idxSource = headers.findIndex((h) => ["source", "fuente"].includes(h));

  if (
    idxStem === -1 ||
    idxA === -1 ||
    idxB === -1 ||
    idxC === -1 ||
    idxD === -1 ||
    idxE === -1 ||
    idxF === -1 ||
    idxCorrect === -1 ||
    idxExp === -1
  ) {
    return {
      questions: [],
      errors: [
        {
          row: 1,
          message:
            "Faltan columnas obligatorias: stem/enunciado, optionA..optionF (o A..F), correctOption/correcta y explanation/explicacion.",
        },
      ],
      duplicatesSkipped: 0,
    };
  }

  const questions: PortalQuestion[] = [];
  const errors: ImportRowError[] = [];
  const seenKeys = new Set<string>();
  let duplicatesSkipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const rowNumber = i + 1;
    const built = validateAndBuildQuestion(
      {
        stem: row[idxStem],
        options: {
          A: row[idxA],
          B: row[idxB],
          C: row[idxC],
          D: row[idxD],
          E: row[idxE],
          F: row[idxF],
        },
        correctOption: row[idxCorrect],
        explanation: row[idxExp],
        difficulty: idxDiff >= 0 ? row[idxDiff] : undefined,
        cognitiveLevel: idxCog >= 0 ? row[idxCog] : undefined,
        source: idxSource >= 0 ? row[idxSource] : undefined,
      },
      subjectId,
      rowNumber,
      seenKeys,
      i
    );

    if (built.error) {
      errors.push({ row: rowNumber, message: built.error });
      if (built.isDuplicate) duplicatesSkipped += 1;
    } else if (built.question) {
      questions.push(built.question);
    }
  }

  return { questions, errors, duplicatesSkipped };
}

export function importQuestionsJson(
  text: string,
  subjectId: number
): QuestionsImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      questions: [],
      errors: [{ row: 1, message: "JSON inválido: no se pudo parsear el texto." }],
      duplicatesSkipped: 0,
    };
  }

  const items: unknown[] | null = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        "questions" in parsed &&
        Array.isArray((parsed as { questions: unknown }).questions)
      ? (parsed as { questions: unknown[] }).questions
      : null;

  if (!items || items.length === 0) {
    return {
      questions: [],
      errors: [
        {
          row: 1,
          message: "El JSON debe ser un arreglo de preguntas o un objeto con 'questions: []'.",
        },
      ],
      duplicatesSkipped: 0,
    };
  }

  const questions: PortalQuestion[] = [];
  const errors: ImportRowError[] = [];
  const seenKeys = new Set<string>();
  let duplicatesSkipped = 0;

  items.forEach((item, idx) => {
    const rowNumber = idx + 1;
    if (!item || typeof item !== "object") {
      errors.push({ row: rowNumber, message: `Elemento ${rowNumber} no es un objeto válido.` });
      return;
    }

    const obj = item as Record<string, unknown>;
    const optsObj =
      obj.options && typeof obj.options === "object"
        ? (obj.options as Record<string, unknown>)
        : {};

    const itemSubjectId =
      typeof obj.subjectId === "number" && Number.isFinite(obj.subjectId)
        ? obj.subjectId
        : subjectId;

    const built = validateAndBuildQuestion(
      {
        stem: obj.stem ?? obj.enunciado ?? obj.pregunta,
        options: {
          A: optsObj.A ?? optsObj.a ?? obj.optionA ?? obj.A,
          B: optsObj.B ?? optsObj.b ?? obj.optionB ?? obj.B,
          C: optsObj.C ?? optsObj.c ?? obj.optionC ?? obj.C,
          D: optsObj.D ?? optsObj.d ?? obj.optionD ?? obj.D,
          E: optsObj.E ?? optsObj.e ?? obj.optionE ?? obj.E,
          F: optsObj.F ?? optsObj.f ?? obj.optionF ?? obj.F,
        },
        correctOption: obj.correctOption ?? obj.correcta ?? obj.answer,
        explanation: obj.explanation ?? obj.explicacion,
        difficulty: obj.difficulty ?? obj.dificultad,
        cognitiveLevel: obj.cognitiveLevel ?? obj.nivelCognitivo,
        source: obj.source ?? obj.fuente,
        topicId: obj.topicId,
      },
      itemSubjectId,
      rowNumber,
      seenKeys,
      idx
    );

    if (built.error) {
      errors.push({ row: rowNumber, message: built.error });
      if (built.isDuplicate) duplicatesSkipped += 1;
    } else if (built.question) {
      questions.push(built.question);
    }
  });

  return { questions, errors, duplicatesSkipped };
}

export function importCurriculumJsonOrCsv(text: string): CurriculumImportResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      valid: false,
      subjects: [],
      errors: ["El contenido de la malla curricular está vacío."],
    };
  }

  let rawSubjects: unknown[] = [];
  const errors: string[] = [];

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        rawSubjects = parsed;
      } else if (
        parsed &&
        typeof parsed === "object" &&
        "subjects" in parsed &&
        Array.isArray((parsed as { subjects: unknown }).subjects)
      ) {
        rawSubjects = (parsed as { subjects: unknown[] }).subjects;
      } else {
        return {
          valid: false,
          subjects: [],
          errors: ["El JSON de malla debe ser un arreglo o contener 'subjects: []'."],
        };
      }
    } catch {
      return {
        valid: false,
        subjects: [],
        errors: ["JSON de malla curricular inválido."],
      };
    }
  } else {
    const rows = parseCsvRows(trimmed);
    if (rows.length < 2) {
      return {
        valid: false,
        subjects: [],
        errors: ["El CSV de malla debe incluir encabezados y al menos una asignatura."],
      };
    }
    const headers = (rows[0] ?? []).map(normalizeHeader);
    const idxCorr = headers.findIndex((h) =>
      ["correlative", "correlativo", "id", "numero"].includes(h)
    );
    const idxCode = headers.findIndex((h) => ["code", "codigo"].includes(h));
    const idxName = headers.findIndex((h) => ["name", "nombre", "asignatura"].includes(h));
    const idxUv = headers.findIndex((h) => ["uv", "unidadesvalorativas"].includes(h));
    const idxCycle = headers.findIndex((h) => ["cycle", "ciclo"].includes(h));
    const idxYear = headers.findIndex((h) => ["year", "anio", "ano"].includes(h));
    const idxPrereqs = headers.findIndex((h) =>
      ["prerequisites", "prerrequisitos", "prereqs"].includes(h)
    );

    if (idxCorr === -1 || idxCode === -1 || idxName === -1 || idxUv === -1 || idxCycle === -1) {
      return {
        valid: false,
        subjects: [],
        errors: [
          "Faltan columnas obligatorias en CSV de malla: correlative, code, name, uv, cycle.",
        ],
      };
    }

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row) continue;
      const cycleNum = Number(row[idxCycle]);
      const prereqRaw = idxPrereqs >= 0 ? row[idxPrereqs] ?? "" : "";
      const prerequisites = prereqRaw
        .split(/[;|,\s]+/)
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 55);

      rawSubjects.push({
        correlative: Number(row[idxCorr]),
        code: (row[idxCode] ?? "").trim(),
        name: (row[idxName] ?? "").trim(),
        uv: Number(row[idxUv]),
        cycle: cycleNum,
        year:
          idxYear >= 0 && Number.isFinite(Number(row[idxYear]))
            ? Number(row[idxYear])
            : Math.ceil(cycleNum / 2),
        prerequisites,
      });
    }
  }

  const subjects: Subject[] = [];
  rawSubjects.forEach((raw, idx) => {
    const parsed = SubjectSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(
        `Asignatura #${idx + 1}: esquema inválido (${parsed.error.issues[0]?.message ?? "error"}).`
      );
    } else {
      subjects.push(parsed.data);
    }
  });

  if (subjects.length !== 55) {
    errors.push(
      `La malla oficial D00101 exige exactamente 55 asignaturas (se recibieron ${subjects.length}).`
    );
  }

  const totalUv = subjects.reduce((sum, s) => sum + s.uv, 0);
  if (totalUv !== 306) {
    errors.push(
      `El total de Unidades Valorativas (UV) debe ser exactamente 306 (se calcularon ${totalUv} UV).`
    );
  }

  const dagResult = validatePrerequisiteDag(subjects);
  if (!dagResult.valid) {
    errors.push(...dagResult.errors);
  }

  return {
    valid: errors.length === 0,
    subjects,
    errors,
  };
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function extractReferencesFromLines(
  lines: string[],
  subjectId: number,
  chapterId: string
): Reference[] {
  const refs: Reference[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = (lines[i] ?? "").replace(/^[-*•\d.)\s]+/, "").trim();
    if (!raw || raw.length < 10) continue;

    const doiMatch = raw.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i);
    const urlMatch = raw.match(/https?:\/\/\S+/i);

    if (doiMatch || urlMatch) {
      const draft = generateReferenceFromDoiOrUrl(doiMatch?.[0] ?? urlMatch?.[0] ?? "");
      refs.push({
        id: `ref-imp-${subjectId}-${Date.now()}-${i}`,
        subjectId,
        chapterId,
        authors: draft.authors,
        year: draft.year,
        title: raw.slice(0, 140),
        source: draft.source,
        doi: draft.doi,
        url: draft.url,
        type: draft.type,
        accessed_at: draft.accessed_at,
        apa_formatted: raw,
        valid: false,
        review_status: "en_revision",
      });
      continue;
    }

    const yearMatch = raw.match(/\((\d{4}|s\.f\.)\)/i);
    const yearVal = yearMatch?.[1] ?? new Date().getFullYear();
    const authorPart = yearMatch
      ? raw.slice(0, yearMatch.index).trim().replace(/[.,]$/, "")
      : "Autor por validar";
    const restPart = yearMatch
      ? raw.slice((yearMatch.index ?? 0) + yearMatch[0].length).trim().replace(/^\./, "").trim()
      : raw;

    const refObj: Reference = {
      id: `ref-imp-${subjectId}-${Date.now()}-${i}`,
      subjectId,
      chapterId,
      authors: [authorPart || "Autor por validar"],
      year: /^\d{4}$/.test(String(yearVal)) ? Number(yearVal) : String(yearVal),
      title: restPart.slice(0, 140) || raw.slice(0, 140),
      source: "Fuente importada (revisar APA 7)",
      type: "articulo",
      apa_formatted: "",
      valid: false,
      review_status: "en_revision",
    };
    refObj.apa_formatted = raw.includes("(") ? raw : formatApa7Reference(refObj);
    refs.push(refObj);
  }
  return refs;
}

function stripDangerousHtml(input: string): string {
  return input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, "")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg\s*>/gi, "")
    .replace(/<\/?(?:script|iframe|svg|object|embed|style)\b[^>]*>/gi, "")
    .replace(/<[^<>]+\bon[a-z]+\s*=[^<>]*>/gi, "")
    .replace(/\[([^\]]*)\]\(\s*javascript:(?:[^()]|\([^()]*\))*\)/gi, "[$1](#)")
    .replace(/\bjavascript\s*:/gi, "");
}

export function importTheoryMarkdown(
  markdown: string,
  subjectId: number
): TheoryImportResult {
  const safeSubjectId = clampSubjectId(subjectId);
  const warnings: string[] = [];
  const normalized = stripDangerousHtml(
    markdown.replace(/\r\n/g, "\n").replace(/\r/g, "\n")
  ).trim();

  if (!normalized) {
    warnings.push("El documento Markdown está vacío.");
  }

  const lines = normalized.split("\n");
  let title = `Capítulo importado (Asignatura #${safeSubjectId})`;
  const sections: TheorySection[] = [];
  const refLines: string[] = [];
  const bodyLines: string[] = [];

  const chapterId = `chap-imp-${safeSubjectId}-${Date.now()}`;
  let currentHeading: { title: string; level: number; lines: string[] } | null = null;
  let inReferencesSection = false;
  let foundTopTitle = false;

  const flushSection = () => {
    if (!currentHeading) return;
    const content = currentHeading.lines.join("\n").trim() || currentHeading.title;
    sections.push({
      id: `${chapterId}-sec-${sections.length + 1}`,
      chapterId,
      title: currentHeading.title,
      order: sections.length + 1,
      level: Math.min(4, Math.max(1, currentHeading.level)),
      contentMarkdown: content,
      wordCount: countWords(content),
    });
    currentHeading = null;
  };

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = (headingMatch[1] ?? "#").length;
      const headingText = (headingMatch[2] ?? "").trim();

      if (level === 1 && !foundTopTitle) {
        title = headingText;
        foundTopTitle = true;
        continue;
      }

      flushSection();
      if (/^(referencias|bibliograf[ií]a)/i.test(headingText)) {
        inReferencesSection = true;
        continue;
      }
      inReferencesSection = false;
      currentHeading = { title: headingText, level, lines: [] };
      continue;
    }

    if (inReferencesSection) {
      if (line.trim()) refLines.push(line.trim());
    } else if (currentHeading) {
      currentHeading.lines.push(line);
      bodyLines.push(line);
    } else {
      bodyLines.push(line);
    }
  }
  flushSection();

  const development =
    bodyLines.join("\n").trim() ||
    sections.map((s) => `## ${s.title}\n${s.contentMarkdown}`).join("\n\n") ||
    normalized ||
    "Contenido pendiente de desarrollo.";

  const introduction =
    sections[0]?.contentMarkdown.split("\n")[0] ||
    development.split("\n").find((l) => l.trim().length > 0) ||
    `Introducción a ${title}.`;

  const references = extractReferencesFromLines(refLines, safeSubjectId, chapterId);
  if (references.length === 0) {
    warnings.push("No se detectó sección de Referencias/Bibliografía; recuerda añadir citas APA 7.");
  }

  const wordCount = countWords(normalized);
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || `capitulo-${safeSubjectId}`;

  const chapter: TheoryChapter = {
    id: chapterId,
    subjectId: safeSubjectId,
    title,
    slug,
    order: 1,
    introduction,
    objectives: [`Comprender los fundamentos de ${title}.`],
    development,
    keyConcepts: sections.length > 0 ? sections.map((s) => s.title) : [title],
    clinicalExamples: [],
    summary: `Resumen importado de ${title} (${wordCount} palabras).`,
    selfAssessment: [],
    contentMarkdown: normalized || development,
    wordCount,
    status: "borrador",
    version: "1.0.0-import",
    authorId: "importador-md",
    aiAssisted: false,
    sections: sections.length > 0 ? sections : undefined,
  };

  return { chapter, references, warnings };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function importTheoryHtml(
  html: string,
  subjectId: number
): TheoryImportResult {
  const withoutScripts = stripDangerousHtml(html);

  const markdownLike = withoutScripts
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n")
    .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, "\n#### $1\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<(?:p|div|br|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = stripDangerousHtml(decodeHtmlEntities(markdownLike))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return importTheoryMarkdown(decoded, subjectId);
}

async function decompressDeflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== "undefined") {
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    const stream = new Blob([copy.buffer])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error("DecompressionStream('deflate-raw') no disponible en este entorno.");
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractMarkdownFromWordXml(xmlText: string): string {
  const paragraphs = xmlText.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? [];
  const lines: string[] = [];

  for (const p of paragraphs) {
    const styleMatch = p.match(/<w:pStyle\s+w:val="([^"]+)"/i);
    const style = styleMatch?.[1] ?? "";
    const textRuns = [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) =>
      decodeXmlEntities(m[1] ?? "")
    );
    const text = textRuns.join("").replace(/\s+/g, " ").trim();
    if (!text) continue;

    if (/^(Heading1|Ttulo1|Title)/i.test(style)) {
      lines.push(`# ${text}`);
    } else if (/^(Heading2|Ttulo2|Subtitle)/i.test(style)) {
      lines.push(`## ${text}`);
    } else if (/^(Heading3|Ttulo3)/i.test(style)) {
      lines.push(`### ${text}`);
    } else {
      lines.push(text);
    }
  }

  return lines.join("\n\n");
}

interface ZipEntrySlice {
  compressionMethod: number;
  payload: Uint8Array;
}

function findZipEntryViaCentralDirectory(
  bytes: Uint8Array,
  view: DataView,
  decoder: TextDecoder,
  targetFileName: string
): ZipEntrySlice | null {
  if (bytes.length < 22) return null;

  const minOffset = Math.max(0, bytes.length - 22 - 65535);
  let eocdOffset = -1;
  for (let pos = bytes.length - 22; pos >= minOffset; pos--) {
    if (view.getUint32(pos, true) === 0x06054b50) {
      const commentLen = view.getUint16(pos + 20, true);
      if (pos + 22 + commentLen === bytes.length) {
        eocdOffset = pos;
        break;
      }
    }
  }

  if (eocdOffset === -1) return null;

  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  if (centralDirOffset + centralDirSize > bytes.length) return null;

  let cdOffset = centralDirOffset;
  const cdEnd = centralDirOffset + centralDirSize;

  while (cdOffset + 46 <= cdEnd) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) {
      break;
    }

    const compressionMethod = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const fileNameLength = view.getUint16(cdOffset + 28, true);
    const extraLength = view.getUint16(cdOffset + 30, true);
    const commentLength = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const nameStart = cdOffset + 46;
    const nameEnd = nameStart + fileNameLength;
    if (nameEnd > cdEnd) break;

    const fileName = decoder.decode(bytes.subarray(nameStart, nameEnd));
    if (fileName === targetFileName) {
      if (
        localHeaderOffset + 30 > bytes.length ||
        view.getUint32(localHeaderOffset, true) !== 0x04034b50
      ) {
        return null;
      }
      const localNameLength = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLength = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) return null;

      return {
        compressionMethod,
        payload: bytes.subarray(dataStart, dataEnd),
      };
    }

    cdOffset = nameEnd + extraLength + commentLength;
  }

  return null;
}

export async function importTheoryDocx(
  arrayBuffer: ArrayBuffer,
  subjectId: number
): Promise<TheoryImportResult> {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  const decoder = new TextDecoder("utf-8");

  let documentXmlText = "";

  const decodeEntry = async (entry: ZipEntrySlice): Promise<string> => {
    if (entry.compressionMethod === 0) {
      return decoder.decode(entry.payload);
    }
    if (entry.compressionMethod === 8) {
      const inflated = await decompressDeflateRaw(entry.payload);
      return decoder.decode(inflated);
    }
    throw new Error(
      `Método de compresión DOCX no soportado (${entry.compressionMethod}).`
    );
  };

  // Prefer Central Directory (0x02014b50 via EOCD 0x06054b50) to support Data Descriptors (flags & 0x08 / compressedSize === 0)
  const cdEntry = findZipEntryViaCentralDirectory(
    bytes,
    view,
    decoder,
    "word/document.xml"
  );
  if (cdEntry) {
    documentXmlText = await decodeEntry(cdEntry);
  } else {
    // Fallback: walk ZIP Local File Headers (signature 0x04034b50) for minimal buffers without EOCD
    let offset = 0;
    while (offset + 30 <= bytes.length) {
      const sig = view.getUint32(offset, true);
      if (sig !== 0x04034b50) {
        break;
      }

      const flags = view.getUint16(offset + 6, true);
      const compressionMethod = view.getUint16(offset + 8, true);
      const compressedSize = view.getUint32(offset + 18, true);
      const fileNameLength = view.getUint16(offset + 26, true);
      const extraLength = view.getUint16(offset + 28, true);

      const nameStart = offset + 30;
      const nameEnd = nameStart + fileNameLength;
      const dataStart = nameEnd + extraLength;

      if ((flags & 0x08) !== 0 && compressedSize === 0) {
        break;
      }

      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) {
        break;
      }

      const fileName = decoder.decode(bytes.subarray(nameStart, nameEnd));
      if (fileName === "word/document.xml") {
        documentXmlText = await decodeEntry({
          compressionMethod,
          payload: bytes.subarray(dataStart, dataEnd),
        });
        break;
      }

      offset = dataEnd;
    }
  }

  if (!documentXmlText) {
    throw new Error(
      "Archivo DOCX inválido: no se encontró 'word/document.xml' en el contenedor ZIP."
    );
  }

  const markdown = extractMarkdownFromWordXml(documentXmlText);
  const result = importTheoryMarkdown(markdown, subjectId);
  return {
    ...result,
    chapter: {
      ...result.chapter,
      authorId: "importador-docx",
    },
  };
}

function extractPdfTextOperators(decoded: string): string {
  const extracted: string[] = [];

  for (const match of decoded.matchAll(/\(([^()]{2,240})\)\s*Tj/g)) {
    if (match[1]) extracted.push(match[1]);
  }

  for (const arrayMatch of decoded.matchAll(/\[([^\]]+)\]\s*TJ/g)) {
    const inner = arrayMatch[1] ?? "";
    const parts = [...inner.matchAll(/\(([^()]{1,240})\)/g)].map((m) => m[1] ?? "");
    const joined = parts.join("").trim();
    if (joined.length >= 2) {
      extracted.push(joined);
    }
  }

  return extracted.join("\n");
}

export function importTheoryPdfText(
  textOrBuffer: string | ArrayBuffer,
  subjectId: number
): TheoryImportResult {
  const decoded =
    typeof textOrBuffer === "string"
      ? textOrBuffer
      : new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(textOrBuffer));

  let rawText = decoded;
  if (decoded.trimStart().startsWith("%PDF-")) {
    const extracted = extractPdfTextOperators(decoded);
    if (!extracted.trim()) {
      throw new Error(
        "No se pudo extraer texto legible del PDF (archivo binario, escaneado o con flujos comprimidos). Exporta o pega el texto plano del documento."
      );
    }
    rawText = extracted;
  }

  const lines = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim());

  const mdLines: string[] = [];
  let assignedTitle = false;

  for (const line of lines) {
    if (!line) {
      mdLines.push("");
      continue;
    }
    if (!assignedTitle && line.length <= 120) {
      mdLines.push(`# ${line.replace(/^#+\s*/, "")}`);
      assignedTitle = true;
      continue;
    }
    if (/^(referencias|bibliograf[ií]a)\b/i.test(line)) {
      mdLines.push("## Referencias");
      continue;
    }
    if (/^\d+\.\d+\s+\S+/.test(line) && line.length <= 120) {
      mdLines.push(`### ${line}`);
      continue;
    }
    if (/^(\d+\.|cap[ií]tulo\s+\d+)/i.test(line) && line.length <= 120) {
      mdLines.push(`## ${line}`);
      continue;
    }
    mdLines.push(line);
  }

  const result = importTheoryMarkdown(mdLines.join("\n"), subjectId);
  return {
    ...result,
    chapter: {
      ...result.chapter,
      authorId: "importador-pdf",
    },
  };
}

export function importFlashcardsJsonOrCsv(
  text: string,
  subjectId: number,
  existing: readonly Flashcard[] = []
): FlashcardsImportResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      flashcards: [],
      errors: [{ row: 1, message: "El contenido de flashcards está vacío." }],
      duplicatesSkipped: 0,
    };
  }

  const safeSubjectId = clampSubjectId(subjectId);
  let candidates: Flashcard[] = [];
  const errors: ImportRowError[] = [];

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === "object" &&
            "flashcards" in parsed &&
            Array.isArray((parsed as { flashcards: unknown }).flashcards)
          ? (parsed as { flashcards: unknown[] }).flashcards
          : null;

      if (!arr) {
        return {
          flashcards: [],
          errors: [
            {
              row: 1,
              message: "El JSON debe ser un arreglo de flashcards o un objeto con 'flashcards'.",
            },
          ],
          duplicatesSkipped: 0,
        };
      }

      const nowIso = new Date().toISOString();
      arr.forEach((item, idx) => {
        if (!item || typeof item !== "object") {
          errors.push({ row: idx + 1, message: `Fila ${idx + 1}: objeto inválido.` });
          return;
        }
        const obj = item as Record<string, unknown>;
        const front = String(obj.front ?? obj.frente ?? "").trim();
        const back = String(obj.back ?? obj.reverso ?? "").trim();
        if (!front || !back) {
          errors.push({
            row: idx + 1,
            message: `Fila ${idx + 1}: 'front' y 'back' son obligatorios.`,
          });
          return;
        }
        const rawType = normalizeHeader(String(obj.type ?? obj.tipo ?? "basica"));
        const type =
          rawType === "cloze"
            ? "cloze"
            : rawType === "imagen" || rawType === "image"
              ? "imagen"
              : rawType === "casoclinico" || rawType === "caso"
                ? "caso_clinico"
                : rawType === "definicion"
                  ? "definicion"
                  : "basica";

        candidates.push({
          id: `fc-json-${safeSubjectId}-${Date.now()}-${idx}`,
          subjectId:
            typeof obj.subjectId === "number"
              ? clampSubjectId(obj.subjectId)
              : safeSubjectId,
          type,
          front,
          back,
          tags: Array.isArray(obj.tags) ? obj.tags.map(String) : [],
          difficulty: parseDifficulty(obj.difficulty ?? obj.dificultad),
          source: String(obj.source ?? obj.fuente ?? "Importación JSON"),
          review_status: "borrador",
          created_at: nowIso,
          algorithm: "sm2",
          easeFactor: 2.5,
          interval: 0,
          repetitions: 0,
          dueDate: nowIso,
          lapses: 0,
          state: "new",
        });
      });
    } catch {
      return {
        flashcards: [],
        errors: [{ row: 1, message: "JSON inválido en importador de flashcards." }],
        duplicatesSkipped: 0,
      };
    }
  } else {
    const csvRes = parseFlashcardsCsv(trimmed, safeSubjectId);
    candidates = csvRes.cards;
    errors.push(...csvRes.errors);
  }

  const accepted: Flashcard[] = [];
  const pool: Flashcard[] = [...existing];
  let duplicatesSkipped = 0;

  candidates.forEach((card, idx) => {
    const dup = detectDuplicateFlashcards(pool, card);
    if (dup.isDuplicate) {
      duplicatesSkipped += 1;
      errors.push({
        row: idx + 1,
        message: dup.message ?? `Tarjeta duplicada o muy similar: "${card.front}".`,
      });
    } else {
      accepted.push(card);
      pool.push(card);
    }
  });

  return { flashcards: accepted, errors, duplicatesSkipped };
}
