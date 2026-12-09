import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateCaseGraph,
  validateDataDirectory,
  validateMcqList,
} from "../../scripts/validate-data";
import type { ClinicalCase, MCQ } from "@/types/medical";

function makeValidMcq(idx: number): MCQ {
  return {
    id: `mi-hta-${idx}`,
    topicId: "mi-hta",
    areaId: "medicina-interna",
    subtopic: "Tratamiento",
    difficulty: "basico",
    stem: `Paciente de ${40 + idx} años con hipertensión arterial primaria estadio 2 en consulta ${idx}.`,
    options: [
      { id: "a", text: `Enalapril 10 mg VO c/12h (${idx})` },
      { id: "b", text: `Propranolol 10 mg VO PRN (${idx})` },
      { id: "c", text: `Furosemida 80 mg IV dosis única (${idx})` },
      { id: "d", text: `Digoxina 0.25 mg VO c/24h (${idx})` },
      { id: "e", text: `Atropina 0.5 mg IV (${idx})` },
      { id: "f", text: `Adrenalina 1 mg IM (${idx})` },
    ],
    correctOptionId: "a",
    explanation: "IECA de primera línea en hipertensión no complicada.",
    reference: "Harrison 21ª Ed., Cap. 277",
  };
}

describe("Data Validator (scripts/validate-data.ts)", () => {
  it("validates public/data/manifest.json in --allow-partial mode", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const result = validateDataDirectory(publicDir, { allowPartial: true });
    expect(result.ok).toBe(true);
    expect(result.checkedTopics).toBe(25);
    expect(result.errors).toHaveLength(0);
  }, 15_000);

  it("rejects MCQs with fewer than 6 options", () => {
    const badMcq = makeValidMcq(1);
    const broken = { ...badMcq, options: badMcq.options.slice(0, 5) };
    const errors = validateMcqList([broken], "mi-hta", 1);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("rejects MCQs with positional/referential options", () => {
    const badMcq = makeValidMcq(1);
    badMcq.options[5] = { id: "f", text: "Todas las anteriores son correctas" };
    const errors = validateMcqList([badMcq], "mi-hta", 1);
    expect(errors.some((e) => e.includes("positional/referential"))).toBe(true);

    const badMcq2 = makeValidMcq(2);
    badMcq2.options[4] = { id: "e", text: "A y B son correctas" };
    const errors2 = validateMcqList([badMcq2], "mi-hta", 1);
    expect(errors2.some((e) => e.includes("positional/referential"))).toBe(true);
  });

  it("rejects duplicate normalized stems", () => {
    const q1 = makeValidMcq(1);
    const q2 = {
      ...makeValidMcq(2),
      stem: q1.stem.toUpperCase() + "   ",
    };
    const errors = validateMcqList([q1, q2], "mi-hta", 2);
    expect(errors.some((e) => e.includes("Duplicate normalized stem"))).toBe(true);
  });

  it("detects dangling nextNodeId and cycles in ClinicalCase DAG", () => {
    const badCase: ClinicalCase = {
      id: "case-bad",
      topicId: "mi-hta",
      areaId: "medicina-interna",
      title: "Caso inválido",
      difficulty: "basico",
      setting: "Emergencia",
      patientProfile: { age: 50, sex: "M", context: "HTA" },
      initialPresentation: "Cefalea intensa",
      initialVitals: {
        pa: "190/110 mmHg",
        fc: 95,
        fr: 20,
        temp: 36.8,
        spo2: 97,
        statusLabel: "Alerta",
        statusSeverity: "alerta",
      },
      startNodeId: "n1",
      nodes: {
        n1: {
          id: "n1",
          stageTitle: "Paso 1",
          prompt: "Decisión",
          options: [
            {
              id: "o1",
              label: "Ir a nodo inexistente",
              isOptimal: true,
              scoreDelta: 10,
              patientReaction: "Ok",
              vitalsAfter: {
                pa: "140/90 mmHg",
                fc: 80,
                fr: 18,
                temp: 36.7,
                spo2: 98,
                statusLabel: "Estable",
                statusSeverity: "estable",
              },
              clinicalRationale: "Razonamiento",
              nextNodeId: "n999",
            },
            {
              id: "o2",
              label: "Ciclo a n1",
              isOptimal: false,
              scoreDelta: -5,
              patientReaction: "Igual",
              vitalsAfter: {
                pa: "190/110 mmHg",
                fc: 95,
                fr: 20,
                temp: 36.8,
                spo2: 97,
                statusLabel: "Alerta",
                statusSeverity: "alerta",
              },
              clinicalRationale: "Razonamiento",
              nextNodeId: "n1",
            },
          ],
        },
      },
      finalSummary: "Resumen",
      reference: "Harrison 21ª Ed.",
    };

    const errors = validateCaseGraph(badCase);
    expect(errors.some((e) => e.includes("dangling nextNodeId"))).toBe(true);
    expect(errors.some((e) => e.includes("cycle detected"))).toBe(true);
  });
});
