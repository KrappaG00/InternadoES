"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { CAREER_STAGES, getStageForYear } from "@/data/med8es-pensum";
import { usePortal } from "@/lib/portal/store";
import { getInternadoSimulatorPath } from "@/lib/routes";
import {
  OPTION_LETTERS,
  type CareerStageId,
  type DifficultyLevel,
  type OptionLetter,
  type PortalQuestion,
} from "@/types/portal";

type SimulatorMode =
  | "practica_asignatura"
  | "examen_cronometrado"
  | "simulacro_etapa"
  | "casos_ramificados"
  | "osce"
  | "especializados";

type QuestionFormat = "mcq6" | "vf" | "corta" | "mixto";
type FeedbackTiming = "inmediata" | "final";

interface ModeMeta {
  id: SimulatorMode;
  label: string;
  description: string;
}

const SIMULATOR_MODES: ModeMeta[] = [
  {
    id: "practica_asignatura",
    label: "Práctica por asignatura",
    description: "Evalúa cualquiera de las asignaturas de Doctorado en Medicina.",
  },
  {
    id: "examen_cronometrado",
    label: "Examen cronometrado",
    description: "Sesión con temporizador activo y registro de desempeño.",
  },
  {
    id: "simulacro_etapa",
    label: "Simulacro global por etapa",
    description: "Integra preguntas de las asignaturas de una etapa (Preclínica, Externado, Internado).",
  },
  {
    id: "casos_ramificados",
    label: "Casos clínicos ramificados",
    description: "Toma decisiones secuenciales y observa la respuesta del paciente.",
  },
  {
    id: "osce",
    label: "Estación OSCE (rúbrica/checklist)",
    description: "Lista de cotejo estructurada por competencias clínicas.",
  },
  {
    id: "especializados",
    label: "Simuladores especializados",
    description: "Anatomía, Fisiología, Farmacología, ECG/Lab/Gasometría y más.",
  },
];

const SPECIALTY_AREAS = [
  { id: "anatomia", label: "Anatomía", subjectIds: [6, 10, 14] },
  { id: "fisiologia", label: "Fisiología", subjectIds: [11, 15] },
  { id: "farmacologia", label: "Farmacología", subjectIds: [19, 23, 28] },
  { id: "microbiologia", label: "Microbiología", subjectIds: [17, 21] },
  { id: "patologia", label: "Patología", subjectIds: [25, 29] },
  { id: "ecg_lab", label: "ECG / Laboratorio / Gasometría", subjectIds: [1, 5, 33, 46] },
  { id: "semiologia", label: "Semiología", subjectIds: [26, 30, 41] },
  { id: "salud_publica", label: "Salud Pública", subjectIds: [4, 8, 35, 49, 55] },
] as const;

interface VfItem {
  id: string;
  kind: "vf";
  subjectId: number;
  difficulty: DifficultyLevel;
  stem: string;
  correctBoolean: boolean;
  explanation: string;
}

interface ShortItem {
  id: string;
  kind: "corta";
  subjectId: number;
  difficulty: DifficultyLevel;
  stem: string;
  acceptedAnswers: string[];
  canonicalAnswer: string;
  explanation: string;
}

interface McqSessionItem {
  id: string;
  kind: "mcq6";
  subjectId: number;
  difficulty: DifficultyLevel;
  stem: string;
  options: Record<OptionLetter, string>;
  correctOption: OptionLetter;
  explanation: string;
}

type SessionItem = McqSessionItem | VfItem | ShortItem;

const BUILTIN_VF_ITEMS: VfItem[] = [
  {
    id: "vf-1",
    kind: "vf",
    subjectId: 1,
    difficulty: "basica",
    stem: "El rango fisiológico normal del pH arterial humano se sitúa entre 7.35 y 7.45.",
    correctBoolean: true,
    explanation: "Valores inferiores a 7.35 indican acidemia y superiores a 7.45 alcalemia.",
  },
  {
    id: "vf-2",
    kind: "vf",
    subjectId: 11,
    difficulty: "intermedia",
    stem: "La bomba ATPasa Na+/K+ transporta 2 iones Na+ hacia el exterior y 3 iones K+ hacia el interior celular.",
    correctBoolean: false,
    explanation: "Expulsa 3 Na+ e ingresa 2 K+ por cada molécula de ATP hidrolizada.",
  },
  {
    id: "vf-3",
    kind: "vf",
    subjectId: 33,
    difficulty: "intermedia",
    stem: "En la gasometría arterial, una PaCO2 elevada con pH < 7.35 orienta inicialmente a acidosis respiratoria.",
    correctBoolean: true,
    explanation: "La hipercapnia primaria disminuye el pH arterial produciendo acidosis respiratoria.",
  },
  {
    id: "vf-4",
    kind: "vf",
    subjectId: 49,
    difficulty: "basica",
    stem: "La vacunación en población susceptible constituye una medida de prevención terciaria.",
    correctBoolean: false,
    explanation: "La vacunación es prevención primaria (protección específica en el periodo prepatogénico).",
  },
];

const BUILTIN_SHORT_ITEMS: ShortItem[] = [
  {
    id: "short-1",
    kind: "corta",
    subjectId: 1,
    difficulty: "basica",
    stem: "Menciona el principal sistema amortiguador extracelular de la sangre.",
    acceptedAnswers: ["bicarbonato", "hco3", "acido carbonico", "bicarbonato/acido carbonico"],
    canonicalAnswer: "Sistema bicarbonato / ácido carbónico (HCO3-/H2CO3)",
    explanation: "Es el tampón extracelular dominante por su regulación pulmonar y renal.",
  },
  {
    id: "short-2",
    kind: "corta",
    subjectId: 19,
    difficulty: "intermedia",
    stem: "¿Qué parámetro farmacocinético expresa el porcentaje de fármaco administrado que alcanza la circulación sistémica sin cambios?",
    acceptedAnswers: ["biodisponibilidad"],
    canonicalAnswer: "Biodisponibilidad",
    explanation: "La biodisponibilidad (F) es 100% por vía intravenosa y menor por vía oral debido al efecto de primer paso.",
  },
  {
    id: "short-3",
    kind: "corta",
    subjectId: 26,
    difficulty: "basica",
    stem: "¿Cómo se denomina el signo semiológico de dolor a la descompresión brusca en fosa ilíaca derecha?",
    acceptedAnswers: ["blumberg", "signo de blumberg", "rebote"],
    canonicalAnswer: "Signo de Blumberg (dolor al rebote)",
    explanation: "Sugiere irritación peritoneal localizada, frecuentemente asociada a apendicitis aguda.",
  },
];

interface BranchedStep {
  id: string;
  clinicalState: string;
  vitals: string;
  prompt: string;
  choices: Array<{
    id: string;
    label: string;
    isOptimal: boolean;
    reaction: string;
    nextStepId: string | null;
  }>;
}

interface BranchedCase {
  id: string;
  title: string;
  subjectId: number;
  specialty: string;
  initialStepId: string;
  steps: Record<string, BranchedStep>;
}

const BRANCHED_CASES: BranchedCase[] = [
  {
    id: "case-dka",
    title: "Cetoacidosis diabética y desequilibrio ácido-base",
    subjectId: 33,
    specialty: "Medicina Interna / Gasometría",
    initialStepId: "step-1",
    steps: {
      "step-1": {
        id: "step-1",
        clinicalState:
          "Paciente de 22 años consulta por poliuria, polidipsia, dolor abdominal y respiración profunda rápida (Kussmaul). Glucemia capilar: 420 mg/dL.",
        vitals: "PA 95/60 mmHg · FC 118 lpm · FR 28 rpm · SatO2 98%",
        prompt: "¿Cuál es la prioridad terapéutica inicial inmediata?",
        choices: [
          {
            id: "c1",
            label: "Iniciar reanimación hídrica con solución salina isotónica (NaCl 0.9%) y solicitar electrolitos/gasometría.",
            isOptimal: true,
            reaction: "La perfusión tisular mejora (PA 105/68 mmHg). Gasometría: pH 7.14, HCO3- 10 mEq/L, K+ 3.1 mEq/L.",
            nextStepId: "step-2",
          },
          {
            id: "c2",
            label: "Administrar bolo inmediato de insulina regular sin conocer el potasio sérico ni hidratar.",
            isOptimal: false,
            reaction: "Riesgo de hipopotasemia severa y arritmia al desplazar K+ al espacio intracelular. Se estabiliza tras iniciar NaCl 0.9% y verificar K+ 3.1 mEq/L.",
            nextStepId: "step-2",
          },
        ],
      },
      "step-2": {
        id: "step-2",
        clinicalState:
          "Con el resultado de K+ sérico en 3.1 mEq/L y pH 7.14 tras la primera hora de hidratación:",
        vitals: "PA 108/70 mmHg · FC 104 lpm · K+ 3.1 mEq/L · pH 7.14",
        prompt: "¿Qué conducta corresponde antes de iniciar la infusión continua de insulina?",
        choices: [
          {
            id: "c3",
            label: "Reponer potasio intravenoso hasta K+ >= 3.3 mEq/L antes de iniciar la infusión de insulina.",
            isOptimal: true,
            reaction: "Conducta segura según guías clínicas: el potasio asciende a 3.8 mEq/L, permitiendo iniciar insulina sin arritmias.",
            nextStepId: null,
          },
          {
            id: "c4",
            label: "Administrar bicarbonato de sodio en bolo rutinario por pH 7.14.",
            isOptimal: false,
            reaction: "El bicarbonato no está indicado rutinariamente con pH >= 6.9 y puede empeorar la hipopotasemia.",
            nextStepId: null,
          },
        ],
      },
    },
  },
  {
    id: "case-anafilaxia",
    title: "Reacción anafiláctica aguda en sala de urgencias",
    subjectId: 19,
    specialty: "Farmacología / Urgencias",
    initialStepId: "step-1",
    steps: {
      "step-1": {
        id: "step-1",
        clinicalState:
          "Paciente de 30 años presenta estridor laríngeo, urticaria generalizada e hipotensión súbita minutos después de recibir antibiótico parenteral.",
        vitals: "PA 78/48 mmHg · FC 130 lpm · FR 30 rpm · SatO2 89%",
        prompt: "¿Cuál es el fármaco y vía de primera línea?",
        choices: [
          {
            id: "a1",
            label: "Adrenalina (epinefrina) 0.3–0.5 mg vía intramuscular en cara anterolateral del muslo.",
            isOptimal: true,
            reaction: "Vasoconstricción alfa-1 y broncodilatación beta-2 rápidas: PA sube a 102/66 mmHg y cede el estridor.",
            nextStepId: null,
          },
          {
            id: "a2",
            label: "Difenhidramina intravenosa como monoterapia inicial.",
            isOptimal: false,
            reaction: "Los antihistamínicos no revierten el broncoespasmo ni el choque distributivo; se requiere adrenalina IM inmediata.",
            nextStepId: null,
          },
        ],
      },
    },
  },
];

interface OsceStation {
  id: string;
  title: string;
  subjectId: number;
  scenario: string;
  items: Array<{ id: string; label: string; points: number }>;
}

const OSCE_STATIONS: OsceStation[] = [
  {
    id: "osce-cardio",
    title: "Estación OSCE 1: Dolor torácico agudo y lectura de ECG",
    subjectId: 33,
    scenario:
      "Varón de 58 años con dolor precordial opresivo de 40 minutos irradiado a brazo izquierdo y diaforesis.",
    items: [
      { id: "o1", label: "Se presenta, verifica identidad del paciente y realiza higiene de manos.", points: 10 },
      { id: "o2", label: "Interroga inicio, localización, irradiación y factores desencadenantes (ALICIA).", points: 20 },
      { id: "o3", label: "Indica monitorización, signos vitales completos y ECG de 12 derivaciones en < 10 min.", points: 25 },
      { id: "o4", label: "Identifica elevación del segmento ST y activa protocolo de reperfusión.", points: 25 },
      { id: "o5", label: "Comunica el diagnóstico preliminar y plan terapéutico con lenguaje claro.", points: 20 },
    ],
  },
  {
    id: "osce-bioseguridad",
    title: "Estación OSCE 2: Asepsia, antisepsia y lavado quirúrgico",
    subjectId: 34,
    scenario:
      "Preparación preoperatoria de campo estéril para procedimiento quirúrgico menor.",
    items: [
      { id: "b1", label: "Retira joyas y verifica integridad del empaque estéril.", points: 20 },
      { id: "b2", label: "Ejecuta lavado de manos clínico/quirúrgico siguiendo los 5 momentos.", points: 25 },
      { id: "b3", label: "Realiza postura de guantes estériles sin contaminar cara externa.", points: 30 },
      { id: "b4", label: "Delimita el campo estéril y aplica antiséptico del centro a la periferia.", points: 25 },
    ],
  },
];

function shuffleMcqOptions(question: PortalQuestion): McqSessionItem {
  const entries = OPTION_LETTERS.map((letter) => ({
    originalLetter: letter,
    text: question.options[letter],
  }));

  // Fisher-Yates shuffle
  for (let i = entries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = entries[i];
    const swapTarget = entries[j];
    if (tmp && swapTarget) {
      entries[i] = swapTarget;
      entries[j] = tmp;
    }
  }

  const randomizedOptions = {} as Record<OptionLetter, string>;
  let newCorrect: OptionLetter = "A";

  OPTION_LETTERS.forEach((letter, idx) => {
    const entry = entries[idx];
    if (!entry) return;
    randomizedOptions[letter] = entry.text;
    if (entry.originalLetter === question.correctOption) {
      newCorrect = letter;
    }
  });

  return {
    id: question.id,
    kind: "mcq6",
    subjectId: question.subjectId,
    difficulty: question.difficulty,
    stem: question.stem,
    options: randomizedOptions,
    correctOption: newCorrect,
    explanation: question.explanation,
  };
}

function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function SimulatorsView() {
  const {
    state,
    recordSimulatorAttempt,
    ensureSubjectLoaded,
    ensureSubjectsLoaded,
  } = usePortal();
  const internadoSimPath = getInternadoSimulatorPath();

  const [mode, setMode] = useState<SimulatorMode>("practica_asignatura");
  const [selectedSubjectId, setSelectedSubjectId] = useState<number>(1);
  const [selectedStage, setSelectedStage] = useState<CareerStageId>("preclinica");
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>("anatomia");
  const [questionFormat, setQuestionFormat] = useState<QuestionFormat>("mixto");
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyLevel | "all">("all");
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [feedbackTiming, setFeedbackTiming] = useState<FeedbackTiming>("inmediata");

  // Active Quiz Session
  const [sessionItems, setSessionItems] = useState<SessionItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sessionActive, setSessionActive] = useState(false);

  // Branched case state
  const [activeCaseId, setActiveCaseId] = useState<string>(BRANCHED_CASES[0]?.id ?? "case-dka");
  const [caseStepId, setCaseStepId] = useState<string | null>(BRANCHED_CASES[0]?.initialStepId ?? "step-1");
  const [caseLog, setCaseLog] = useState<Array<{ choice: string; reaction: string; optimal: boolean }>>([]);

  // OSCE state
  const [activeOsceId, setActiveOsceId] = useState<string>(OSCE_STATIONS[0]?.id ?? "osce-cardio");
  const [osceChecked, setOsceChecked] = useState<Record<string, boolean>>({});
  const [osceSubmitted, setOsceSubmitted] = useState(false);

  useEffect(() => {
    if (mode === "practica_asignatura") {
      void ensureSubjectLoaded(selectedSubjectId);
    } else if (mode === "simulacro_etapa") {
      const stageIds = state.subjects
        .filter((s) => getStageForYear(s.year).id === selectedStage)
        .map((s) => s.correlative);
      void ensureSubjectsLoaded(stageIds);
    } else if (mode === "especializados") {
      const spec = SPECIALTY_AREAS.find((a) => a.id === selectedSpecialtyId);
      if (spec) void ensureSubjectsLoaded(spec.subjectIds);
    }
  }, [
    mode,
    selectedSubjectId,
    selectedStage,
    selectedSpecialtyId,
    state.subjects,
    ensureSubjectLoaded,
    ensureSubjectsLoaded,
  ]);

  useEffect(() => {
    if (!sessionActive || submitted) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionActive, submitted]);

  const subjectMap = useMemo(() => {
    const map = new Map<number, (typeof state.subjects)[number]>();
    for (const s of state.subjects) {
      map.set(s.correlative, s);
    }
    return map;
  }, [state.subjects]);

  const startQuizSession = () => {
    let targetSubjectIds: Set<number>;
    if (mode === "practica_asignatura") {
      targetSubjectIds = new Set([selectedSubjectId]);
    } else if (mode === "simulacro_etapa") {
      targetSubjectIds = new Set(
        state.subjects
          .filter((s) => getStageForYear(s.year).id === selectedStage)
          .map((s) => s.correlative)
      );
    } else if (mode === "especializados") {
      const spec = SPECIALTY_AREAS.find((a) => a.id === selectedSpecialtyId);
      targetSubjectIds = new Set(spec ? spec.subjectIds : [1]);
    } else {
      targetSubjectIds = new Set(state.subjects.map((s) => s.correlative));
    }

    const mcqs: SessionItem[] = state.questions
      .filter((q) => targetSubjectIds.has(q.subjectId))
      .filter((q) => difficultyFilter === "all" || q.difficulty === difficultyFilter)
      .map(shuffleMcqOptions);

    const vfs: SessionItem[] = BUILTIN_VF_ITEMS.filter(
      (v) => difficultyFilter === "all" || v.difficulty === difficultyFilter
    );
    const shorts: SessionItem[] = BUILTIN_SHORT_ITEMS.filter(
      (s) => difficultyFilter === "all" || s.difficulty === difficultyFilter
    );

    let pool: SessionItem[] = [];
    if (questionFormat === "mcq6") pool = mcqs;
    else if (questionFormat === "vf") pool = vfs;
    else if (questionFormat === "corta") pool = shorts;
    else pool = [...mcqs, ...vfs, ...shorts];

    if (pool.length === 0) {
      pool = mcqs.length > 0 ? mcqs : [...vfs, ...shorts];
    }

    // Shuffle question order
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      const target = shuffled[j];
      if (tmp && target) {
        shuffled[i] = target;
        shuffled[j] = tmp;
      }
    }

    const selected = shuffled.slice(0, Math.min(questionCount, shuffled.length));
    setSessionItems(selected);
    setCurrentIdx(0);
    setAnswers({});
    setSubmitted(false);
    setElapsedSeconds(0);
    setSessionActive(true);
  };

  const evaluateItem = (item: SessionItem, userAnswer: string | undefined): boolean => {
    if (!userAnswer) return false;
    if (item.kind === "mcq6") {
      return userAnswer === item.correctOption;
    }
    if (item.kind === "vf") {
      return userAnswer === String(item.correctBoolean);
    }
    const norm = normalizeAnswer(userAnswer);
    return item.acceptedAnswers.some((acc) => norm.includes(normalizeAnswer(acc)));
  };

  const finishQuizSession = () => {
    setSubmitted(true);
    setSessionActive(false);

    if (sessionItems.length === 0) return;

    let correctCount = 0;
    const weakSet = new Set<string>();
    for (const item of sessionItems) {
      if (evaluateItem(item, answers[item.id])) {
        correctCount++;
      } else {
        const subj = subjectMap.get(item.subjectId);
        weakSet.add(subj ? subj.name : `Asignatura #${item.subjectId}`);
      }
    }

    const scorePercentage =
      Math.round((correctCount / sessionItems.length) * 10000) / 100;

    recordSimulatorAttempt({
      id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subjectId: mode === "practica_asignatura" ? selectedSubjectId : undefined,
      stageId: mode === "simulacro_etapa" ? selectedStage : undefined,
      mode,
      totalQuestions: sessionItems.length,
      correctCount,
      scorePercentage,
      durationSeconds: elapsedSeconds,
      weakTopics: Array.from(weakSet),
      completedAt: new Date().toISOString(),
    });
  };

  const currentItem = sessionItems[currentIdx] ?? null;
  const currentAnswer = currentItem ? answers[currentItem.id] : undefined;
  const showItemFeedback =
    currentItem !== null &&
    (submitted || (feedbackTiming === "inmediata" && currentAnswer !== undefined));

  const activeBranchedCase =
    BRANCHED_CASES.find((c) => c.id === activeCaseId) ?? BRANCHED_CASES[0]!;
  const currentBranchedStep = caseStepId
    ? activeBranchedCase.steps[caseStepId] ?? null
    : null;

  const activeOsceStation =
    OSCE_STATIONS.find((s) => s.id === activeOsceId) ?? OSCE_STATIONS[0]!;
  const osceTotalPoints = activeOsceStation.items.reduce((s, i) => s + i.points, 0);
  const osceEarnedPoints = activeOsceStation.items.reduce(
    (s, i) => s + (osceChecked[i.id] ? i.points : 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Medical Disclaimer Banner */}
      <div
        role="note"
        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
      >
        Aviso académico: Material educativo; no sustituye práctica clínica ni
        juicio profesional. Uso exclusivo con fines educativos.
      </div>

      {/* Header + Internado Admission Simulator Link */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="teal">Simuladores Med8ES</Badge>
              <Badge variant="neutral">Opción múltiple (6 opciones A–F)</Badge>
              <Badge variant="recuperacion">V/F · Respuesta corta · Casos · OSCE</Badge>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Simuladores Especializados y Evaluación por Competencias
            </h1>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Practica con preguntas de opción múltiple (6 opciones A–F con orden
              aleatorio), Verdadero/Falso, respuesta corta, casos clínicos
              ramificados y estaciones OSCE.
            </p>
          </div>

          <Link
            href={internadoSimPath}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Simulador de Admisión al Internado →
          </Link>
        </div>
      </section>

      {/* Simulator Mode Selector */}
      <section aria-label="Modos de simulador" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SIMULATOR_MODES.map((m) => {
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setSessionActive(false);
                setSessionItems([]);
                setSubmitted(false);
              }}
              aria-pressed={active}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20 dark:border-teal-500 dark:bg-teal-950/40"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              }`}
            >
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {m.label}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {m.description}
              </p>
            </button>
          );
        })}
      </section>

      {/* Mode 4: Casos clínicos ramificados */}
      {mode === "casos_ramificados" && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Casos clínicos ramificados
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Selecciona una conducta y observa la reacción clínica del paciente.
              </p>
            </div>
            <select
              aria-label="Seleccionar caso clínico ramificado"
              value={activeCaseId}
              onChange={(e) => {
                const next = BRANCHED_CASES.find((c) => c.id === e.target.value) ?? BRANCHED_CASES[0];
                if (!next) return;
                setActiveCaseId(next.id);
                setCaseStepId(next.initialStepId);
                setCaseLog([]);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {BRANCHED_CASES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.specialty})
                </option>
              ))}
            </select>
          </div>

          {currentBranchedStep ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 font-mono text-xs font-bold text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                Signos vitales: {currentBranchedStep.vitals}
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {currentBranchedStep.clinicalState}
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {currentBranchedStep.prompt}
              </p>
              <div className="space-y-2">
                {currentBranchedStep.choices.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      const nextLog = [
                        ...caseLog,
                        { choice: ch.label, reaction: ch.reaction, optimal: ch.isOptimal },
                      ];
                      setCaseLog(nextLog);
                      setCaseStepId(ch.nextStepId);
                      if (ch.nextStepId === null) {
                        const optimalCount = nextLog.filter((l) => l.optimal).length;
                        recordSimulatorAttempt({
                          id: `case-${Date.now()}`,
                          subjectId: activeBranchedCase.subjectId,
                          mode: "casos_ramificados",
                          totalQuestions: nextLog.length,
                          correctCount: optimalCount,
                          scorePercentage: Math.round((optimalCount / nextLog.length) * 100),
                          durationSeconds: 60,
                          weakTopics: optimalCount === nextLog.length ? [] : [activeBranchedCase.specialty],
                          completedAt: new Date().toISOString(),
                        });
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-left text-xs font-semibold text-slate-800 transition hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                Caso clínico finalizado — Evolución registrada
              </p>
              <button
                type="button"
                onClick={() => {
                  setCaseStepId(activeBranchedCase.initialStepId);
                  setCaseLog([]);
                }}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white"
              >
                Reiniciar caso
              </button>
            </div>
          )}

          {caseLog.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Evolución del paciente
              </p>
              {caseLog.map((entry, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 text-xs ${
                    entry.optimal
                      ? "border-emerald-300 bg-emerald-50/60 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                      : "border-amber-300 bg-amber-50/60 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                  }`}
                >
                  <p className="font-bold">Decisión {idx + 1}: {entry.choice}</p>
                  <p className="mt-1">Reacción del paciente: {entry.reaction}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mode 5: Estación OSCE */}
      {mode === "osce" && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Estación OSCE (Rúbrica / Checklist)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {activeOsceStation.scenario}
              </p>
            </div>
            <select
              aria-label="Seleccionar estación OSCE"
              value={activeOsceId}
              onChange={(e) => {
                setActiveOsceId(e.target.value);
                setOsceChecked({});
                setOsceSubmitted(false);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              {OSCE_STATIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <ul className="space-y-2">
            {activeOsceStation.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <label className="flex cursor-pointer items-center gap-3 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <input
                    type="checkbox"
                    checked={Boolean(osceChecked[item.id])}
                    onChange={(e) =>
                      setOsceChecked((prev) => ({
                        ...prev,
                        [item.id]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-teal-700"
                  />
                  <span>{item.label}</span>
                </label>
                <Badge variant="neutral">{item.points} pts</Badge>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              Puntaje checklist: {osceEarnedPoints} / {osceTotalPoints} pts (
              {Math.round((osceEarnedPoints / osceTotalPoints) * 100)}%)
            </p>
            <button
              type="button"
              onClick={() => {
                setOsceSubmitted(true);
                recordSimulatorAttempt({
                  id: `osce-${Date.now()}`,
                  subjectId: activeOsceStation.subjectId,
                  mode: "osce",
                  totalQuestions: activeOsceStation.items.length,
                  correctCount: activeOsceStation.items.filter((i) => osceChecked[i.id]).length,
                  scorePercentage: Math.round((osceEarnedPoints / osceTotalPoints) * 100),
                  durationSeconds: 120,
                  weakTopics: [],
                  completedAt: new Date().toISOString(),
                });
              }}
              className="min-h-10 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              Registrar evaluación OSCE
            </button>
          </div>
          {osceSubmitted && (
            <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Evaluación OSCE registrada en tu historial de progreso.
            </p>
          )}
        </section>
      )}

      {/* Standard / Timed / Cycle / Specialty Quiz Modes */}
      {mode !== "casos_ramificados" && mode !== "osce" && (
        <section className="space-y-5">
          {/* Configuration panel */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5">
            {mode === "practica_asignatura" && (
              <div>
                <label
                  htmlFor="sim-subject"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Asignatura
                </label>
                <select
                  id="sim-subject"
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {state.subjects.map((s) => (
                    <option key={s.correlative} value={s.correlative}>
                      #{s.correlative} {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === "simulacro_etapa" && (
              <div>
                <label
                  htmlFor="sim-cycle"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Etapa
                </label>
                <select
                  id="sim-cycle"
                  value={selectedStage}
                  onChange={(e) => setSelectedStage(e.target.value as CareerStageId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {CAREER_STAGES.filter((st) => st.id !== "servicio_social").map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === "especializados" && (
              <div>
                <label
                  htmlFor="sim-specialty"
                  className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Área especializada
                </label>
                <select
                  id="sim-specialty"
                  value={selectedSpecialtyId}
                  onChange={(e) => setSelectedSpecialtyId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {SPECIALTY_AREAS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="sim-format"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Tipo de preguntas
              </label>
              <select
                id="sim-format"
                value={questionFormat}
                onChange={(e) => setQuestionFormat(e.target.value as QuestionFormat)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="mixto">Mixto (6 opciones, V/F, Respuesta corta)</option>
                <option value="mcq6">Opción múltiple (6 opciones A–F)</option>
                <option value="vf">Verdadero / Falso (V/F)</option>
                <option value="corta">Respuesta corta</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-diff"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Dificultad
              </label>
              <select
                id="sim-diff"
                value={difficultyFilter}
                onChange={(e) =>
                  setDifficultyFilter(e.target.value as DifficultyLevel | "all")
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="all">Todas</option>
                <option value="basica">Básica</option>
                <option value="intermedia">Intermedia</option>
                <option value="avanzada">Avanzada</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-count"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Cantidad de preguntas
              </label>
              <select
                id="sim-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={5}>5 preguntas</option>
                <option value={10}>10 preguntas</option>
                <option value={25}>25 preguntas</option>
                <option value={50}>50 preguntas</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sim-feedback"
                className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Retroalimentación
              </label>
              <select
                id="sim-feedback"
                value={feedbackTiming}
                onChange={(e) => setFeedbackTiming(e.target.value as FeedbackTiming)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="inmediata">Inmediata</option>
                <option value="final">Al finalizar</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={startQuizSession}
                className="min-h-10 w-full rounded-xl bg-teal-700 px-4 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                Iniciar simulador
              </button>
            </div>
          </div>

          {/* Active Question Card */}
          {currentItem && (
            <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="teal">
                    Pregunta {currentIdx + 1} de {sessionItems.length}
                  </Badge>
                  <Badge variant="neutral">
                    {currentItem.kind === "mcq6"
                      ? "Opción múltiple (6 opciones)"
                      : currentItem.kind === "vf"
                        ? "Verdadero / Falso"
                        : "Respuesta corta"}
                  </Badge>
                </div>
                <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tiempo: {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
                </span>
              </div>

              <p className="text-base font-bold text-slate-900 dark:text-white">
                {currentItem.stem}
              </p>

              {currentItem.kind === "mcq6" && (
                <div className="space-y-2">
                  {OPTION_LETTERS.map((letter) => {
                    const selected = currentAnswer === letter;
                    const isCorrect = letter === currentItem.correctOption;
                    let cls =
                      "border-slate-200 bg-white text-slate-800 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
                    if (showItemFeedback) {
                      if (isCorrect) {
                        cls = "border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100";
                      } else if (selected) {
                        cls = "border-red-500 bg-red-50 text-red-950 dark:bg-red-950/50 dark:text-red-100";
                      }
                    } else if (selected) {
                      cls = "border-teal-600 bg-teal-50 text-teal-950 dark:bg-teal-950/50 dark:text-teal-100";
                    }
                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [currentItem.id]: letter,
                          }))
                        }
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition ${cls}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-extrabold text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                          {letter}
                        </span>
                        <span>{currentItem.options[letter]}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentItem.kind === "vf" && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { val: "true", label: "Verdadero" },
                    { val: "false", label: "Falso" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      disabled={submitted}
                      onClick={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          [currentItem.id]: opt.val,
                        }))
                      }
                      className={`min-h-11 rounded-xl border p-3 text-sm font-bold transition ${
                        currentAnswer === opt.val
                          ? "border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/50 dark:text-teal-100"
                          : "border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {currentItem.kind === "corta" && (
                <div>
                  <label
                    htmlFor="sim-short-input"
                    className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Tu respuesta corta:
                  </label>
                  <input
                    id="sim-short-input"
                    type="text"
                    disabled={submitted}
                    value={currentAnswer ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentItem.id]: e.target.value,
                      }))
                    }
                    placeholder="Escribe el concepto o término..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              )}

              {showItemFeedback && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {evaluateItem(currentItem, currentAnswer)
                      ? "Respuesta correcta"
                      : "Respuesta incorrecta"}
                    {currentItem.kind === "corta"
                      ? ` · Respuesta esperada: ${currentItem.canonicalAnswer}`
                      : ""}
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {currentItem.explanation}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
                    className="min-h-10 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold disabled:opacity-40 dark:border-slate-700"
                  >
                    ← Anterior
                  </button>
                  <button
                    type="button"
                    disabled={currentIdx >= sessionItems.length - 1}
                    onClick={() =>
                      setCurrentIdx((p) =>
                        Math.min(sessionItems.length - 1, p + 1)
                      )
                    }
                    className="min-h-10 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold disabled:opacity-40 dark:border-slate-700"
                  >
                    Siguiente →
                  </button>
                </div>

                {!submitted && (
                  <button
                    type="button"
                    onClick={finishQuizSession}
                    className="min-h-10 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    Finalizar y calificar
                  </button>
                )}
              </div>
            </article>
          )}

          {submitted && sessionItems.length > 0 && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 dark:border-teal-800 dark:bg-teal-950/40">
              <h3 className="text-base font-extrabold text-teal-950 dark:text-teal-100">
                Resultado registrado:{" "}
                {sessionItems.filter((i) => evaluateItem(i, answers[i.id])).length} /{" "}
                {sessionItems.length} correctas (
                {Math.round(
                  (sessionItems.filter((i) => evaluateItem(i, answers[i.id])).length /
                    sessionItems.length) *
                    100
                )}
                %)
              </h3>
              <p className="mt-1 text-xs text-teal-900 dark:text-teal-200">
                El intento quedó guardado en tu historial de Progreso y Analítica.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
