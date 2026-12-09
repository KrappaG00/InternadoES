import { UES_SUBJECTS } from "@/data/ues-pensum";
import type {
  Citation,
  DifficultyLevel,
  Figure,
  Flashcard,
  FlashcardType,
  GlossaryTerm,
  OptionLetter,
  PortalQuestion,
  Reference,
  Subject,
  TheoryChapter,
} from "@/types/portal";

interface SubjectSeedSpec {
  focus: string;
  keyConcepts: [string, string, string];
  clinicalNote: string;
  refAuthors: string[];
  refYear: number;
  refTitle: string;
  refSource: string;
  refType: Reference["type"];
  refUrl: string;
  glossary: [
    { term: string; def: string; syn: string[]; abbr?: string[] },
    { term: string; def: string; syn: string[]; abbr?: string[] }
  ];
  mcq1: {
    stem: string;
    options: Record<OptionLetter, string>;
    correct: OptionLetter;
    explanation: string;
    diff: DifficultyLevel;
  };
  mcq2: {
    stem: string;
    options: Record<OptionLetter, string>;
    correct: OptionLetter;
    explanation: string;
    diff: DifficultyLevel;
  };
  cards: [
    { type: FlashcardType; front: string; back: string; diff: DifficultyLevel },
    { type: FlashcardType; front: string; back: string; diff: DifficultyLevel }
  ];
}

const CREATED_AT = "2025-08-15T00:00:00.000Z";

const SUBJECT_SPECS: Record<number, SubjectSeedSpec> = {
  1: {
    focus: "Equilibrio ácido-base, soluciones amortiguadoras y cinética química en sistemas biológicos",
    keyConcepts: ["Ecuación de Henderson-Hasselbalch", "Sistemas tampón fisiológicos", "Termodinámica de reacciones"],
    clinicalNote: "La comprensión del equilibrio bicarbonato/CO2 es esencial para interpretar gasometrías en acidosis y alcalosis.",
    refAuthors: ["Timberlake, K. C."],
    refYear: 2018,
    refTitle: "Química general, orgánica y biológica: estructuras de la vida",
    refSource: "Pearson Educación",
    refType: "libro",
    refUrl: "https://www.pearson.com",
    glossary: [
      { term: "Solución amortiguadora", def: "Sistema químico que resiste cambios bruscos de pH al añadir ácidos o bases fuertes.", syn: ["Tampón", "Buffer"] },
      { term: "Osmolaridad", def: "Concentración de partículas osmóticamente activas por litro de solución.", syn: ["Presión osmótica molar"], abbr: ["Osm/L"] },
    ],
    mcq1: {
      stem: "¿Cuál es el principal sistema amortiguador extracelular encargado de mantener el pH sanguíneo alrededor de 7.40?",
      options: {
        A: "Sistema bicarbonato / ácido carbónico",
        B: "Sistema fosfato monobásico exclusivo",
        C: "Sistema lactato / piruvato",
        D: "Sistema urea / amonio plasmático",
        E: "Sistema cloruro / sodio sérico",
        F: "Sistema sulfato / bisulfato",
      },
      correct: "A",
      explanation: "El par HCO3-/H2CO3 (CO2) es el principal tampón extracelular gracias a su regulación renal y pulmonar.",
      diff: "basica",
    },
    mcq2: {
      stem: "Si el pKa de un ácido débil es 6.1 y la relación [base conjugada]/[ácido] es 20:1, ¿cuál es el pH aproximado según Henderson-Hasselbalch?",
      options: {
        A: "6.10",
        B: "6.80",
        C: "7.40",
        D: "7.80",
        E: "8.10",
        F: "5.80",
      },
      correct: "C",
      explanation: "pH = 6.1 + log10(20) ≈ 6.1 + 1.30 = 7.40.",
      diff: "intermedia",
    },
    cards: [
      { type: "basica", front: "¿Cuál es el rango fisiológico normal del pH arterial humano?", back: "7.35 a 7.45.", diff: "basica" },
      { type: "cloze", front: "La ecuación de {{c1::Henderson-Hasselbalch}} relaciona el pH con el pKa y el logaritmo de la razón base/ácido.", back: "Henderson-Hasselbalch", diff: "basica" },
    ],
  },
  2: {
    focus: "Organización ultraestructural celular, membranas biológicas y ciclo celular",
    keyConcepts: ["Modelo de mosaico fluido", "Transporte activo y pasivo", "Mitosis y puntos de control"],
    clinicalNote: "Las alteraciones en proteínas transportadoras de membrana explican canalopatías como la fibrosis quística.",
    refAuthors: ["Alberts, B.", "Johnson, A.", "Lewis, J."],
    refYear: 2022,
    refTitle: "Biología molecular de la célula",
    refSource: "Editorial Médica Panamericana",
    refType: "libro",
    refUrl: "https://www.medicapanamericana.com",
    glossary: [
      { term: "Retículo endoplasmático rugoso", def: "Orgánulo membranoso con ribosomas adheridos encargado de la síntesis y plegamiento de proteínas.", syn: ["RER"], abbr: ["RER"] },
      { term: "Apoptosis", def: "Muerte celular programada dependiente de caspasas sin desencadenar respuesta inflamatoria.", syn: ["Muerte celular programada"] },
    ],
    mcq1: {
      stem: "¿Qué orgánulo es el principal responsable de la fosforilación oxidativa y generación de ATP en la célula eucariota?",
      options: {
        A: "Aparato de Golgi",
        B: "Lisosoma",
        C: "Mitocondria",
        D: "Peroxisoma",
        E: "Centrosoma",
        F: "Nucléolo",
      },
      correct: "C",
      explanation: "La cadena respiratoria y la ATP sintasa residen en la membrana mitocondrial interna.",
      diff: "basica",
    },
    mcq2: {
      stem: "¿En qué fase del ciclo celular ocurre la replicación del ADN nuclear?",
      options: {
        A: "Fase G1",
        B: "Fase S",
        C: "Fase G2",
        D: "Profase",
        E: "Metafase",
        F: "Telofase",
      },
      correct: "B",
      explanation: "Durante la fase S (síntesis) de la interfase se duplica el ADN cromosómico.",
      diff: "basica",
    },
    cards: [
      { type: "definicion", front: "Define ósmosis en biología celular.", back: "Movimiento neto de agua a través de una membrana semipermeable desde menor a mayor concentración de solutos.", diff: "basica" },
      { type: "basica", front: "¿Qué bomba mantiene el gradiente Na+/K+ en la membrana plasmática?", back: "ATPasa Na+/K+ (expulsa 3 Na+ e ingresa 2 K+ por cada ATP hidrolizado).", diff: "intermedia" },
    ],
  },
  3: {
    focus: "Terminología médica en inglés, lectura crítica de literatura biomédica y redacción clínica",
    keyConcepts: ["Prefijos y sufijos grecolatinos", "Estructura IMRyD", "Abreviaturas clínicas estándar"],
    clinicalNote: "Evitar abreviaturas ambiguas en órdenes médicas reduce errores de medicación.",
    refAuthors: ["Chabner, D. E."],
    refYear: 2021,
    refTitle: "The Language of Medicine",
    refSource: "Elsevier",
    refType: "libro",
    refUrl: "https://www.elsevier.com",
    glossary: [
      { term: "Dyspnea", def: "Sensación subjetiva de dificultad para respirar (disnea).", syn: ["Shortness of breath"], abbr: ["SOB"] },
      { term: "Chief complaint", def: "Motivo principal de consulta referido por el paciente al ingreso.", syn: ["Presenting symptom"], abbr: ["CC"] },
    ],
    mcq1: {
      stem: "En terminología médica en inglés, ¿qué significa la abreviatura 'NPO' en una indicación hospitalaria?",
      options: {
        A: "Normal physical observation",
        B: "Nothing by mouth (nada por vía oral)",
        C: "New prescription order",
        D: "No previous operations",
        E: "Nightly pulse oximetry",
        F: "Neurological pain onset",
      },
      correct: "B",
      explanation: "NPO proviene del latín 'nil per os' y equivale a nada por vía oral.",
      diff: "basica",
    },
    mcq2: {
      stem: "¿Qué sufijo en inglés médico indica inflamación de un órgano o tejido?",
      options: {
        A: "-ectomy",
        B: "-ostomy",
        C: "-itis",
        D: "-megaly",
        E: "-penia",
        F: "-stenosis",
      },
      correct: "C",
      explanation: "El sufijo '-itis' denota proceso inflamatorio (ej. appendicitis, gastritis).",
      diff: "basica",
    },
    cards: [
      { type: "basica", front: "Traduce al español médico: 'BID' y 'TID'.", back: "BID: dos veces al día; TID: tres veces al día.", diff: "basica" },
      { type: "definicion", front: "¿Qué significa 'CBC' en reportes de laboratorio en inglés?", back: "Complete Blood Count (hemograma completo).", diff: "basica" },
    ],
  },
  4: {
    focus: "Principios de Atención Primaria en Salud (APS), promoción, prevención y sistema nacional de salud",
    keyConcepts: ["Declaración de Alma-Ata", "Niveles de prevención de Leavell y Clark", "Redes integrales e integradas de salud"],
    clinicalNote: "El primer nivel de atención resuelve la mayoría de las necesidades de salud mediante enfoque preventivo y comunitario.",
    refAuthors: ["Organización Panamericana de la Salud"],
    refYear: 2020,
    refTitle: "Atención primaria de salud en las Américas: enseñanzas y perspectivas",
    refSource: "OPS/OMS",
    refType: "documento_institucional",
    refUrl: "https://www.paho.org",
    glossary: [
      { term: "Atención Primaria en Salud", def: "Asistencia sanitaria esencial accesible a todos los individuos y familias de la comunidad.", syn: ["APS"], abbr: ["APS"] },
      { term: "Prevención primaria", def: "Medidas orientadas a evitar la aparición de enfermedad mediante control de factores de riesgo.", syn: ["Promoción y protección específica"] },
    ],
    mcq1: {
      stem: "¿Cuál de las siguientes intervenciones corresponde a prevención primaria en salud?",
      options: {
        A: "Tamizaje con citología cervical en mujeres asintomáticas",
        B: "Vacunación contra sarampión y rubéola en población susceptible",
        C: "Rehabilitación física tras evento cerebrovascular",
        D: "Control glucémico en paciente con diabetes tipo 2 diagnosticada",
        E: "Biopsia excisional de lesión sospechosa",
        F: "Hemodiálisis crónica en estadio terminal",
      },
      correct: "B",
      explanation: "La inmunización evita la aparición de la enfermedad antes del periodo patogénico (prevención primaria).",
      diff: "basica",
    },
    mcq2: {
      stem: "¿Qué conferencia internacional de 1978 estableció la meta de 'Salud para todos' basada en la APS?",
      options: {
        A: "Conferencia de Ottawa",
        B: "Declaración de Helsinki",
        C: "Declaración de Alma-Ata",
        D: "Informe Flexner",
        E: "Protocolo de Kioto",
        F: "Carta de Bangkok",
      },
      correct: "C",
      explanation: "La Declaración de Alma-Ata (1978) definió la estrategia global de Atención Primaria en Salud.",
      diff: "basica",
    },
    cards: [
      { type: "basica", front: "¿Cuáles son los tres niveles clásicos de prevención?", back: "Primaria (prepatogénica), secundaria (diagnóstico precoz/tamizaje) y terciaria (rehabilitación/limitación del daño).", diff: "basica" },
      { type: "cloze", front: "La {{c1::prevención cuaternaria}} busca evitar intervenciones médicas innecesarias o iatrogénicas.", back: "prevención cuaternaria", diff: "intermedia" },
    ],
  },
};

function getAreaProfile(subject: Subject): {
  areaLabel: string;
  refAuthors: string[];
  refYear: number;
  refTitle: string;
  refSource: string;
  refType: Reference["type"];
  refUrl: string;
} {
  if (subject.correlative <= 16) {
    return {
      areaLabel: "Ciencias Básicas Biomédicas",
      refAuthors: ["Hall, J. E.", "Hall, M. E."],
      refYear: 2021,
      refTitle: "Guyton y Hall. Tratado de fisiología médica (14.ª ed.)",
      refSource: "Elsevier",
      refType: "libro",
      refUrl: "https://www.elsevier.com",
    };
  }
  if (subject.correlative <= 32) {
    return {
      areaLabel: "Ciencias Preclínicas y Diagnóstico",
      refAuthors: ["Kumar, V.", "Abbas, A. K.", "Aster, J. C."],
      refYear: 2021,
      refTitle: "Robbins y Cotran. Patología estructural y funcional (10.ª ed.)",
      refSource: "Elsevier",
      refType: "libro",
      refUrl: "https://www.elsevier.com",
    };
  }
  if (subject.correlative <= 49) {
    return {
      areaLabel: "Ciencias Clínicas y Salud Pública",
      refAuthors: ["Loscalzo, J.", "Fauci, A.", "Kasper, D."],
      refYear: 2022,
      refTitle: "Harrison. Principios de medicina interna (21.ª ed.)",
      refSource: "McGraw-Hill",
      refType: "libro",
      refUrl: "https://accessmedicina.mhmedical.com",
    };
  }
  return {
    areaLabel: "Internado Rotatorio — Práctica Clínica Supervisada",
    refAuthors: ["Ministerio de Salud de El Salvador"],
    refYear: 2024,
    refTitle: "Lineamientos técnicos y protocolos clínicos vigentes para hospitales escuela",
    refSource: "MINSAL El Salvador",
    refType: "guia_clinica",
    refUrl: "https://www.salud.gob.sv",
  };
}

function buildSvgDataUrl(subject: Subject): string {
  const safeCode = subject.code.replace(/[<>&"']/g, "");
  const safeName = subject.name.slice(0, 36).replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="260" viewBox="0 0 640 260"><rect width="640" height="260" fill="#f8fafc" rx="12"/><rect x="20" y="20" width="600" height="220" fill="#ffffff" stroke="#0f766e" stroke-width="2" rx="8"/><text x="40" y="62" font-family="sans-serif" font-size="16" font-weight="bold" fill="#0f766e">${safeCode} · Ciclo ${subject.cycleLabel ?? subject.cycle}</text><text x="40" y="96" font-family="sans-serif" font-size="20" font-weight="bold" fill="#0f172a">${safeName}</text><rect x="40" y="124" width="170" height="72" fill="#ccfbf1" rx="6"/><text x="54" y="156" font-family="sans-serif" font-size="13" font-weight="bold" fill="#115e59">1. Fundamento</text><text x="54" y="176" font-family="sans-serif" font-size="12" fill="#134e4a">${subject.uv} UV · Año ${subject.year}</text><rect x="235" y="124" width="170" height="72" fill="#e0f2fe" rx="6"/><text x="249" y="156" font-family="sans-serif" font-size="13" font-weight="bold" fill="#075985">2. Integración</text><text x="249" y="176" font-family="sans-serif" font-size="12" fill="#0c4a6e">Teoría + Práctica</text><rect x="430" y="124" width="170" height="72" fill="#fef3c7" rx="6"/><text x="444" y="156" font-family="sans-serif" font-size="13" font-weight="bold" fill="#92400e">3. Evaluación</text><text x="444" y="176" font-family="sans-serif" font-size="12" fill="#78350f">Nota mín. 6.0</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function formatApa(authors: string[], year: number, title: string, source: string, url: string): string {
  const authorText = authors.join(", ");
  return `${authorText} (${year}). ${title}. ${source}. ${url}`;
}

function buildSubjectSeed(subject: Subject): {
  chapter: TheoryChapter;
  reference: Reference;
  citation: Citation;
  figure: Figure;
  questions: PortalQuestion[];
  flashcards: Flashcard[];
  glossary: GlossaryTerm[];
} {
  const spec = SUBJECT_SPECS[subject.correlative];
  const profile = getAreaProfile(subject);

  const refAuthors = spec?.refAuthors ?? profile.refAuthors;
  const refYear = spec?.refYear ?? profile.refYear;
  const refTitle = spec?.refTitle ?? `${profile.refTitle} — Módulo de ${subject.name}`;
  const refSource = spec?.refSource ?? profile.refSource;
  const refType = spec?.refType ?? profile.refType;
  const refUrl = spec?.refUrl ?? profile.refUrl;

  const refId = `ref-${subject.code.toLowerCase()}-1`;
  const chapterId = `cap-${subject.code.toLowerCase()}-1`;

  const reference: Reference = {
    id: refId,
    subjectId: subject.correlative,
    chapterId,
    authors: refAuthors,
    year: refYear,
    title: refTitle,
    source: refSource,
    url: refUrl,
    type: refType,
    accessed_at: "2025-08-15",
    apa_formatted: formatApa(refAuthors, refYear, refTitle, refSource, refUrl),
    valid: true,
    review_status: "borrador_ia",
  };

  const firstAuthor = refAuthors[0]?.split(",")[0] ?? "UES";
  const citation: Citation = {
    id: `cit-${subject.code.toLowerCase()}-1`,
    chapterId,
    referenceId: refId,
    in_text_form: `(${firstAuthor}, ${refYear})`,
    type: "parenthetical",
    validated: true,
  };

  const focus =
    spec?.focus ??
    `Fundamentos teóricos, correlación clínica y competencias esenciales de ${subject.name} (${profile.areaLabel})`;
  const keyConcepts = spec?.keyConcepts ?? [
    `Bases conceptuales de ${subject.name}`,
    `Criterios de evaluación y razonamiento en ${subject.code}`,
    `Integración con el perfil del Doctor(a) en Medicina UES`,
  ];
  const clinicalNote =
    spec?.clinicalNote ??
    `Advertencia académica: los contenidos de ${subject.name} complementan el estudio oficial y no sustituyen la práctica clínica supervisada ni las fuentes primarias.`;

  const introduction = `Este capítulo introductorio de ${subject.name} (${subject.code}, ${subject.uv} UV, Ciclo ${subject.cycleLabel ?? subject.cycle}) establece el marco académico inicial dentro del Plan de Estudio D00101 2025 de la Facultad de Medicina, Universidad de El Salvador ${citation.in_text_form}.`;
  const objectives = [
    `Identificar los fundamentos esenciales de ${subject.name} en el contexto de ${profile.areaLabel}.`,
    `Integrar los conceptos clave con el razonamiento médico basado en evidencia.`,
    `Preparar el dominio teórico requerido para las evaluaciones formativas y sumativas.`,
  ];
  const development = `### 1. Enfoque general\n${focus}.\n\n### 2. Articulación curricular\nLa asignatura ${subject.name} aporta ${subject.uv} Unidades Valorativas en el Año ${subject.year} de la carrera. Su aprobación con nota mínima de 6.0 y el sostenimiento de un CUM >= 7.0 habilitan la progresión hacia los ciclos superiores.\n\n### 3. Síntesis metodológica\nSe recomienda combinar la lectura crítica con preguntas de opción múltiple, flashcards de repetición espaciada y consulta de literatura primaria ${citation.in_text_form}.`;
  const summary = `Resumen: ${subject.name} (${subject.code}) consolida competencias nucleares de ${profile.areaLabel}. Este lote inicial sirve como punto de partida para la expansión editorial validada por docentes.`;
  const selfAssessment = [
    `¿Cuáles son los objetivos centrales de ${subject.name} dentro del Ciclo ${subject.cycleLabel ?? subject.cycle}?`,
    `¿Cómo se integra ${subject.code} con sus prerrequisitos y asignaturas subsecuentes?`,
  ];

  const contentMarkdown = `# ${subject.name} (${subject.code})\n\n## Introducción\n${introduction}\n\n## Objetivos de aprendizaje\n${objectives.map((o) => `- ${o}`).join("\n")}\n\n## Desarrollo\n${development}\n\n## Conceptos clave\n${keyConcepts.map((c) => `- ${c}`).join("\n")}\n\n## Ejemplo o advertencia clínica\n${clinicalNote}\n\n## Resumen\n${summary}\n\n## Autoevaluación\n${selfAssessment.map((q) => `- ${q}`).join("\n")}\n\n## Referencias\n- ${reference.apa_formatted}`;

  const wordCount = contentMarkdown.trim().split(/\s+/).length;

  const chapter: TheoryChapter = {
    id: chapterId,
    subjectId: subject.correlative,
    parentId: null,
    title: `Capítulo 1: Fundamentos de ${subject.name}`,
    slug: `${subject.code.toLowerCase()}-cap-1`,
    order: 1,
    introduction,
    objectives,
    development,
    keyConcepts,
    clinicalExamples: [clinicalNote],
    summary,
    selfAssessment,
    contentMarkdown,
    wordCount,
    status: "borrador_ia",
    version: "1.0.0",
    authorId: "sistema-ues-seed",
    aiAssisted: true,
  };

  const figure: Figure = {
    id: `fig-${subject.code.toLowerCase()}-1`,
    subjectId: subject.correlative,
    chapterId,
    title: `Esquema conceptual de ${subject.name}`,
    description: `Diagrama de flujo académico con las tres fases de estudio de ${subject.code} (${subject.uv} UV).`,
    alt_text: `Esquema de tres bloques para ${subject.name} (${subject.code}): Fundamento, Integración y Evaluación.`,
    caption: `Figura 1. Mapa de progresión académica sugerido para ${subject.name} (${subject.code}).`,
    file_url: buildSvgDataUrl(subject),
    source: "Elaboración propia — Portal de Estudio Doctorado en Medicina UES",
    author: "Equipo Académico UES",
    license: "CC BY-NC-SA 4.0",
    license_url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    review_status: "borrador_ia",
    created_at: CREATED_AT,
  };

  const q1Spec = spec?.mcq1 ?? {
    stem: `En el contexto de ${subject.name} (${subject.code}), ¿cuál es la estrategia de estudio y evaluación clínica más adecuada para consolidar el aprendizaje basado en evidencia?`,
    options: {
      A: `Integrar la teoría de ${subject.name} con casos clínicos, referencias APA 7 y práctica activa espaciada`,
      B: "Memorizar datos aislados sin verificar fuentes primarias ni guías clínicas",
      C: "Omitir los prerrequisitos curriculares del plan D00101 2025",
      D: "Sustituir la práctica clínica supervisada por lecturas informales sin revisión",
      E: "Utilizar referencias sin fecha ni autor identificable",
      F: "Evaluar únicamente con un único intento sin retroalimentación",
    },
    correct: "A" as OptionLetter,
    explanation: `La integración de teoría referenciada en APA 7, práctica deliberada y revisión espaciada fortalece el desempeño en ${subject.name}.`,
    diff: "basica" as DifficultyLevel,
  };

  const q2Spec = spec?.mcq2 ?? {
    stem: `Según el Plan de Estudio D00101 2025 de la UES, ¿cuál es el requisito académico mínimo aplicable a ${subject.name} (${subject.code}, ${subject.uv} UV) para su aprobación?`,
    options: {
      A: "Nota mínima de 5.0 sin requisito de CUM",
      B: "Nota mínima de 6.0 en la asignatura y CUM mínimo de carrera de 7.0",
      C: "Nota mínima de 8.5 obligatoria en todas las asignaturas básicas",
      D: "Asistencia únicamente, sin evaluación cuantitativa",
      E: "Aprobación automática al inscribir el ciclo siguiente",
      F: "Nota mínima de 4.0 con promedio ponderado de 5.5",
    },
    correct: "B" as OptionLetter,
    explanation: "La normativa oficial del Plan D00101 2025 establece nota mínima de aprobación de 6.0 y CUM mínimo exigible de 7.0.",
    diff: "intermedia" as DifficultyLevel,
  };

  const questions: PortalQuestion[] = [
    {
      id: `q-${subject.code.toLowerCase()}-1`,
      subjectId: subject.correlative,
      topicId: chapter.slug,
      stem: q1Spec.stem,
      options: q1Spec.options,
      correctOption: q1Spec.correct,
      explanation: q1Spec.explanation,
      difficulty: q1Spec.diff,
      cognitiveLevel: "comprender",
      source: reference.apa_formatted,
      reviewStatus: "borrador_ia",
      author: "Equipo Académico UES",
      createdAt: CREATED_AT,
    },
    {
      id: `q-${subject.code.toLowerCase()}-2`,
      subjectId: subject.correlative,
      topicId: chapter.slug,
      stem: q2Spec.stem,
      options: q2Spec.options,
      correctOption: q2Spec.correct,
      explanation: q2Spec.explanation,
      difficulty: q2Spec.diff,
      cognitiveLevel: "aplicar",
      source: "Malla Curricular Oficial D00101 2025, UES",
      reviewStatus: "borrador_ia",
      author: "Equipo Académico UES",
      createdAt: CREATED_AT,
    },
  ];

  const cSpecs = spec?.cards ?? [
    {
      type: "basica" as FlashcardType,
      front: `¿Cuántas Unidades Valorativas (UV) tiene ${subject.name} (${subject.code}) y en qué ciclo se cursa?`,
      back: `${subject.uv} UV, Ciclo ${subject.cycleLabel ?? subject.cycle} (Año ${subject.year}).`,
      diff: "basica" as DifficultyLevel,
    },
    {
      type: "definicion" as FlashcardType,
      front: `Menciona el enfoque académico principal de ${subject.name} (${subject.code}).`,
      back: focus,
      diff: "intermedia" as DifficultyLevel,
    },
  ];

  const flashcards: Flashcard[] = cSpecs.map((c, idx) => ({
    id: `fc-${subject.code.toLowerCase()}-${idx + 1}`,
    subjectId: subject.correlative,
    topicId: chapter.slug,
    type: c.type,
    front: c.front,
    back: c.back,
    imageUrl: c.type === "imagen" ? figure.file_url : undefined,
    tags: [subject.code, `ciclo-${subject.cycle}`],
    difficulty: c.diff,
    source: reference.apa_formatted,
    review_status: "borrador_ia",
    created_at: CREATED_AT,
    algorithm: "sm2",
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    dueDate: CREATED_AT,
    lapses: 0,
    state: "new",
  }));

  const gSpecs = spec?.glossary ?? [
    {
      term: `Competencia nuclear de ${subject.code}`,
      def: `Conjunto integrado de conocimientos, habilidades y actitudes esperadas al aprobar ${subject.name}.`,
      syn: [`Objetivo central de ${subject.name}`],
      abbr: [subject.code],
    },
    {
      term: `Unidad Valorativa (${subject.code})`,
      def: `Medida académica oficial del esfuerzo de estudio asignado a ${subject.name}: ${subject.uv} UV en el plan D00101 2025.`,
      syn: ["Crédito académico UES"],
      abbr: ["UV"],
    },
  ];

  const glossary: GlossaryTerm[] = gSpecs.map((g, idx) => ({
    id: `gl-${subject.code.toLowerCase()}-${idx + 1}`,
    subjectId: subject.correlative,
    term: g.term,
    definition: g.def,
    synonyms: g.syn,
    abbreviations: g.abbr ?? [],
    topicId: chapter.slug,
    referenceId: refId,
    reviewStatus: "borrador_ia",
    createdAt: CREATED_AT,
  }));

  return {
    chapter,
    reference,
    citation,
    figure,
    questions,
    flashcards,
    glossary,
  };
}

const builtSeeds = UES_SUBJECTS.map(buildSubjectSeed);

export const UES_SAMPLE_CHAPTERS: TheoryChapter[] = builtSeeds.map((s) => s.chapter);
export const UES_SAMPLE_REFERENCES: Reference[] = builtSeeds.map((s) => s.reference);
export const UES_SAMPLE_CITATIONS: Citation[] = builtSeeds.map((s) => s.citation);
export const UES_SAMPLE_FIGURES: Figure[] = builtSeeds.map((s) => s.figure);
export const UES_SAMPLE_QUESTIONS: PortalQuestion[] = builtSeeds.flatMap((s) => s.questions);
export const UES_SAMPLE_FLASHCARDS: Flashcard[] = builtSeeds.flatMap((s) => s.flashcards);
export const UES_SAMPLE_GLOSSARY: GlossaryTerm[] = builtSeeds.flatMap((s) => s.glossary);
