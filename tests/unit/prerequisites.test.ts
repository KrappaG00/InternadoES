import { afterEach, describe, expect, it } from "vitest";
import { MED8ES_SUBJECTS } from "@/data/med8es-pensum";
import {
  calculateStageProgress,
  calculateSubjectProgress,
  computeSubjectStatuses,
  getBlockingPrerequisites,
  isInternadoUnlocked,
  isServicioSocialUnlocked,
  isSubjectUnlocked,
  validatePrerequisiteDag,
} from "@/lib/portal/prerequisites";
import { getInternadoSimulatorPath } from "@/lib/routes";
import type { Subject, SubjectStatus } from "@/types/portal";

describe("Prerequisite Engine, Stage Progress & Internado Route Helper", () => {
  const originalEnvPath = process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;

  afterEach(() => {
    if (originalEnvPath === undefined) {
      delete process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;
    } else {
      process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH = originalEnvPath;
    }
  });

  it("locks subjects with unapproved prerequisites and unlocks Cycle I by default", () => {
    const statuses = computeSubjectStatuses(MED8ES_SUBJECTS, {});

    // Subjects 1..4 have no prerequisites (Bachiller) -> unlocked ("no_iniciada")
    expect(statuses[1]).toBe("no_iniciada");
    expect(statuses[2]).toBe("no_iniciada");
    expect(statuses[3]).toBe("no_iniciada");
    expect(statuses[4]).toBe("no_iniciada");

    // Subject 5 (BIO7101) requires 1 and 2 -> locked
    expect(statuses[5]).toBe("bloqueada");
    expect(isSubjectUnlocked(5, MED8ES_SUBJECTS, statuses)).toBe(false);
    expect(getBlockingPrerequisites(5, MED8ES_SUBJECTS, statuses).map((s) => s.correlative)).toEqual([
      1, 2,
    ]);
  });

  it("unlocks downstream subject only when ALL prerequisites are aprobada", () => {
    const partial = computeSubjectStatuses(MED8ES_SUBJECTS, {
      1: "aprobada",
      2: "en_curso",
    });
    expect(partial[5]).toBe("bloqueada");

    const bothApproved = computeSubjectStatuses(MED8ES_SUBJECTS, {
      1: "aprobada",
      2: "aprobada",
    });
    expect(bothApproved[5]).toBe("no_iniciada");
    expect(isSubjectUnlocked(5, MED8ES_SUBJECTS, bothApproved)).toBe(true);
    // Subject 7 requires 1, 2, 3, 4 -> still locked
    expect(bothApproved[7]).toBe("bloqueada");
  });

  it("cascades locking when an upstream prerequisite is reverted from aprobada", () => {
    const raw: Record<number, SubjectStatus> = {
      1: "no_iniciada",
      2: "aprobada",
      5: "aprobada",
      9: "en_curso",
    };
    const resolved = computeSubjectStatuses(MED8ES_SUBJECTS, raw);
    expect(resolved[5]).toBe("bloqueada");
    expect(resolved[9]).toBe("bloqueada");
  });

  it("detects cycles in invalid prerequisite graphs", () => {
    const cyclic: Subject[] = [
      { correlative: 1, code: "A1", name: "A1", uv: 4, cycle: 1, year: 1, prerequisites: [2] },
      { correlative: 2, code: "A2", name: "A2", uv: 4, cycle: 1, year: 1, prerequisites: [1] },
    ];
    const result = validatePrerequisiteDag(cyclic);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("calculates approved, in-progress, blocked, and not-started subject progress accurately", () => {
    const statuses = computeSubjectStatuses(MED8ES_SUBJECTS, {
      1: "aprobada",
      2: "aprobada",
      3: "en_curso",
    });
    const progress = calculateSubjectProgress(MED8ES_SUBJECTS, statuses);
    expect(progress.approvedSubjects).toBe(2);
    expect(progress.inProgressSubjects).toBe(1);
    expect(progress.totalSubjects).toBe(55);
    expect(progress.completionPercentage).toBeCloseTo((2 / 55) * 100, 1);
  });

  it("checks Internado Rotatorio unlock when subjects 46-49 are aprobada", () => {
    const partialRaw: Record<number, SubjectStatus> = {};
    for (let i = 1; i <= 48; i++) {
      partialRaw[i] = "aprobada";
    }
    const partialResolved = computeSubjectStatuses(MED8ES_SUBJECTS, partialRaw);
    expect(isInternadoUnlocked(MED8ES_SUBJECTS, partialResolved)).toBe(false);
    expect(partialResolved[50]).toBe("bloqueada");

    const fullRaw = { ...partialRaw, 49: "aprobada" as const };
    const fullResolved = computeSubjectStatuses(MED8ES_SUBJECTS, fullRaw);
    expect(isInternadoUnlocked(MED8ES_SUBJECTS, fullResolved)).toBe(true);
    expect(fullResolved[50]).toBe("no_iniciada");
    expect(fullResolved[55]).toBe("no_iniciada");
  });

  it("resolves getInternadoSimulatorPath() from env var with '/simulador' fallback", () => {
    delete process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;
    expect(getInternadoSimulatorPath()).toBe("/simulador");

    process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH = "/custom-simulador";
    expect(getInternadoSimulatorPath()).toBe("/custom-simulador");
  });

  it("returns false for unrecognized subjectId in isSubjectUnlocked", () => {
    const statuses = computeSubjectStatuses(MED8ES_SUBJECTS, {});
    expect(isSubjectUnlocked(999, MED8ES_SUBJECTS, statuses)).toBe(false);
    expect(isSubjectUnlocked(-1, MED8ES_SUBJECTS, statuses)).toBe(false);
  });

  it("evaluates prerequisites in true topological order even when prereq > correlative", () => {
    const outOfOrderSubjects: Subject[] = [
      { correlative: 1, code: "C1", name: "C1", uv: 4, cycle: 1, year: 1, prerequisites: [3] },
      { correlative: 2, code: "C2", name: "C2", uv: 4, cycle: 1, year: 1, prerequisites: [1] },
      { correlative: 3, code: "C3", name: "C3", uv: 4, cycle: 1, year: 1, prerequisites: [] },
    ];

    const unlocked = computeSubjectStatuses(outOfOrderSubjects, {
      3: "aprobada",
      1: "aprobada",
      2: "no_iniciada",
    });
    expect(unlocked[3]).toBe("aprobada");
    expect(unlocked[1]).toBe("aprobada");
    expect(unlocked[2]).toBe("no_iniciada");

    const cascaded = computeSubjectStatuses(outOfOrderSubjects, {
      3: "no_iniciada",
      1: "aprobada",
      2: "aprobada",
    });
    expect(cascaded[3]).toBe("no_iniciada");
    expect(cascaded[1]).toBe("bloqueada");
    expect(cascaded[2]).toBe("bloqueada");

    // Graceful fallback if a cycle exists
    const cyclicSubjects: Subject[] = [
      { correlative: 1, code: "A1", name: "A1", uv: 4, cycle: 1, year: 1, prerequisites: [2] },
      { correlative: 2, code: "A2", name: "A2", uv: 4, cycle: 1, year: 1, prerequisites: [1] },
    ];
    const cyclicStatuses = computeSubjectStatuses(cyclicSubjects, {
      1: "aprobada",
      2: "aprobada",
    });
    expect(cyclicStatuses[1]).toBe("bloqueada");
    expect(cyclicStatuses[2]).toBe("bloqueada");
  });

  it("calculates 4-stage progress and unlocks Year 8 Servicio social only when Internado #50-#55 are aprobada", () => {
    const emptyResolved = computeSubjectStatuses(MED8ES_SUBJECTS, {});
    const initialStages = calculateStageProgress(MED8ES_SUBJECTS, emptyResolved);

    expect(initialStages).toHaveLength(4);
    expect(initialStages.map((s) => s.id)).toEqual([
      "preclinica",
      "externado",
      "internado",
      "servicio_social",
    ]);

    const [preclinica, externado, internado, servicioSocial] = initialStages;
    if (!preclinica || !externado || !internado || !servicioSocial) {
      throw new Error("Expected 4 career stages");
    }

    expect(preclinica.totalSubjects).toBe(24);
    expect(externado.totalSubjects).toBe(25);
    expect(internado.totalSubjects).toBe(6);
    expect(servicioSocial.totalSubjects).toBe(0);
    expect(preclinica.unlocked).toBe(true);
    expect(externado.unlocked).toBe(false);
    expect(internado.unlocked).toBe(false);
    expect(servicioSocial.unlocked).toBe(false);
    expect(isServicioSocialUnlocked(MED8ES_SUBJECTS, emptyResolved)).toBe(false);

    // Approve subjects 1..54 (missing #55) -> Servicio social still locked
    const almostAllRaw: Record<number, SubjectStatus> = {};
    for (let i = 1; i <= 54; i++) {
      almostAllRaw[i] = "aprobada";
    }
    const almostResolved = computeSubjectStatuses(MED8ES_SUBJECTS, almostAllRaw);
    const almostStages = calculateStageProgress(MED8ES_SUBJECTS, almostResolved);
    const almostInternado = almostStages[2];
    const almostServicioSocial = almostStages[3];
    if (!almostInternado || !almostServicioSocial) {
      throw new Error("Expected Internado and Servicio social stages");
    }
    expect(almostInternado.unlocked).toBe(true);
    expect(almostInternado.approvedSubjects).toBe(5);
    expect(almostServicioSocial.unlocked).toBe(false);
    expect(isServicioSocialUnlocked(MED8ES_SUBJECTS, almostResolved)).toBe(false);

    // Approve #55 -> Servicio social unlocked
    const allApprovedResolved = computeSubjectStatuses(MED8ES_SUBJECTS, {
      ...almostAllRaw,
      55: "aprobada",
    });
    const finalStages = calculateStageProgress(MED8ES_SUBJECTS, allApprovedResolved);
    const finalInternado = finalStages[2];
    const finalServicioSocial = finalStages[3];
    if (!finalInternado || !finalServicioSocial) {
      throw new Error("Expected Internado and Servicio social stages");
    }
    expect(finalInternado.approvedSubjects).toBe(6);
    expect(finalInternado.completionPercentage).toBe(100);
    expect(finalServicioSocial.unlocked).toBe(true);
    expect(isServicioSocialUnlocked(MED8ES_SUBJECTS, allApprovedResolved)).toBe(true);
  });
});
