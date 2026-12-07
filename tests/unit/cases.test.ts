import { describe, expect, it } from "vitest";
import {
  applyCaseDecision,
  getCaseDebrief,
  resetCase,
  startCase,
} from "@/lib/cases/engine";
import type { ClinicalCase } from "@/types/medical";

const sampleCase: ClinicalCase = {
  id: "case-tg-dengue-01",
  topicId: "tg-dengue",
  areaId: "temas-generales",
  title: "Dengue con signos de alarma en adulto joven",
  difficulty: "intermedio",
  setting: "Emergencia",
  patientProfile: {
    age: 24,
    sex: "M",
    context: "5 días de fiebre, dolor abdominal intenso y vómitos persistentes",
  },
  initialPresentation:
    "Paciente pálido, diaforético, con dolor a la palpación en hipocondrio derecho.",
  initialVitals: {
    pa: "85/55 mmHg",
    fc: 118,
    fr: 24,
    temp: 37.2,
    spo2: 95,
    glasgow: 15,
    statusLabel: "Choque compensado",
    statusSeverity: "alerta",
  },
  startNodeId: "node-1",
  nodes: {
    "node-1": {
      id: "node-1",
      stageTitle: "Estabilización inicial",
      prompt: "¿Cuál es la primera medida terapéutica?",
      options: [
        {
          id: "opt-cristaloides",
          label: "Iniciar carga de cristaloides isotónicos IV (10 mL/kg en 1 h)",
          isOptimal: true,
          scoreDelta: 10,
          patientReaction: "Mejora perfusión periférica y presión arterial.",
          vitalsAfter: {
            pa: "105/70 mmHg",
            fc: 94,
            fr: 20,
            temp: 37.0,
            spo2: 98,
            glasgow: 15,
            statusLabel: "Estabilización hemodinámica",
            statusSeverity: "recuperacion",
          },
          newFindings: "Hematocrito 48% -> 42% tras reposición.",
          clinicalRationale:
            "Según Guías OPS 2015, el dengue con signos de alarma requiere cristaloides isotónicos inmediatos.",
          nextNodeId: "node-2",
        },
        {
          id: "opt-aine",
          label: "Administrar ketorolaco IV y dar alta ambulatoria",
          isOptimal: false,
          scoreDelta: -10,
          patientReaction: "El paciente presenta hipotensión severa y sangrado.",
          vitalsAfter: {
            pa: "70/40 mmHg",
            fc: 136,
            fr: 28,
            temp: 36.5,
            spo2: 90,
            glasgow: 13,
            statusLabel: "Choque descompensado",
            statusSeverity: "critico",
          },
          clinicalRationale:
            "Los AINE están contraindicados en dengue por riesgo de hemorragia.",
          nextNodeId: null,
        },
      ],
    },
    "node-2": {
      id: "node-2",
      stageTitle: "Seguimiento",
      prompt: "Paciente estable tras primera carga. ¿Conducta siguiente?",
      options: [
        {
          id: "opt-reducir",
          label: "Reducir goteo gradualmente según diuresis y hematocrito",
          isOptimal: true,
          scoreDelta: 10,
          patientReaction: "Diuresis > 0.5 mL/kg/h mantenida.",
          vitalsAfter: {
            pa: "115/75 mmHg",
            fc: 82,
            fr: 18,
            temp: 36.8,
            spo2: 99,
            glasgow: 15,
            statusLabel: "Estable",
            statusSeverity: "estable",
          },
          clinicalRationale: "Titulación descendente evita sobrecarga hídrica.",
          nextNodeId: null,
        },
        {
          id: "opt-sobrecarga",
          label: "Mantener bolos rápidos indefinidamente",
          isOptimal: false,
          scoreDelta: -5,
          patientReaction: "Desarrolla crepitantes bibasales.",
          vitalsAfter: {
            pa: "110/70 mmHg",
            fc: 100,
            fr: 26,
            temp: 36.8,
            spo2: 91,
            glasgow: 15,
            statusLabel: "Sobrecarga hídrica",
            statusSeverity: "alerta",
          },
          clinicalRationale: "La fase crítica requiere ajuste dinámico de líquidos.",
          nextNodeId: null,
        },
      ],
    },
  },
  finalSummary: "Manejo oportuno con cristaloides evita progresión a choque irreversible.",
  reference: "Dengue. Guías OPS, 2015.",
};

describe("Clinical Cases Engine", () => {
  it("tracks vitals, directional deltas, unlocked findings, and debrief on optimal path", () => {
    let state = startCase(sampleCase);
    expect(state.isCompleted).toBe(false);
    expect(state.currentNodeId).toBe("node-1");

    state = applyCaseDecision(state, "opt-cristaloides");
    expect(state.isCompleted).toBe(false);
    expect(state.currentNodeId).toBe("node-2");
    expect(state.lastDelta).toEqual({
      pa: "up",
      fc: "down",
      fr: "down",
      temp: "down",
      spo2: "up",
      glasgow: "same",
    });
    expect(state.unlockedFindings).toHaveLength(1);
    expect(state.score).toBe(10);

    state = applyCaseDecision(state, "opt-reducir");
    expect(state.isCompleted).toBe(true);
    expect(state.currentNodeId).toBeNull();
    expect(state.score).toBe(20);

    const debrief = getCaseDebrief(state);
    expect(debrief.totalSteps).toBe(2);
    expect(debrief.optimalSteps).toBe(2);
    expect(debrief.accuracyPercentage).toBe(100);
  });

  it("handles suboptimal termination, throws on post-completion decisions, and resets cleanly", () => {
    let state = startCase(sampleCase);
    state = applyCaseDecision(state, "opt-aine");

    expect(state.isCompleted).toBe(true);
    expect(state.currentVitals.statusSeverity).toBe("critico");
    expect(state.lastDelta?.glasgow).toBe("down");
    expect(() => applyCaseDecision(state, "opt-reducir")).toThrowError();

    const reset = resetCase(sampleCase);
    expect(reset.isCompleted).toBe(false);
    expect(reset.timeline).toHaveLength(0);
    expect(reset.currentVitals.pa).toBe("85/55 mmHg");
  });
});
