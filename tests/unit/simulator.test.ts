import { describe, expect, it } from "vitest";
import {
  OPTION_LETTERS,
  createExamSession,
  drawNextInfiniteQuestion,
  gradeExamSession,
  shuffleQuestionOptions,
} from "@/lib/simulator/engine";
import type { AreaId, MCQ, TopicId } from "@/types/medical";

function makeMcq(
  index: number,
  topicId: TopicId = "mi-hta",
  areaId: AreaId = "medicina-interna"
): MCQ {
  return {
    id: `${topicId}-${index}`,
    topicId,
    areaId,
    subtopic: "General",
    difficulty: "intermedio",
    stem: `Paciente masculino de ${30 + (index % 40)} años con cuadro clínico número ${index}. ¿Cuál es la conducta indicada?`,
    options: [
      { id: "opt-1", text: `Opción correcta ${index}` },
      { id: "opt-2", text: `Distractor A ${index}` },
      { id: "opt-3", text: `Distractor B ${index}` },
      { id: "opt-4", text: `Distractor C ${index}` },
      { id: "opt-5", text: `Distractor D ${index}` },
      { id: "opt-6", text: `Distractor E ${index}` },
    ],
    correctOptionId: "opt-1",
    explanation: `Explicación clínica detallada para la pregunta ${index}.`,
    reference: "Harrison 21ª Ed., Cap. 277",
  };
}

describe("Simulator Engine", () => {
  it("distributes correct answer uniformly across all 6 positions (A-F) over 10,000 Fisher-Yates runs", () => {
    const baseQuestion = makeMcq(1);
    const counts: Record<string, number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      E: 0,
      F: 0,
    };

    const runs = 10_000;
    for (let i = 0; i < runs; i++) {
      const shuffled = shuffleQuestionOptions(baseQuestion);
      counts[shuffled.correctLetter] = (counts[shuffled.correctLetter] ?? 0) + 1;
    }

    for (const letter of OPTION_LETTERS) {
      const ratio = (counts[letter] ?? 0) / runs;
      // Expected 16.67%; allow +/- 2.0% tolerance
      expect(ratio).toBeGreaterThan(0.146);
      expect(ratio).toBeLessThan(0.187);
    }
  });

  it("supports all preset question counts (10, 25, 50, 100, 200, 500) without duplicate questions", () => {
    const pool = Array.from({ length: 600 }, (_, i) => makeMcq(i + 1));
    const presets = [10, 25, 50, 100, 200, 500] as const;

    for (const count of presets) {
      const session = createExamSession(pool, { count, mode: "examen" });
      expect(session.questions).toHaveLength(count);
      const uniqueIds = new Set(session.questions.map((q) => q.id));
      expect(uniqueIds.size).toBe(count);
      for (const q of session.questions) {
        expect(q.shuffledOptions).toHaveLength(6);
      }
    }
  });

  it("supports Modo Libre with customCount and infinite continuous draw", () => {
    const pool = Array.from({ length: 30 }, (_, i) => makeMcq(i + 1));

    const customSession = createExamSession(pool, {
      count: "libre",
      customCount: 17,
      mode: "estudio",
    });
    expect(customSession.questions).toHaveLength(17);

    const infiniteSession = createExamSession(pool, {
      count: "libre",
      mode: "estudio",
      infinite: true,
    });
    expect(infiniteSession.questions).toHaveLength(1);
    const nextQ = drawNextInfiniteQuestion(infiniteSession);
    expect(nextQ.shuffledOptions).toHaveLength(6);
    expect(OPTION_LETTERS).toContain(nextQ.correctLetter);
  });

  it("grades answers accurately with Salvadoran 0-10 scale and area/topic breakdown", () => {
    const q1 = makeMcq(1, "mi-hta", "medicina-interna");
    const q2 = makeMcq(2, "mi-dm", "medicina-interna");
    const q3 = makeMcq(3, "cir-abdomen", "cirugia");
    const q4 = makeMcq(4, "ped-gea", "pediatria");

    const session = createExamSession([q1, q2, q3, q4], {
      count: 10,
      mode: "examen",
    });

    const answers: Record<string, string> = {
      [q1.id]: "opt-1", // correct
      [q2.id]: "opt-2", // incorrect
      [q3.id]: "opt-1", // correct
      // q4 unanswered
    };

    const result = gradeExamSession(session, answers, 125);
    expect(result.totalQuestions).toBe(4);
    expect(result.answeredCount).toBe(3);
    expect(result.correctCount).toBe(2);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(1);
    expect(result.percentage).toBe(50);
    expect(result.gradeOnTen).toBe(5);
    expect(result.elapsedSeconds).toBe(125);
    expect(result.missedQuestions).toHaveLength(2);
    expect(result.byArea["medicina-interna"]?.correct).toBe(1);
    expect(result.byArea["medicina-interna"]?.total).toBe(2);
    expect(result.byArea["cirugia"]?.percentage).toBe(100);
    expect(result.byTopic["ped-gea"]?.unanswered).toBe(1);
  });

  it("throws when creating a session with an empty question pool", () => {
    expect(() =>
      createExamSession([], { count: 10, mode: "examen" })
    ).toThrowError();
  });
});
