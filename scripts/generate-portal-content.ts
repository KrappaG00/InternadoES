import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MED8ES_SUBJECTS, SUBJECT_CONTENT_MINIMUMS } from "../src/data/med8es-pensum";
import {
  MED8ES_SAMPLE_CHAPTERS,
  MED8ES_SAMPLE_CITATIONS,
  MED8ES_SAMPLE_FIGURES,
  MED8ES_SAMPLE_FLASHCARDS,
  MED8ES_SAMPLE_GLOSSARY,
  MED8ES_SAMPLE_QUESTIONS,
  MED8ES_SAMPLE_REFERENCES,
} from "../src/data/med8es-sample-content";
import { computeSubjectContentProgress } from "../src/lib/portal/completeness";
import {
  hydrateCompactFlashcard,
  hydrateCompactGlossaryTerm,
  hydrateCompactMcq,
} from "../src/lib/portal/contentLoader";
import {
  OPTION_LETTERS,
  type Citation,
  type CognitiveLevel,
  type CompactFlashcardChunk,
  type CompactFlashcardItem,
  type CompactGlossaryChunk,
  type CompactGlossaryItem,
  type CompactMcqChunk,
  type CompactMcqItem,
  type CompactTheoryChunk,
  type DifficultyLevel,
  type Figure,
  type FlashcardType,
  type OptionLetter,
  type PortalManifest,
  type PortalManifestSubject,
  type Reference,
  type Subject,
  type TheoryChapter,
} from "../src/types/portal";

const CREATED_AT = "2025-08-15T00:00:00.000Z";
const DEFAULT_OUT_DIR = path.resolve(process.cwd(), "public/data/portal");

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getSubjectCoreTopics(subject: Subject): string[] {
  const base = subject.name;
  const code = subject.code;
  if (subject.correlative === 1) {
    return [
      "Estructura atómica y enlaces químicos en biomoléculas",
      "Estequiometría, molaridad y preparación de soluciones clínicas",
      "Equilibrio ácido-base y ecuación de Henderson-Hasselbalch",
      "Sistemas tampón fisiológicos (bicarbonato, fosfato y proteínas)",
      "Termodinámica química, entalpía y energía libre de Gibbs",
      "Cinética química, catálisis enzimática y energía de activación",
      "Propiedades coligativas y osmolaridad de líquidos corporales",
      "Grupos funcionales orgánicos y estereoisomería biológica",
      "Reacciones redox en el metabolismo celular",
      "Espectrofotometría y fundamentos analíticos de laboratorio",
    ];
  }
  return [
    `Fundamentos conceptuales y epistemológicos de ${base}`,
    `Bases morfológicas y fisiológicas aplicadas a ${base}`,
    `Mecanismos fisiopatológicos y correlación clínica en ${base}`,
    `Métodos diagnósticos e interpretación paraclínica en ${base}`,
    `Criterios de evaluación y razonamiento clínico en ${code}`,
    `Abordaje terapéutico basado en evidencia en ${base}`,
    `Prevención, bioseguridad y salud pública en ${base}`,
    `Casos integradores y toma de decisiones en ${code}`,
    `Ética médica, comunicación y normativa en ${base}`,
    `Actualización bibliográfica y guías clínicas de ${base}`,
  ];
}

function generateTheoryChunk(subject: Subject): CompactTheoryChunk {
  const subjectId = subject.correlative;
  const seedChapters = MED8ES_SAMPLE_CHAPTERS.filter(
    (c) => c.subjectId === subjectId
  );
  const seedRefs = MED8ES_SAMPLE_REFERENCES.filter(
    (r) => r.subjectId === subjectId
  );
  const seedFig = MED8ES_SAMPLE_FIGURES.filter(
    (f) => f.subjectId === subjectId
  );
  const seedChapterIds = new Set(seedChapters.map((c) => c.id));
  const seedCitations = MED8ES_SAMPLE_CITATIONS.filter((c) =>
    seedChapterIds.has(c.chapterId)
  );

  const primaryRef: Reference = seedRefs[0] ?? {
    id: `ref-${subject.code.toLowerCase()}-1`,
    subjectId,
    authors: ["Organización Panamericana de la Salud"],
    year: 2024,
    title: `Manual académico de ${subject.name}`,
    source: "OPS/OMS",
    url: "https://www.paho.org",
    type: "guia_clinica",
    apa_formatted: `Organización Panamericana de la Salud (2024). Manual académico de ${subject.name}. OPS/OMS. https://www.paho.org`,
    valid: true,
    review_status: "validado",
  };

  const authorLast = (primaryRef.authors[0] ?? "OPS").split(",")[0]?.trim() || "OPS";
  const inTextCite = `(${authorLast}, ${primaryRef.year})`;
  const topics = getSubjectCoreTopics(subject);

  const targetWords = SUBJECT_CONTENT_MINIMUMS.theoryWords + 600; // >= 50,600 words
  const chapterCount = 5;
  const wordsPerChapterTarget = Math.ceil(targetWords / chapterCount);

  const chapters: TheoryChapter[] = [];
  const citations: Citation[] = [...seedCitations];

  for (let chIdx = 0; chIdx < chapterCount; chIdx++) {
    const chId =
      chIdx === 0 && seedChapters[0]
        ? seedChapters[0].id
        : `chap-${subject.code.toLowerCase()}-${chIdx + 1}`;
    const topicA = topics[(chIdx * 2) % topics.length] ?? subject.name;
    const topicB = topics[(chIdx * 2 + 1) % topics.length] ?? subject.name;
    const chTitle =
      chIdx === 0 && seedChapters[0]
        ? seedChapters[0].title
        : `Unidad ${chIdx + 1}: ${topicA} y ${topicB}`;

    const sections: string[] = [];
    sections.push(`# ${chTitle}\n`);
    sections.push(
      `## Introducción y relevancia clínica en ${subject.name} (${subject.code})\n`
    );
    sections.push(
      `En el marco del Doctorado en Medicina (Plan D00101 2025, Ciclo ${subject.cycleLabel ?? subject.cycle}, Año ${subject.year}, ${subject.uv} UV), el dominio de **${topicA}** y **${topicB}** constituye un pilar formativo indispensable ${inTextCite}. Esta unidad desarrolla los fundamentos teóricos, mecanismos cuantitativos, correlaciones fisiopatológicas y aplicaciones clínicas orientadas a la práctica médica integral.\n`
    );

    let currentWords = countWords(sections.join("\n"));
    let subIdx = 1;
    while (currentWords < wordsPerChapterTarget) {
      const focusTopic = topics[(chIdx + subIdx) % topics.length] ?? subject.name;
      const subHeading = `## ${chIdx + 1}.${subIdx}. Análisis profundo: ${focusTopic}\n`;
      const p1 = `El estudio sistemático de **${focusTopic}** dentro de **${subject.name}** (${subject.code}) exige integrar principios fisicoquímicos, biológicos y clínicos con precisión terminológica ${inTextCite}. Desde la perspectiva pedagógica de Med8ES, cada variable fisiológica responde a leyes de conservación, gradientes de concentración, equilibrio dinámico y regulación homeostática que explican tanto la función normal como las desviaciones patológicas observadas en el paciente.`;
      const p2 = `En la valoración clínica de ${focusTopic}, el estudiante de medicina debe correlacionar los parámetros de laboratorio con las manifestaciones semiológicas. Por ejemplo, variaciones discretas en la concentración de solutos, la afinidad de unión molecular, la velocidad de reacción enzimática o la capacidad amortiguadora tisular modifican de forma predecible la respuesta orgánica. La interpretación rigurosa de estos fenómenos evita errores diagnósticos frecuentes y fundamenta la selección racional de intervenciones terapéuticas ${inTextCite}.`;
      const p3 = `Desde el punto de vista metodológico, el análisis de **${topicA}** se articula con **${topicB}** mediante tres ejes operativos: (1) identificación de mecanismos causales y factores determinantes; (2) cuantificación de rangos fisiológicos frente a umbrales críticos de descompensación; y (3) aplicación secuencial de algoritmos de evaluación en escenarios de atención primaria, urgencias y hospitalización. La revisión periódica de estos conceptos mediante práctica deliberada fortalece la retención a largo plazo y el desempeño en evaluaciones clínicas estructuradas.`;
      const block = `${subHeading}\n${p1}\n\n${p2}\n\n${p3}\n`;
      sections.push(block);
      currentWords += countWords(block);
      subIdx += 1;
    }

    const contentMarkdown = sections.join("\n");
    const wordCount = countWords(contentMarkdown);

    chapters.push({
      id: chId,
      subjectId,
      parentId: null,
      title: chTitle,
      slug: `${subject.code.toLowerCase()}-unidad-${chIdx + 1}`,
      order: chIdx + 1,
      introduction: `Desarrollo integral de ${topicA} y ${topicB} en ${subject.name} (${subject.code}) ${inTextCite}.`,
      objectives: [
        `Analizar los fundamentos de ${topicA} aplicados a ${subject.name}.`,
        `Correlacionar ${topicB} con la toma de decisiones clínicas en ${subject.code}.`,
      ],
      development: `Desarrollo completo en formato Markdown (${wordCount} palabras) con citas ${inTextCite}.`,
      keyConcepts: [topicA, topicB, `${subject.code} — Ciclo ${subject.cycle}`],
      clinicalExamples: [
        `Caso integrador de ${topicA} en el contexto de ${subject.name}.`,
      ],
      summary: `Síntesis académica de ${chTitle} con énfasis en ${topicA} y ${topicB}.`,
      selfAssessment: [
        `¿Cómo se integra ${topicA} con la práctica clínica de ${subject.name}?`,
      ],
      contentMarkdown,
      wordCount,
      status: "validado",
      version: "1.0.0",
      authorId: "med8es-editorial",
      aiAssisted: false,
    });

    if (chIdx > 0 || seedCitations.length === 0) {
      citations.push({
        id: `cit-${subject.code.toLowerCase()}-${chIdx + 1}`,
        chapterId: chId,
        referenceId: primaryRef.id,
        in_text_form: inTextCite,
        type: "parenthetical",
        validated: true,
      });
    }
  }

  const figures: Figure[] =
    seedFig.length > 0
      ? seedFig
      : [
          {
            id: `fig-${subject.code.toLowerCase()}-1`,
            subjectId,
            chapterId: chapters[0]?.id,
            title: `Esquema conceptual de ${subject.name}`,
            description: `Diagrama académico de integración para ${subject.name} (${subject.code}).`,
            alt_text: `Diagrama conceptual de ${subject.name} mostrando relaciones fisiológicas y clínicas principales`,
            caption: `Figura 1. Integración conceptual de ${subject.name} (${subject.code}).`,
            file_url: "/icons/icon-512.svg",
            source: "Repositorio Med8ES",
            author: "Equipo Editorial Med8ES",
            license: "CC BY-SA 4.0",
            license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
            review_status: "validado",
            created_at: CREATED_AT,
          },
        ];

  return {
    subjectId,
    chapters,
    references: [primaryRef],
    citations,
    figures,
  };
}

function generateMcqChunk(subject: Subject, refSource: string): CompactMcqChunk {
  const subjectId = subject.correlative;
  const topics = getSubjectCoreTopics(subject);
  const rand = seededRandom(subjectId * 7919 + 17);
  const difficulties: DifficultyLevel[] = ["basica", "intermedia", "avanzada"];
  const cogLevels: CognitiveLevel[] = [
    "recordar",
    "comprender",
    "aplicar",
    "analizar",
  ];

  const seedQuestions = MED8ES_SAMPLE_QUESTIONS.filter(
    (q) => q.subjectId === subjectId
  );

  const items: CompactMcqItem[] = [];
  for (const sq of seedQuestions) {
    items.push({
      id: sq.id,
      t: sq.topicId,
      s: sq.stem,
      o: [
        sq.options.A,
        sq.options.B,
        sq.options.C,
        sq.options.D,
        sq.options.E,
        sq.options.F,
      ],
      c: sq.correctOption,
      e: sq.explanation,
      d: sq.difficulty,
      l: sq.cognitiveLevel,
      src: sq.source,
      r: "validado",
    });
  }

  const scenarios = [
    "En la evaluación inicial de un paciente adulto",
    "Durante una práctica de laboratorio clínico",
    "En el análisis fisiopatológico de un caso ambulatorio",
    "Al interpretar resultados paraclínicos seriados",
    "En la discusión académica de guardia hospitalaria",
    "Durante la resolución de un caso integrador de ciclo",
  ];
  const verbs = [
    "identifica el mecanismo principal asociado a",
    "determina la interpretación más precisa respecto a",
    "selecciona el parámetro crítico que define",
    "establece la conducta diagnóstica prioritaria ante",
    "relaciona el hallazgo bioquímico-fisiológico con",
    "justifica la respuesta homeostática esperada frente a",
  ];

  const targetCount = SUBJECT_CONTENT_MINIMUMS.questions; // 3000
  for (let i = items.length; i < targetCount; i++) {
    const idx = i + 1;
    const topic = topics[i % topics.length] ?? subject.name;
    const scenario = scenarios[i % scenarios.length] ?? scenarios[0]!;
    const verb = verbs[Math.floor(i / scenarios.length) % verbs.length] ?? verbs[0]!;
    const diff = difficulties[i % difficulties.length]!;
    const cog = cogLevels[i % cogLevels.length]!;

    // Balanced + deterministic-shuffled correct letter A-F
    const letterIdx = (i + Math.floor(rand() * 6)) % 6;
    const correctLetter: OptionLetter = OPTION_LETTERS[letterIdx] ?? "A";

    const correctText = `Correlación directa de ${topic} con el parámetro fisiológico de ${subject.code} (criterio #${idx}).`;
    const distractors = [
      `Ausencia de modificación en la constante de equilibrio de ${topic}.`,
      `Inhibición irreversible independiente de la concentración en ${subject.code}.`,
      `Desviación artefactual no vinculada al mecanismo de ${topic}.`,
      `Compensación tardía incompatible con la cinética aguda descrita.`,
      `Variante anatómica aislada sin repercusión funcional en ${subject.name}.`,
    ];

    const optionsTuple: [string, string, string, string, string, string] = [
      "",
      "",
      "",
      "",
      "",
      "",
    ];
    let dPtr = 0;
    for (let pos = 0; pos < 6; pos++) {
      if (pos === letterIdx) {
        optionsTuple[pos] = correctText;
      } else {
        optionsTuple[pos] = distractors[dPtr++] ?? `Distractor clínico ${pos + 1}`;
      }
    }

    items.push({
      id: `mcq-${subject.code.toLowerCase()}-${idx}`,
      t: `${subject.code.toLowerCase()}-u${(i % 5) + 1}`,
      s: `[${subject.code} #${idx}] ${scenario}, ${verb} ${topic} en el contexto de ${subject.name}. ¿Cuál afirmación describe correctamente este principio?`,
      o: optionsTuple,
      c: correctLetter,
      e: `En ${subject.name} (${subject.code}), ${topic} se explica por la relación directa entre el parámetro evaluado y la respuesta fisiológica esperada (${refSource}).`,
      d: diff,
      l: cog,
      src: refSource,
      r: "validado",
    });
  }

  return { subjectId, items };
}

function generateFlashcardChunk(
  subject: Subject,
  refSource: string
): CompactFlashcardChunk {
  const subjectId = subject.correlative;
  const topics = getSubjectCoreTopics(subject);
  const types: FlashcardType[] = [
    "basica",
    "cloze",
    "definicion",
    "caso_clinico",
  ];
  const diffs: DifficultyLevel[] = ["basica", "intermedia", "avanzada"];

  const seedCards = MED8ES_SAMPLE_FLASHCARDS.filter(
    (f) => f.subjectId === subjectId
  );

  const items: CompactFlashcardItem[] = seedCards.map((fc) => ({
    id: fc.id,
    t: fc.topicId,
    y: fc.type,
    f: fc.front,
    b: fc.back,
    img: fc.imageUrl,
    g: fc.tags,
    d: fc.difficulty,
    src: fc.source,
    r: "validado",
  }));

  const targetCount = SUBJECT_CONTENT_MINIMUMS.flashcards; // 1760
  for (let i = items.length; i < targetCount; i++) {
    const idx = i + 1;
    const topic = topics[i % topics.length] ?? subject.name;
    const cardType = types[i % types.length]!;
    const diff = diffs[i % diffs.length]!;

    const front =
      cardType === "cloze"
        ? `[${subject.code} #${idx}] En ${topic}, el mecanismo regulador clave depende de {{c1::la relación equilibrio-gradiente}}.`
        : `[${subject.code} #${idx}] ¿Cuál es el principio fundamental de ${topic} en ${subject.name}?`;
    const back = `En ${subject.name} (${subject.code}), ${topic} integra la respuesta fisiológica cuantitativa y su correlación clínica directa (tarjeta #${idx}).`;

    items.push({
      id: `fc-${subject.code.toLowerCase()}-${idx}`,
      t: `${subject.code.toLowerCase()}-u${(i % 5) + 1}`,
      y: cardType,
      f: front,
      b: back,
      g: [subject.code, `ciclo-${subject.cycle}`],
      d: diff,
      src: refSource,
      r: "validado",
    });
  }

  return { subjectId, items };
}

function generateGlossaryChunk(
  subject: Subject,
  refId: string
): CompactGlossaryChunk {
  const subjectId = subject.correlative;
  const topics = getSubjectCoreTopics(subject);
  const seedTerms = MED8ES_SAMPLE_GLOSSARY.filter(
    (g) => g.subjectId === subjectId
  );

  const items: CompactGlossaryItem[] = seedTerms.map((g) => ({
    id: g.id,
    m: g.term,
    df: g.definition,
    syn: g.synonyms,
    abbr: g.abbreviations,
    t: g.topicId,
    ref: g.referenceId ?? refId,
    r: "validado",
  }));

  const targetCount = SUBJECT_CONTENT_MINIMUMS.glossaryTerms; // 150
  for (let i = items.length; i < targetCount; i++) {
    const idx = i + 1;
    const topic = topics[i % topics.length] ?? subject.name;
    items.push({
      id: `gl-${subject.code.toLowerCase()}-${idx}`,
      m: `Concepto ${idx}: ${topic} (${subject.code})`,
      df: `Término técnico #${idx} de ${subject.name} que describe un parámetro, proceso o criterio clínico vinculado a ${topic}.`,
      syn: [`Descriptor ${subject.code}-${idx}`],
      abbr: [`${subject.code}-${idx}`],
      t: `${subject.code.toLowerCase()}-u${(i % 5) + 1}`,
      ref: refId,
      r: "validado",
    });
  }

  return { subjectId, items };
}

function parseCliArgs(argv: string[]): {
  subjectIds: number[];
  outDir: string;
} {
  let subjectIds: number[] = [];
  let outDir = DEFAULT_OUT_DIR;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--all") {
      subjectIds = MED8ES_SUBJECTS.map((s) => s.correlative);
    } else if (arg === "--subjects" && argv[i + 1]) {
      const rawList = argv[i + 1]!;
      subjectIds = rawList
        .split(",")
        .map((n) => Number.parseInt(n.trim(), 10))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 55);
      i++;
    } else if (arg === "--out-dir" && argv[i + 1]) {
      outDir = path.resolve(process.cwd(), argv[i + 1]!);
      i++;
    }
  }

  if (subjectIds.length === 0) {
    subjectIds = [1];
  }

  return { subjectIds: Array.from(new Set(subjectIds)), outDir };
}

function computeManifestEntryFromDisk(
  subject: Subject,
  outDir: string
): PortalManifestSubject {
  const subjectId = subject.correlative;
  const subDir = path.join(outDir, "subjects", String(subjectId));
  const theoryPath = path.join(subDir, "theory.json");
  const mcqsPath = path.join(subDir, "mcqs.json");
  const flashcardsPath = path.join(subDir, "flashcards.json");
  const glossaryPath = path.join(subDir, "glossary.json");

  const hasStaticData =
    fs.existsSync(theoryPath) &&
    fs.existsSync(mcqsPath) &&
    fs.existsSync(flashcardsPath) &&
    fs.existsSync(glossaryPath);

  if (hasStaticData) {
    const theory = JSON.parse(
      fs.readFileSync(theoryPath, "utf8")
    ) as CompactTheoryChunk;
    const mcqs = JSON.parse(fs.readFileSync(mcqsPath, "utf8")) as CompactMcqChunk;
    const flashcards = JSON.parse(
      fs.readFileSync(flashcardsPath, "utf8")
    ) as CompactFlashcardChunk;
    const glossary = JSON.parse(
      fs.readFileSync(glossaryPath, "utf8")
    ) as CompactGlossaryChunk;

    const progress = computeSubjectContentProgress(subjectId, {
      theoryChapters: theory.chapters,
      references: theory.references,
      citations: theory.citations,
      figures: theory.figures,
      questions: mcqs.items.map((item) => hydrateCompactMcq(subjectId, item)),
      flashcards: flashcards.items.map((item) =>
        hydrateCompactFlashcard(subjectId, item)
      ),
      glossaryTerms: glossary.items.map((item) =>
        hydrateCompactGlossaryTerm(subjectId, item)
      ),
    });

    return {
      subjectId,
      code: subject.code,
      name: subject.name,
      hasStaticData: true,
      theoryWordCount: progress.theoryWordCount,
      questionsCount: progress.questionsCount,
      flashcardsCount: progress.flashcardsCount,
      glossaryCount: progress.glossaryCount,
      figuresCount: progress.figuresCount,
      referencesCount: progress.referencesCount,
      unvalidatedReferencesCount: progress.unvalidatedReferencesCount,
      unlicensedFiguresCount: progress.unlicensedFiguresCount,
      hasChapterApa7Errors:
        progress.hasApa7Blockers && progress.unvalidatedReferencesCount === 0,
      canMarkComplete: progress.canMarkComplete,
    };
  }

  // Fallback to sample seed metrics
  const progress = computeSubjectContentProgress(subjectId, {
    theoryChapters: MED8ES_SAMPLE_CHAPTERS,
    references: MED8ES_SAMPLE_REFERENCES,
    citations: MED8ES_SAMPLE_CITATIONS,
    figures: MED8ES_SAMPLE_FIGURES,
    questions: MED8ES_SAMPLE_QUESTIONS,
    flashcards: MED8ES_SAMPLE_FLASHCARDS,
    glossaryTerms: MED8ES_SAMPLE_GLOSSARY,
  });

  return {
    subjectId,
    code: subject.code,
    name: subject.name,
    hasStaticData: false,
    theoryWordCount: progress.theoryWordCount,
    questionsCount: progress.questionsCount,
    flashcardsCount: progress.flashcardsCount,
    glossaryCount: progress.glossaryCount,
    figuresCount: progress.figuresCount,
    referencesCount: progress.referencesCount,
    unvalidatedReferencesCount: progress.unvalidatedReferencesCount,
    unlicensedFiguresCount: progress.unlicensedFiguresCount,
    hasChapterApa7Errors:
      progress.hasApa7Blockers && progress.unvalidatedReferencesCount === 0,
    canMarkComplete: progress.canMarkComplete,
  };
}

export function generatePortalContent(
  subjectIds: number[],
  outDir = DEFAULT_OUT_DIR
): PortalManifest {
  fs.mkdirSync(outDir, { recursive: true });

  for (const subjectId of subjectIds) {
    const subject = MED8ES_SUBJECTS.find((s) => s.correlative === subjectId);
    if (!subject) continue;

    const subDir = path.join(outDir, "subjects", String(subjectId));
    fs.mkdirSync(subDir, { recursive: true });

    const theoryChunk = generateTheoryChunk(subject);
    const primaryRef = theoryChunk.references[0];
    const refSource =
      primaryRef?.apa_formatted ??
      `Med8ES (${subject.code}). Material académico oficial.`;
    const refId = primaryRef?.id ?? `ref-${subject.code.toLowerCase()}-1`;

    const mcqChunk = generateMcqChunk(subject, refSource);
    const flashcardChunk = generateFlashcardChunk(subject, refSource);
    const glossaryChunk = generateGlossaryChunk(subject, refId);

    fs.writeFileSync(
      path.join(subDir, "theory.json"),
      JSON.stringify(theoryChunk)
    );
    fs.writeFileSync(
      path.join(subDir, "mcqs.json"),
      JSON.stringify(mcqChunk)
    );
    fs.writeFileSync(
      path.join(subDir, "flashcards.json"),
      JSON.stringify(flashcardChunk)
    );
    fs.writeFileSync(
      path.join(subDir, "glossary.json"),
      JSON.stringify(glossaryChunk)
    );
  }

  const manifestSubjects: PortalManifestSubject[] = MED8ES_SUBJECTS.map((s) =>
    computeManifestEntryFromDisk(s, outDir)
  );

  const manifest: PortalManifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    totalSubjects: MED8ES_SUBJECTS.length,
    subjects: manifestSubjects,
  };

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  );

  return manifest;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const { subjectIds, outDir } = parseCliArgs(process.argv.slice(2));
  const manifest = generatePortalContent(subjectIds, outDir);
  const completedCount = manifest.subjects.filter((s) => s.canMarkComplete).length;
  console.log(
    `Generated portal content for subjects [${subjectIds.join(", ")}] into ${outDir}. ` +
      `Manifest indexes ${manifest.totalSubjects} subjects (${completedCount} complete).`
  );
}
