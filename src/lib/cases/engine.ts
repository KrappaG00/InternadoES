import type { ClinicalCase, PatientVitals } from "@/types/medical";

export type VitalDeltaDirection = "up" | "down" | "same";

export interface VitalsDelta {
  pa: VitalDeltaDirection;
  fc: VitalDeltaDirection;
  fr: VitalDeltaDirection;
  temp: VitalDeltaDirection;
  spo2: VitalDeltaDirection;
  glasgow?: VitalDeltaDirection;
}

export interface CaseTimelineEntry {
  step: number;
  nodeId: string;
  stageTitle: string;
  optionId: string;
  optionLabel: string;
  isOptimal: boolean;
  scoreDelta: number;
  patientReaction: string;
  vitalsBefore: PatientVitals;
  vitalsAfter: PatientVitals;
  vitalsDelta: VitalsDelta;
  newFindings?: string;
  clinicalRationale: string;
}

export interface CaseState {
  clinicalCase: ClinicalCase;
  currentNodeId: string | null;
  currentVitals: PatientVitals;
  lastDelta: VitalsDelta | null;
  lastReaction: string | null;
  unlockedFindings: string[];
  timeline: CaseTimelineEntry[];
  score: number;
  isCompleted: boolean;
}

export interface CaseDebrief {
  caseId: string;
  title: string;
  totalSteps: number;
  optimalSteps: number;
  suboptimalSteps: number;
  score: number;
  accuracyPercentage: number;
  finalVitals: PatientVitals;
  timeline: CaseTimelineEntry[];
  finalSummary: string;
  reference: string;
}

export function parseSystolicBp(pa: string): number | null {
  const match = pa.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (!match || !match[1]) return null;
  const systolic = Number.parseFloat(match[1]);
  return Number.isFinite(systolic) ? systolic : null;
}

function compareNumber(prev: number, next: number): VitalDeltaDirection {
  if (next > prev) return "up";
  if (next < prev) return "down";
  return "same";
}

export function computeVitalsDelta(
  prev: PatientVitals,
  next: PatientVitals
): VitalsDelta {
  const prevSys = parseSystolicBp(prev.pa);
  const nextSys = parseSystolicBp(next.pa);
  const pa: VitalDeltaDirection =
    prevSys !== null && nextSys !== null
      ? compareNumber(prevSys, nextSys)
      : "same";

  const delta: VitalsDelta = {
    pa,
    fc: compareNumber(prev.fc, next.fc),
    fr: compareNumber(prev.fr, next.fr),
    temp: compareNumber(prev.temp, next.temp),
    spo2: compareNumber(prev.spo2, next.spo2),
  };

  if (prev.glasgow !== undefined && next.glasgow !== undefined) {
    delta.glasgow = compareNumber(prev.glasgow, next.glasgow);
  }

  return delta;
}

export function startCase(clinicalCase: ClinicalCase): CaseState {
  if (!clinicalCase.nodes[clinicalCase.startNodeId]) {
    throw new Error(
      `Caso ${clinicalCase.id}: startNodeId "${clinicalCase.startNodeId}" no existe.`
    );
  }

  return {
    clinicalCase,
    currentNodeId: clinicalCase.startNodeId,
    currentVitals: { ...clinicalCase.initialVitals },
    lastDelta: null,
    lastReaction: null,
    unlockedFindings: [],
    timeline: [],
    score: 0,
    isCompleted: false,
  };
}

export function applyCaseDecision(
  state: CaseState,
  optionId: string
): CaseState {
  if (state.isCompleted || state.currentNodeId === null) {
    throw new Error(
      `El caso "${state.clinicalCase.id}" ya ha finalizado.`
    );
  }

  const currentNode = state.clinicalCase.nodes[state.currentNodeId];
  if (!currentNode) {
    throw new Error(
      `Nodo clínico "${state.currentNodeId}" no encontrado en el caso "${state.clinicalCase.id}".`
    );
  }

  const chosenOption = currentNode.options.find((opt) => opt.id === optionId);
  if (!chosenOption) {
    throw new Error(
      `Opción "${optionId}" no encontrada en el nodo "${currentNode.id}".`
    );
  }

  if (
    chosenOption.nextNodeId !== null &&
    !state.clinicalCase.nodes[chosenOption.nextNodeId]
  ) {
    throw new Error(
      `Transición inválida: nextNodeId "${chosenOption.nextNodeId}" no existe en el caso "${state.clinicalCase.id}".`
    );
  }

  const vitalsBefore = state.currentVitals;
  const vitalsAfter = { ...chosenOption.vitalsAfter };
  const vitalsDelta = computeVitalsDelta(vitalsBefore, vitalsAfter);

  const entry: CaseTimelineEntry = {
    step: state.timeline.length + 1,
    nodeId: currentNode.id,
    stageTitle: currentNode.stageTitle,
    optionId: chosenOption.id,
    optionLabel: chosenOption.label,
    isOptimal: chosenOption.isOptimal,
    scoreDelta: chosenOption.scoreDelta,
    patientReaction: chosenOption.patientReaction,
    vitalsBefore,
    vitalsAfter,
    vitalsDelta,
    newFindings: chosenOption.newFindings,
    clinicalRationale: chosenOption.clinicalRationale,
  };

  const unlockedFindings = chosenOption.newFindings
    ? [...state.unlockedFindings, chosenOption.newFindings]
    : state.unlockedFindings;

  const isCompleted = chosenOption.nextNodeId === null;

  return {
    clinicalCase: state.clinicalCase,
    currentNodeId: chosenOption.nextNodeId,
    currentVitals: vitalsAfter,
    lastDelta: vitalsDelta,
    lastReaction: chosenOption.patientReaction,
    unlockedFindings,
    timeline: [...state.timeline, entry],
    score: state.score + chosenOption.scoreDelta,
    isCompleted,
  };
}

export function resetCase(clinicalCase: ClinicalCase): CaseState {
  return startCase(clinicalCase);
}

export function getCaseDebrief(state: CaseState): CaseDebrief {
  const totalSteps = state.timeline.length;
  const optimalSteps = state.timeline.filter((t) => t.isOptimal).length;
  const suboptimalSteps = totalSteps - optimalSteps;
  const accuracyPercentage =
    totalSteps > 0 ? Math.round((optimalSteps / totalSteps) * 100) : 0;

  return {
    caseId: state.clinicalCase.id,
    title: state.clinicalCase.title,
    totalSteps,
    optimalSteps,
    suboptimalSteps,
    score: state.score,
    accuracyPercentage,
    finalVitals: state.currentVitals,
    timeline: state.timeline,
    finalSummary: state.clinicalCase.finalSummary,
    reference: state.clinicalCase.reference,
  };
}
