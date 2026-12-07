import { describe, expect, it, vi } from "vitest";
import {
  exportSimulatorResultPdf,
  sanitizeMedicalTextForPdf,
} from "@/lib/pdf/exportResult";
import { createExamSession, gradeExamSession } from "@/lib/simulator/engine";
import type { MCQ } from "@/types/medical";

describe("PDF Exporter", () => {
  it("normalizes Unicode medical symbols while preserving Spanish accents", () => {
    const input =
      "PA ≥ 140/90 mmHg, K+ ≤ 3.5 mEq/L → administrar ± 10 mEq; SpO2 ↑, FC ↓. ¿Diagnóstico? ¡Sí, hipertensión!";
    const sanitized = sanitizeMedicalTextForPdf(input);
    expect(sanitized).toContain(">=");
    expect(sanitized).toContain("<=");
    expect(sanitized).toContain("->");
    expect(sanitized).toContain("+/-");
    expect(sanitized).toContain("^");
    expect(sanitized).toContain("v");
    expect(sanitized).toContain("¿Diagnóstico?");
    expect(sanitized).toContain("¡Sí, hipertensión!");
  });

  it("generates a valid PDF Blob client-side with zero network calls", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const mcq: MCQ = {
      id: "mi-hta-1",
      topicId: "mi-hta",
      areaId: "medicina-interna",
      subtopic: "Definición",
      difficulty: "basico",
      stem: "Paciente con PA ≥ 140/90 mmHg en dos tomas separadas.",
      options: [
        { id: "1", text: "Hipertensión arterial estadio 2" },
        { id: "2", text: "Presión arterial normal" },
        { id: "3", text: "Hipotensión ortostática" },
        { id: "4", text: "Choque séptico" },
        { id: "5", text: "Bradicardia sinusal" },
        { id: "6", text: "Hipoglucemia severa" },
      ],
      correctOptionId: "1",
      explanation: "PA ≥ 140/90 mmHg confirma hipertensión estadio 2 según ACC/AHA.",
      reference: "Harrison 21ª Ed., Cap. 277",
    };

    const session = createExamSession([mcq], { count: 10, mode: "examen" });
    const result = gradeExamSession(session, { [mcq.id]: "2" }, 45);

    const blob = await exportSimulatorResultPdf(result, {
      includeMissedDetails: true,
      displayName: "María José Pérez",
      scopeLabel: "Medicina Interna - HTA",
    });

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(500);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
