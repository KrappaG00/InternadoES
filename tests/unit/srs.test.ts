import { describe, expect, it } from "vitest";
import {
  detectDuplicateFlashcards,
  exportFlashcardsCsv,
  exportFlashcardsJson,
  getFlashcardMasteryStatus,
  jaccardSimilarity,
  parseFlashcardsCsv,
  scheduleNextReviewFSRS,
  scheduleNextReviewSM2,
} from "@/lib/portal/srs";
import type { Flashcard } from "@/types/portal";

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: "fc-test-1",
    subjectId: 1,
    type: "basica",
    front: "¿Cuál es el pH arterial normal?",
    back: "7.35 a 7.45",
    tags: ["QUM7101"],
    difficulty: "basica",
    source: "Timberlake (2018)",
    review_status: "validado",
    created_at: "2025-08-15T00:00:00.000Z",
    algorithm: "sm2",
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    dueDate: "2025-08-15T00:00:00.000Z",
    lapses: 0,
    state: "new",
    ...overrides,
  };
}

describe("SM-2, FSRS, Duplicate Detection & CSV/JSON Import-Export", () => {
  it("SM-2 advances intervals (1 -> 6 -> round(I*EF)) and marks dominada at >= 21d & >= 3 reps", () => {
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const c0 = makeCard();
    expect(getFlashcardMasteryStatus(c0)).toBe("nueva");

    const r1 = scheduleNextReviewSM2(c0, 4, t0);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);
    expect(r1.easeFactor).toBe(2.5);
    expect(r1.status).toBe("en_revision");
    expect(r1.nextReviewAt).toBe("2026-01-02T10:00:00.000Z");

    const t1 = new Date(r1.nextReviewAt);
    const r2 = scheduleNextReviewSM2(r1, 5, t1);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(6);
    expect(r2.easeFactor).toBe(2.6);
    expect(r2.status).toBe("en_revision");

    const t2 = new Date(r2.nextReviewAt);
    const r3 = scheduleNextReviewSM2(r2, 5, t2);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBe(16); // round(6 * 2.7) = 16
    expect(r3.status).toBe("en_revision");

    const t3 = new Date(r3.nextReviewAt);
    const r4 = scheduleNextReviewSM2(r3, 5, t3);
    expect(r4.repetitions).toBe(4);
    expect(r4.intervalDays).toBeGreaterThanOrEqual(21);
    expect(r4.status).toBe("dominada");
  });

  it("SM-2 resets repetitions on quality < 3, increments lapses, and clamps easeFactor >= 1.3", () => {
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const c = makeCard({
      easeFactor: 1.35,
      interval: 15,
      repetitions: 3,
      lapses: 1,
      lastReviewedAt: "2025-12-20T10:00:00.000Z",
      state: "review",
    });

    const failed = scheduleNextReviewSM2(c, 0, t0);
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(1);
    expect(failed.lapses).toBe(2);
    expect(failed.easeFactor).toBe(1.3);
    expect(failed.state).toBe("relearning");
    expect(failed.status).toBe("en_revision");
  });

  it("FSRS schedules increasing initial intervals for ratings 1..4 and updates stability/difficulty on review", () => {
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const base = makeCard({ algorithm: "fsrs" });

    const rAgain = scheduleNextReviewFSRS(base, 1, t0);
    const rHard = scheduleNextReviewFSRS(base, 2, t0);
    const rGood = scheduleNextReviewFSRS(base, 3, t0);
    const rEasy = scheduleNextReviewFSRS(base, 4, t0);

    expect(rAgain.stability!).toBeLessThan(rHard.stability!);
    expect(rHard.stability!).toBeLessThan(rGood.stability!);
    expect(rGood.stability!).toBeLessThan(rEasy.stability!);
    expect(rEasy.intervalDays).toBeGreaterThan(rGood.intervalDays);
    expect(rGood.difficultyFsrs!).toBeGreaterThanOrEqual(1);
    expect(rGood.difficultyFsrs!).toBeLessThanOrEqual(10);

    // Subsequent review after 3 days
    const t1 = new Date(t0.getTime() + 3 * 86_400_000);
    const nextGood = scheduleNextReviewFSRS(rGood, 3, t1);
    expect(nextGood.repetitions).toBe(2);
    expect(nextGood.stability!).toBeGreaterThan(rGood.stability!);

    // Lapse on FSRS resets repetitions and increments lapses
    const nextFail = scheduleNextReviewFSRS(nextGood, 1, new Date(t1.getTime() + 5 * 86_400_000));
    expect(nextFail.repetitions).toBe(0);
    expect(nextFail.lapses).toBe(1);
    expect(nextFail.state).toBe("relearning");
  });

  it("FSRS survives 100 consecutive Easy (rating = 4) reviews with bounded intervalDays <= 36500 and no RangeError", () => {
    let current: Flashcard = makeCard({ algorithm: "fsrs" });
    let now = new Date("2026-01-01T10:00:00.000Z");

    for (let i = 0; i < 100; i++) {
      const res = scheduleNextReviewFSRS(current, 4, now);
      expect(Number.isFinite(res.intervalDays)).toBe(true);
      expect(res.intervalDays).toBeGreaterThanOrEqual(1);
      expect(res.intervalDays).toBeLessThanOrEqual(36500);
      expect(Number.isFinite(res.stability)).toBe(true);
      expect(res.stability!).toBeGreaterThanOrEqual(0.1);
      expect(res.stability!).toBeLessThanOrEqual(36500);
      expect(res.difficultyFsrs!).toBeGreaterThanOrEqual(1);
      expect(res.difficultyFsrs!).toBeLessThanOrEqual(10);
      expect(Number.isNaN(new Date(res.nextReviewAt).getTime())).toBe(false);
      current = res;
      now = new Date(res.nextReviewAt);
    }
  });

  it("SM-2 caps intervalDays <= 36500 across 100 consecutive quality = 5 reviews", () => {
    let current: Flashcard = makeCard({ algorithm: "sm2" });
    let now = new Date("2026-01-01T10:00:00.000Z");

    for (let i = 0; i < 100; i++) {
      const res = scheduleNextReviewSM2(current, 5, now);
      expect(res.intervalDays).toBeGreaterThanOrEqual(1);
      expect(res.intervalDays).toBeLessThanOrEqual(36500);
      expect(Number.isNaN(new Date(res.nextReviewAt).getTime())).toBe(false);
      current = res;
      now = new Date(res.nextReviewAt);
    }
  });

  it("FSRS and SM-2 guard against NaN, Infinity, <= 0 stability/difficultyFsrs, and invalid now Date", () => {
    const t0 = new Date("2026-01-01T10:00:00.000Z");
    const nanCard = makeCard({
      algorithm: "fsrs",
      stability: Number.NaN,
      difficultyFsrs: Number.NaN,
      lastReviewedAt: "2025-12-20T10:00:00.000Z",
    });

    const fromNan = scheduleNextReviewFSRS(nanCard, 3, t0);
    expect(Number.isFinite(fromNan.stability)).toBe(true);
    expect(fromNan.stability!).toBeGreaterThanOrEqual(0.1);
    expect(fromNan.stability!).toBeLessThanOrEqual(36500);
    expect(fromNan.difficultyFsrs!).toBeGreaterThanOrEqual(1);
    expect(fromNan.difficultyFsrs!).toBeLessThanOrEqual(10);
    expect(fromNan.intervalDays).toBeGreaterThanOrEqual(1);
    expect(fromNan.intervalDays).toBeLessThanOrEqual(36500);

    const infCard = makeCard({
      algorithm: "fsrs",
      stability: Number.POSITIVE_INFINITY,
      difficultyFsrs: Number.NEGATIVE_INFINITY,
      lastReviewedAt: "2025-12-20T10:00:00.000Z",
    });
    const fromInf = scheduleNextReviewFSRS(infCard, 4, t0);
    expect(Number.isFinite(fromInf.stability)).toBe(true);
    expect(fromInf.stability!).toBeLessThanOrEqual(36500);
    expect(fromInf.difficultyFsrs!).toBeGreaterThanOrEqual(1);
    expect(fromInf.difficultyFsrs!).toBeLessThanOrEqual(10);

    const outOfRangeDiffCard = makeCard({
      algorithm: "fsrs",
      stability: 5,
      difficultyFsrs: 999,
      lastReviewedAt: "2025-12-20T10:00:00.000Z",
    });
    const fromClamped = scheduleNextReviewFSRS(outOfRangeDiffCard, 3, t0);
    expect(fromClamped.difficultyFsrs!).toBeGreaterThanOrEqual(1);
    expect(fromClamped.difficultyFsrs!).toBeLessThanOrEqual(10);
    expect(fromClamped.stability!).toBeGreaterThanOrEqual(0.1);
    expect(fromClamped.stability!).toBeLessThanOrEqual(36500);

    // Invalid Date input should not throw RangeError
    const invalidDate = new Date("not-a-date");
    const fsrsInvalidNow = scheduleNextReviewFSRS(makeCard({ algorithm: "fsrs" }), 3, invalidDate);
    expect(Number.isNaN(new Date(fsrsInvalidNow.nextReviewAt).getTime())).toBe(false);

    const sm2InvalidNow = scheduleNextReviewSM2(
      makeCard({ easeFactor: Number.NaN, interval: Number.POSITIVE_INFINITY, repetitions: Number.NaN }),
      5,
      invalidDate
    );
    expect(sm2InvalidNow.intervalDays).toBeGreaterThanOrEqual(1);
    expect(sm2InvalidNow.intervalDays).toBeLessThanOrEqual(36500);
    expect(Number.isNaN(new Date(sm2InvalidNow.nextReviewAt).getTime())).toBe(false);
  });

  it("detectDuplicateFlashcards catches exact normalized duplicates and >= 0.85 Jaccard similarity", () => {
    const existing = [
      makeCard({
        id: "fc-1",
        front: "¿Cuál es la unidad funcional del riñón?",
        back: "La nefrona",
      }),
    ];

    // Exact normalized match (case, accents, punctuation differ)
    const exact = detectDuplicateFlashcards(existing, {
      front: "cual es la unidad funcional del rinon",
      back: "La nefrona",
    });
    expect(exact.isDuplicate).toBe(true);
    expect(exact.isExactDuplicate).toBe(true);
    expect(exact.similarity).toBe(1);

    // High similarity (>= 0.85 Jaccard)
    const sim = jaccardSimilarity(
      "¿Cuál es la unidad funcional principal del riñón humano?",
      "¿Cuál es la unidad funcional del riñón?"
    );
    expect(sim).toBeLessThan(0.85); // 7/9 = 0.777

    const highSimResult = detectDuplicateFlashcards(existing, {
      front: "¿Cuál es la unidad funcional del riñón?",
      back: "La nefrona renal",
    });
    expect(highSimResult.isDuplicate).toBe(true);

    // High similarity via 1 extra token out of 8 (7/8 = 0.875 >= 0.85)
    const existingLong = [
      makeCard({
        id: "fc-2",
        front: "principal sistema amortiguador extracelular del pH sanguineo humano",
        back: "bicarbonato",
      }),
    ];
    const nearDup = detectDuplicateFlashcards(existingLong, {
      front: "principal sistema amortiguador extracelular del pH sanguineo",
      back: "bicarbonato",
    });
    expect(nearDup.isDuplicate).toBe(true);
    expect(nearDup.isExactDuplicate).toBe(false);
    expect(nearDup.isHighSimilarity).toBe(true);
    expect(nearDup.similarity).toBeGreaterThanOrEqual(0.85);

    // Distinct card
    const distinct = detectDuplicateFlashcards(existing, {
      front: "¿Qué bomba mantiene el gradiente Na+/K+?",
      back: "ATPasa Na+/K+",
    });
    expect(distinct.isDuplicate).toBe(false);
    expect(distinct.isHighSimilarity).toBe(false);
  });

  it("parses CSV flashcards with quoted fields & type aliases, and exports JSON/CSV cleanly", () => {
    const csv = [
      "front,back,type,difficulty,tags,source",
      '"¿Qué es la nefrona, en fisiología?","Unidad estructural y funcional del riñón","definición","básica","renal;fisiologia","Guyton 2021"',
      '"La {{c1::insulina}} disminuye la glucemia","insulina","cloze","intermedia","endocrino","Harrison 21"',
      '"Sin reverso","","basica","basica","",""',
    ].join("\n");

    const parsed = parseFlashcardsCsv(csv, 11);
    expect(parsed.cards).toHaveLength(2);
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.errors[0]!.row).toBe(4);
    expect(parsed.cards[0]!.subjectId).toBe(11);
    expect(parsed.cards[0]!.type).toBe("definicion");
    expect(parsed.cards[0]!.tags).toEqual(["renal", "fisiologia"]);
    expect(parsed.cards[1]!.type).toBe("cloze");

    const exportedCsv = exportFlashcardsCsv(parsed.cards);
    expect(exportedCsv).toContain("subjectId");
    expect(exportedCsv).toContain('"¿Qué es la nefrona, en fisiología?"');

    const exportedJson = exportFlashcardsJson(parsed.cards);
    const roundTrip = JSON.parse(exportedJson) as Flashcard[];
    expect(roundTrip).toHaveLength(2);
    expect(roundTrip[0]!.front).toBe("¿Qué es la nefrona, en fisiología?");
  });

  it("returns similarity 0 for punctuation-only flashcards and does not flag them as duplicates", () => {
    expect(jaccardSimilarity("...", "???")).toBe(0);
    expect(jaccardSimilarity("...", "")).toBe(0);

    const existing = [
      makeCard({
        id: "fc-punct",
        front: "...",
        back: "a",
      }),
    ];
    const result = detectDuplicateFlashcards(existing, {
      front: "???",
      back: "b",
    });
    expect(result.isDuplicate).toBe(false);
    expect(result.similarity).toBe(0);
  });

  it("neutralizes CSV formula injection in exportFlashcardsCsv", () => {
    const cards = [
      makeCard({
        id: "fc-evil",
        front: '=HYPERLINK("http://evil.com","Click")',
        back: "+1+1",
        tags: ["@SUM(1+1)"],
        source: "-2+3",
      }),
    ];

    const csv = exportFlashcardsCsv(cards);
    expect(csv).toContain('"\'=HYPERLINK(""http://evil.com"",""Click"")"');
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'@SUM(1+1)");
    expect(csv).toContain("'-2+3");
  });
});
