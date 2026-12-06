import { describe, expect, it } from "vitest";
import {
  evaluateMcqAttempt,
  formatWibTime,
  orderQuestionsForAttempt,
  seededShuffle,
} from "@/lib/exam-engine";

describe("exam-engine", () => {
  it("mengacak array secara deterministik berdasarkan seed tanpa mengubah array asli", () => {
    const source = [1, 2, 3, 4, 5, 6, 7];
    const first = seededShuffle(source, "attempt_abc");
    const second = seededShuffle(source, "attempt_abc");
    const other = seededShuffle(source, "attempt_xyz");

    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(first).toEqual(second);
    expect([...first].sort((a, b) => a - b)).toEqual(source);
    expect(other).not.toEqual(first);
  });

  it("menghapus kunci jawaban dan mempertahankan pengacakan soal & opsi per attempt", () => {
    const questions = [
      {
        id: "q1",
        orderIndex: 1,
        type: "MCQ" as const,
        promptHtml: "Soal 1",
        imageUrl: null,
        correctOptionKey: "B",
        maxPoints: 10,
        optionsJson: [
          { key: "A", text: "1" },
          { key: "B", text: "2" },
          { key: "C", text: "3" },
          { key: "D", text: "4" },
        ],
      },
      {
        id: "q2",
        orderIndex: 2,
        type: "ESSAY" as const,
        promptHtml: "Soal 2",
        imageUrl: null,
        correctOptionKey: null,
        maxPoints: 20,
        optionsJson: null,
      },
    ];

    const safe = orderQuestionsForAttempt(questions, "att_1", true, true);
    expect(safe).toHaveLength(2);
    for (const item of safe) {
      expect("correctOptionKey" in item).toBe(false);
    }
  });

  it("menilai soal PG murni hingga skor mentah akhir dan mendeteksi soal campuran esai", () => {
    const mcqOnly = evaluateMcqAttempt(
      [
        { id: "q1", type: "MCQ", correctOptionKey: "A", maxPoints: 25 },
        { id: "q2", type: "MCQ", correctOptionKey: "C", maxPoints: 75 },
      ],
      new Map([
        ["q1", "A"],
        ["q2", "B"],
      ])
    );

    expect(mcqOnly.hasEssay).toBe(false);
    expect(mcqOnly.mcqPointsEarned).toBe(25);
    expect(mcqOnly.totalMaxPoints).toBe(100);
    expect(mcqOnly.rawScoreIfNoEssay).toBe(25);
    expect(mcqOnly.perQuestionAwarded.get("q1")).toBe(25);
    expect(mcqOnly.perQuestionAwarded.get("q2")).toBe(0);

    const mixed = evaluateMcqAttempt(
      [
        { id: "q1", type: "MCQ", correctOptionKey: "A", maxPoints: 40 },
        { id: "q2", type: "ESSAY", correctOptionKey: null, maxPoints: 60 },
      ],
      new Map([["q1", "A"]])
    );

    expect(mixed.hasEssay).toBe(true);
    expect(mixed.mcqPointsEarned).toBe(40);
    expect(mixed.mcqMaxPoints).toBe(40);
    expect(mixed.essayMaxPoints).toBe(60);
    expect(mixed.rawScoreIfNoEssay).toBeNull();
  });

  it("memformat waktu UTC ke WIB (HH:mm WIB)", () => {
    const utcDate = new Date("2026-12-06T06:48:00.000Z"); // 13:48 WIB
    expect(formatWibTime(utcDate)).toBe("13:48 WIB");
  });
});
