import { CAREER_STAGES, MED8ES_STUDY_PLAN } from "@/data/med8es-pensum";
import type { CareerStageId, Subject, SubjectStatus } from "@/types/portal";

export interface DagValidationResult {
  valid: boolean;
  errors: string[];
}

export interface UvProgressSummary {
  earnedUv: number;
  inProgressUv: number;
  remainingUv: number;
  totalUv: number;
  approvedSubjects: number;
  inProgressSubjects: number;
  blockedSubjects: number;
  totalSubjects: number;
  completionPercentage: number;
}

export interface CumSummary {
  cum: number;
  gradedUv: number;
  gradedSubjectsCount: number;
  meetsMinCum: boolean;
  passingCount: number;
  failingCount: number;
  minPassingGrade: number;
  minCum: number;
}

export interface CycleProgressSummary {
  cycle: number;
  totalSubjects: number;
  approvedSubjects: number;
  earnedUv: number;
  totalUv: number;
  completionPercentage: number;
}

export interface StageProgressSummary {
  id: CareerStageId;
  name: string;
  years: number[];
  totalSubjects: number;
  approvedSubjects: number;
  earnedUv: number;
  totalUv: number;
  completionPercentage: number;
  unlocked: boolean;
}

/**
 * Validates that the subject prerequisite graph is a valid DAG with
 * unique correlatives/codes and no missing or cyclic dependencies.
 */
export function validatePrerequisiteDag(subjects: Subject[]): DagValidationResult {
  const errors: string[] = [];
  const byId = new Map<number, Subject>();
  const seenCodes = new Set<string>();

  for (const subject of subjects) {
    if (byId.has(subject.correlative)) {
      errors.push(`Correlativo duplicado: ${subject.correlative}`);
    } else {
      byId.set(subject.correlative, subject);
    }

    if (seenCodes.has(subject.code)) {
      errors.push(`Código de asignatura duplicado: ${subject.code}`);
    } else {
      seenCodes.add(subject.code);
    }
  }

  for (const subject of subjects) {
    for (const prereqId of subject.prerequisites) {
      if (prereqId === subject.correlative) {
        errors.push(
          `La asignatura ${subject.code} (#${subject.correlative}) no puede ser prerrequisito de sí misma.`
        );
      } else if (!byId.has(prereqId)) {
        errors.push(
          `La asignatura ${subject.code} (#${subject.correlative}) referencia un prerrequisito inexistente: #${prereqId}.`
        );
      }
    }
  }

  // Cycle detection via 3-color DFS (0 = unvisited, 1 = visiting, 2 = visited)
  const color = new Map<number, 0 | 1 | 2>();
  for (const subject of subjects) {
    color.set(subject.correlative, 0);
  }

  function hasCycle(nodeId: number): boolean {
    const state = color.get(nodeId) ?? 0;
    if (state === 1) return true;
    if (state === 2) return false;

    color.set(nodeId, 1);
    const subj = byId.get(nodeId);
    if (subj) {
      for (const prereqId of subj.prerequisites) {
        if (byId.has(prereqId) && hasCycle(prereqId)) {
          return true;
        }
      }
    }
    color.set(nodeId, 2);
    return false;
  }

  for (const subject of subjects) {
    if ((color.get(subject.correlative) ?? 0) === 0 && hasCycle(subject.correlative)) {
      errors.push(
        `Ciclo detectado en el grafo de prerrequisitos involucrando a ${subject.code} (#${subject.correlative}).`
      );
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Returns the prerequisite Subject objects that are NOT yet "aprobada".
 */
export function getBlockingPrerequisites(
  subjectId: number,
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): Subject[] {
  const byId = new Map<number, Subject>(subjects.map((s) => [s.correlative, s]));
  const subject = byId.get(subjectId);
  if (!subject) return [];

  const blocking: Subject[] = [];
  for (const prereqId of subject.prerequisites) {
    if (statuses[prereqId] !== "aprobada") {
      const prereq = byId.get(prereqId);
      if (prereq) {
        blocking.push(prereq);
      }
    }
  }
  return blocking;
}

/**
 * Checks whether all prerequisites of a subject are "aprobada".
 */
export function isSubjectUnlocked(
  subjectId: number,
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): boolean {
  const exists = subjects.some((s) => s.correlative === subjectId);
  if (!exists) return false;
  return getBlockingPrerequisites(subjectId, subjects, statuses).length === 0;
}

/**
 * Recomputes subject statuses enforcing automatic prerequisite locking.
 * Evaluates in Kahn topological order (with correlative tie-breaking) and falls
 * back gracefully to "bloqueada" for any subjects involved in cycles.
 */
export function computeSubjectStatuses(
  subjects: Subject[],
  rawStatuses: Record<number, SubjectStatus>
): Record<number, SubjectStatus> {
  const resolved: Record<number, SubjectStatus> = {};
  const sortedByCorrelative = [...subjects].sort((a, b) => a.correlative - b.correlative);
  const byId = new Map<number, Subject>(sortedByCorrelative.map((s) => [s.correlative, s]));

  const inDegree = new Map<number, number>();
  const dependents = new Map<number, number[]>();

  for (const subject of sortedByCorrelative) {
    inDegree.set(subject.correlative, 0);
    dependents.set(subject.correlative, []);
  }

  for (const subject of sortedByCorrelative) {
    const uniquePrereqs = new Set(subject.prerequisites);
    for (const prereqId of uniquePrereqs) {
      if (byId.has(prereqId)) {
        inDegree.set(subject.correlative, (inDegree.get(subject.correlative) ?? 0) + 1);
        dependents.get(prereqId)?.push(subject.correlative);
      }
    }
  }

  const queue: number[] = [];
  for (const subject of sortedByCorrelative) {
    if ((inDegree.get(subject.correlative) ?? 0) === 0) {
      queue.push(subject.correlative);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const currentId = queue[head++];
    if (currentId === undefined) continue;
    const subject = byId.get(currentId);
    if (!subject) continue;

    const allPrereqsApproved = subject.prerequisites.every(
      (prereqId) => resolved[prereqId] === "aprobada"
    );

    if (!allPrereqsApproved) {
      resolved[subject.correlative] = "bloqueada";
    } else {
      const current = rawStatuses[subject.correlative];
      resolved[subject.correlative] = !current || current === "bloqueada" ? "no_iniciada" : current;
    }

    for (const depId of dependents.get(currentId) ?? []) {
      const nextDegree = (inDegree.get(depId) ?? 0) - 1;
      inDegree.set(depId, nextDegree);
      if (nextDegree === 0) {
        queue.push(depId);
      }
    }
  }

  // Graceful fallback for any nodes remaining in a cycle
  for (const subject of sortedByCorrelative) {
    if (!(subject.correlative in resolved)) {
      resolved[subject.correlative] = "bloqueada";
    }
  }

  return resolved;
}

/**
 * Calculates earned, in-progress, and remaining UV and subject counts.
 */
export function calculateUvProgress(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): UvProgressSummary {
  let earnedUv = 0;
  let inProgressUv = 0;
  let totalUv = 0;
  let approvedSubjects = 0;
  let inProgressSubjects = 0;
  let blockedSubjects = 0;

  for (const subject of subjects) {
    totalUv += subject.uv;
    const status = statuses[subject.correlative] ?? "no_iniciada";
    if (status === "aprobada") {
      earnedUv += subject.uv;
      approvedSubjects += 1;
    } else if (status === "en_curso") {
      inProgressUv += subject.uv;
      inProgressSubjects += 1;
    } else if (status === "bloqueada") {
      blockedSubjects += 1;
    }
  }

  const remainingUv = Math.max(0, totalUv - earnedUv);
  const completionPercentage =
    totalUv > 0 ? Math.round((earnedUv / totalUv) * 10000) / 100 : 0;

  return {
    earnedUv,
    inProgressUv,
    remainingUv,
    totalUv,
    approvedSubjects,
    inProgressSubjects,
    blockedSubjects,
    totalSubjects: subjects.length,
    completionPercentage,
  };
}

/**
 * Calculates the weighted CUM (Coeficiente de Unidades de Mérito) by UV.
 * Compares against minimum passing grade (6.0) and minimum CUM (7.0).
 * Excludes any subject whose current status is "bloqueada".
 */
export function calculateCum(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>,
  grades: Record<number, number>,
  minPassingGrade: number = MED8ES_STUDY_PLAN.minPassingGrade,
  minCum: number = MED8ES_STUDY_PLAN.minCum
): CumSummary {
  let totalMeritUnits = 0;
  let gradedUv = 0;
  let gradedSubjectsCount = 0;
  let passingCount = 0;
  let failingCount = 0;

  for (const subject of subjects) {
    if (statuses[subject.correlative] === "bloqueada") {
      continue;
    }

    const grade = grades[subject.correlative];
    if (typeof grade !== "number" || !Number.isFinite(grade)) {
      continue;
    }

    const clampedGrade = Math.max(0, Math.min(10, grade));
    totalMeritUnits += clampedGrade * subject.uv;
    gradedUv += subject.uv;
    gradedSubjectsCount += 1;

    if (clampedGrade >= minPassingGrade) {
      passingCount += 1;
    } else {
      failingCount += 1;
    }
  }

  const cum = gradedUv > 0 ? Math.round((totalMeritUnits / gradedUv) * 100) / 100 : 0;
  const meetsMinCum = gradedUv > 0 && cum >= minCum;

  return {
    cum,
    gradedUv,
    gradedSubjectsCount,
    meetsMinCum,
    passingCount,
    failingCount,
    minPassingGrade,
    minCum,
  };
}

/**
 * Calculates progress grouped by cycle (1..13/14).
 */
export function calculateCycleProgress(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): CycleProgressSummary[] {
  const map = new Map<number, { total: number; approved: number; earnedUv: number; totalUv: number }>();

  for (const subject of subjects) {
    const entry = map.get(subject.cycle) ?? {
      total: 0,
      approved: 0,
      earnedUv: 0,
      totalUv: 0,
    };
    entry.total += 1;
    entry.totalUv += subject.uv;
    if (statuses[subject.correlative] === "aprobada") {
      entry.approved += 1;
      entry.earnedUv += subject.uv;
    }
    map.set(subject.cycle, entry);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .map(([cycle, data]) => ({
      cycle,
      totalSubjects: data.total,
      approvedSubjects: data.approved,
      earnedUv: data.earnedUv,
      totalUv: data.totalUv,
      completionPercentage:
        data.totalUv > 0 ? Math.round((data.earnedUv / data.totalUv) * 10000) / 100 : 0,
    }));
}

/**
 * Checks whether the Internado Rotatorio (subjects 50-55, Ciclos XIII-XIV) is unlocked.
 * Requires all prerequisites of Internado subjects (46, 47, 48, 49) to be "aprobada".
 */
export function isInternadoUnlocked(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): boolean {
  const internadoSubjects = subjects.filter((s) => s.isInternado || s.correlative >= 50);
  if (internadoSubjects.length === 0) return false;

  return internadoSubjects.every((subject) =>
    subject.prerequisites.every((prereqId) => statuses[prereqId] === "aprobada")
  );
}

/**
 * Checks whether Year 8 "Servicio social" is unlocked.
 * Requires all Internado Rotatorio subjects (#50-#55) to be "aprobada".
 */
export function isServicioSocialUnlocked(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): boolean {
  const internadoSubjects = subjects.filter((s) => s.isInternado || s.correlative >= 50);
  if (internadoSubjects.length === 0) return false;

  return internadoSubjects.every((subject) => statuses[subject.correlative] === "aprobada");
}

/**
 * Calculates progress grouped by the 4 career stages:
 * Preclínica (Y1-3), Externado (Y4-6), Internado (Y7), Servicio social (Y8).
 */
export function calculateStageProgress(
  subjects: Subject[],
  statuses: Record<number, SubjectStatus>
): StageProgressSummary[] {
  const internadoUnlocked = isInternadoUnlocked(subjects, statuses);
  const servicioSocialUnlocked = isServicioSocialUnlocked(subjects, statuses);

  return CAREER_STAGES.map((stage) => {
    if (stage.id === "servicio_social") {
      return {
        id: stage.id,
        name: stage.name,
        years: stage.years,
        totalSubjects: 0,
        approvedSubjects: 0,
        earnedUv: 0,
        totalUv: 0,
        completionPercentage: 0,
        unlocked: servicioSocialUnlocked,
      };
    }

    const stageSubjects = subjects.filter((s) => stage.years.includes(s.year));
    const totalSubjects = stageSubjects.length;
    const approvedSubjects = stageSubjects.filter(
      (s) => statuses[s.correlative] === "aprobada"
    ).length;
    const totalUv = stageSubjects.reduce((sum, s) => sum + s.uv, 0);
    const earnedUv = stageSubjects
      .filter((s) => statuses[s.correlative] === "aprobada")
      .reduce((sum, s) => sum + s.uv, 0);

    let unlocked = true;
    if (stage.id === "externado") {
      unlocked = stageSubjects.some((s) => statuses[s.correlative] !== "bloqueada");
    } else if (stage.id === "internado") {
      unlocked = internadoUnlocked;
    }

    return {
      id: stage.id,
      name: stage.name,
      years: stage.years,
      totalSubjects,
      approvedSubjects,
      earnedUv,
      totalUv,
      completionPercentage:
        totalUv > 0 ? Math.round((earnedUv / totalUv) * 10000) / 100 : 0,
      unlocked,
    };
  });
}
