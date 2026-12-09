import { afterEach, describe, expect, it } from "vitest";
import { UES_SUBJECTS } from "@/data/ues-pensum";
import {
  calculateCum,
  calculateCycleProgress,
  calculateUvProgress,
  computeSubjectStatuses,
  getBlockingPrerequisites,
  isInternadoUnlocked,
  isSubjectUnlocked,
  validatePrerequisiteDag,
} from "@/lib/portal/prerequisites";
import { getInternadoSimulatorPath } from "@/lib/routes";
import type { Subject, SubjectStatus } from "@/types/portal";

describe("Prerequisite Engine, UV/CUM Calculator & Internado Route Helper", () => {
  const originalEnvPath = process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;

  afterEach(() => {
    if (originalEnvPath === undefined) {
      delete process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;
    } else {
      process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH = originalEnvPath;
    }
  });

  it("locks subjects with unapproved prerequisites and unlocks Cycle I by default", () => {
    const statuses = computeSubjectStatuses(UES_SUBJECTS, {});

    // Subjects 1..4 have no prerequisites (Bachiller) -> unlocked ("no_iniciada")
    expect(statuses[1]).toBe("no_iniciada");
    expect(statuses[2]).toBe("no_iniciada");
    expect(statuses[3]).toBe("no_iniciada");
    expect(statuses[4]).toBe("no_iniciada");

    // Subject 5 (BIO7101) requires 1 and 2 -> locked
    expect(statuses[5]).toBe("bloqueada");
    expect(isSubjectUnlocked(5, UES_SUBJECTS, statuses)).toBe(false);
    expect(getBlockingPrerequisites(5, UES_SUBJECTS, statuses).map((s) => s.correlative)).toEqual([
      1, 2,
    ]);
  });

  it("unlocks downstream subject only when ALL prerequisites are aprobada", () => {
    const partial = computeSubjectStatuses(UES_SUBJECTS, {
      1: "aprobada",
      2: "en_curso",
    });
    expect(partial[5]).toBe("bloqueada");

    const bothApproved = computeSubjectStatuses(UES_SUBJECTS, {
      1: "aprobada",
      2: "aprobada",
    });
    expect(bothApproved[5]).toBe("no_iniciada");
    expect(isSubjectUnlocked(5, UES_SUBJECTS, bothApproved)).toBe(true);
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
    const resolved = computeSubjectStatuses(UES_SUBJECTS, raw);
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

  it("calculates earned, in-progress, and remaining UV accurately", () => {
    const statuses = computeSubjectStatuses(UES_SUBJECTS, {
      1: "aprobada", // 4 UV
      2: "aprobada", // 4 UV
      3: "en_curso", // 5 UV
    });
    const uv = calculateUvProgress(UES_SUBJECTS, statuses);
    expect(uv.earnedUv).toBe(8);
    expect(uv.inProgressUv).toBe(5);
    expect(uv.totalUv).toBe(306);
    expect(uv.remainingUv).toBe(298);
    expect(uv.approvedSubjects).toBe(2);
    expect(uv.inProgressSubjects).toBe(1);
  });

  it("calculates weighted CUM by UV and compares against min grade 6.0 and min CUM 7.0", () => {
    const statuses = computeSubjectStatuses(UES_SUBJECTS, {
      1: "aprobada", // 4 UV
      2: "aprobada", // 4 UV
      3: "aprobada", // 5 UV
    });
    const grades: Record<number, number> = {
      1: 8.0, // 32
      2: 7.0, // 28
      3: 6.0, // 30 -> sum = 90 / 13 = 6.92
    };
    const cumLow = calculateCum(UES_SUBJECTS, statuses, grades);
    expect(cumLow.gradedUv).toBe(13);
    expect(cumLow.cum).toBe(6.92);
    expect(cumLow.meetsMinCum).toBe(false);
    expect(cumLow.passingCount).toBe(3);
    expect(cumLow.failingCount).toBe(0);

    const cumHigh = calculateCum(UES_SUBJECTS, statuses, {
      1: 8.5, // 34
      2: 8.0, // 32
      3: 7.5, // 37.5 -> sum = 103.5 / 13 = 7.96
    });
    expect(cumHigh.cum).toBe(7.96);
    expect(cumHigh.meetsMinCum).toBe(true);
  });

  it("checks Internado Rotatorio unlock when subjects 46-49 are aprobada", () => {
    const partialRaw: Record<number, SubjectStatus> = {};
    for (let i = 1; i <= 48; i++) {
      partialRaw[i] = "aprobada";
    }
    const partialResolved = computeSubjectStatuses(UES_SUBJECTS, partialRaw);
    expect(isInternadoUnlocked(UES_SUBJECTS, partialResolved)).toBe(false);
    expect(partialResolved[50]).toBe("bloqueada");

    const fullRaw = { ...partialRaw, 49: "aprobada" as const };
    const fullResolved = computeSubjectStatuses(UES_SUBJECTS, fullRaw);
    expect(isInternadoUnlocked(UES_SUBJECTS, fullResolved)).toBe(true);
    expect(fullResolved[50]).toBe("no_iniciada");
    expect(fullResolved[55]).toBe("no_iniciada");

    const cycles = calculateCycleProgress(UES_SUBJECTS, fullResolved);
    expect(cycles.length).toBeGreaterThanOrEqual(13);
  });

  it("resolves getInternadoSimulatorPath() from env var with '/simulador' fallback", () => {
    delete process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH;
    expect(getInternadoSimulatorPath()).toBe("/simulador");

    process.env.NEXT_PUBLIC_INTERNADO_SIMULATOR_PATH = "/custom-simulador";
    expect(getInternadoSimulatorPath()).toBe("/custom-simulador");
  });

  it("excludes bloqueada subjects from calculateCum even when stale grades exist", () => {
    const directLockedCum = calculateCum(
      UES_SUBJECTS,
      { 50: "bloqueada" },
      { 50: 9.0 }
    );
    expect(directLockedCum.gradedSubjectsCount).toBe(0);
    expect(directLockedCum.gradedUv).toBe(0);
    expect(directLockedCum.cum).toBe(0);
    expect(directLockedCum.passingCount).toBe(0);
    expect(directLockedCum.failingCount).toBe(0);
    expect(directLockedCum.meetsMinCum).toBe(false);

    // Subject 5 (4 UV) depends on 1 (4 UV) and 2 (4 UV).
    // Revoking #1 re-locks #5 to "bloqueada" and must exclude #5's stale grade from CUM.
    const statusesAfterRevoke = computeSubjectStatuses(UES_SUBJECTS, {
      1: "no_iniciada",
      2: "aprobada",
      5: "aprobada",
    });
    expect(statusesAfterRevoke[5]).toBe("bloqueada");

    const cumAfterRevoke = calculateCum(UES_SUBJECTS, statusesAfterRevoke, {
      2: 8.0,
      5: 5.0, // stale failing grade on now-locked subject
    });
    expect(cumAfterRevoke.gradedSubjectsCount).toBe(1);
    expect(cumAfterRevoke.gradedUv).toBe(4);
    expect(cumAfterRevoke.cum).toBe(8.0);
    expect(cumAfterRevoke.passingCount).toBe(1);
    expect(cumAfterRevoke.failingCount).toBe(0);
    expect(cumAfterRevoke.meetsMinCum).toBe(true);
  });

  it("returns false for unrecognized subjectId in isSubjectUnlocked", () => {
    const statuses = computeSubjectStatuses(UES_SUBJECTS, {});
    expect(isSubjectUnlocked(999, UES_SUBJECTS, statuses)).toBe(false);
    expect(isSubjectUnlocked(-1, UES_SUBJECTS, statuses)).toBe(false);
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
});
