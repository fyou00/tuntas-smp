import { describe, expect, it } from "vitest";
import {
  calculateFinalGrade,
  calculateRawExamScore,
  computeEffectiveDeadline,
  isSubmissionWithinGrace,
  selectEffectiveRemedialScore,
} from "./grading";

describe("calculateFinalGrade", () => {
  it("MAX_KKM: membatasi nilai akhir sebesar KKM saat siswa tuntas", () => {
    expect(
      calculateFinalGrade({
        initialScore: 55,
        rawRemedialScore: 88,
        kkm: 75,
        policy: "MAX_KKM",
      })
    ).toEqual({
      finalScore: 75,
      isPassed: true,
      needsInitialScore: false,
    });
  });

  it("MAX_KKM: menjaga nilai tidak turun dari nilai awal bila masih di bawah KKM", () => {
    expect(
      calculateFinalGrade({
        initialScore: 55,
        rawRemedialScore: 40,
        kkm: 75,
        policy: "MAX_KKM",
      })
    ).toEqual({
      finalScore: 55,
      isPassed: false,
      needsInitialScore: false,
    });

    expect(
      calculateFinalGrade({
        initialScore: null,
        rawRemedialScore: 68,
        kkm: 75,
        policy: "MAX_KKM",
      })
    ).toEqual({
      finalScore: 68,
      isPassed: false,
      needsInitialScore: false,
    });
  });

  it("AVERAGE: menghitung rata-rata dibulatkan bila nilai awal tersedia", () => {
    expect(
      calculateFinalGrade({
        initialScore: 55,
        rawRemedialScore: 85,
        kkm: 75,
        policy: "AVERAGE",
      })
    ).toEqual({
      finalScore: 70,
      isPassed: true,
      needsInitialScore: false,
    });
  });

  it("AVERAGE: fallback ke skor remedial dengan tanda needsInitialScore bila nilai awal kosong", () => {
    expect(
      calculateFinalGrade({
        initialScore: null,
        rawRemedialScore: 82,
        kkm: 75,
        policy: "AVERAGE",
      })
    ).toEqual({
      finalScore: 82,
      isPassed: true,
      needsInitialScore: true,
    });
  });

  it("HIGHEST: memilih nilai tertinggi antara nilai awal dan remedial", () => {
    expect(
      calculateFinalGrade({
        initialScore: 55,
        rawRemedialScore: 84,
        kkm: 75,
        policy: "HIGHEST",
      })
    ).toEqual({
      finalScore: 84,
      isPassed: true,
      needsInitialScore: false,
    });
  });

  it("LATEST: memakai nilai remedial terbaru apa adanya", () => {
    expect(
      calculateFinalGrade({
        initialScore: 60,
        rawRemedialScore: 50,
        kkm: 75,
        policy: "LATEST",
      })
    ).toEqual({
      finalScore: 50,
      isPassed: false,
      needsInitialScore: false,
    });
  });
});

describe("calculateRawExamScore & multi-attempt", () => {
  it("menghitung skor skala 0-100 dari poin PG + Esai", () => {
    expect(calculateRawExamScore(70, 18, 100)).toBe(88);
    expect(calculateRawExamScore(30, 15, 50)).toBe(90);
    expect(calculateRawExamScore(0, 0, 0)).toBe(0);
  });

  it("memilih skor tertinggi pada kebijakan non-LATEST dan skor terakhir pada LATEST", () => {
    expect(selectEffectiveRemedialScore([64, 88, 72], "MAX_KKM")).toBe(88);
    expect(selectEffectiveRemedialScore([64, 88, 72], "LATEST")).toBe(72);
    expect(selectEffectiveRemedialScore([], "MAX_KKM")).toBeNull();
  });
});

describe("deadline & grace period", () => {
  it("mengambil batas paling awal antara durasi timer dan jam tutup sesi", () => {
    const start = new Date("2026-12-06T08:00:00Z");
    const earlyEnd = new Date("2026-12-06T08:20:00Z");
    const lateEnd = new Date("2026-12-06T09:00:00Z");

    expect(computeEffectiveDeadline(start, 30, earlyEnd)).toEqual(earlyEnd);
    expect(computeEffectiveDeadline(start, 30, lateEnd)).toEqual(
      new Date("2026-12-06T08:30:00Z")
    );
  });

  it("mengizinkan pengiriman dalam grace period 60 detik", () => {
    const deadline = new Date("2026-12-06T08:30:00Z");
    expect(isSubmissionWithinGrace(new Date("2026-12-06T08:30:45Z"), deadline)).toBe(true);
    expect(isSubmissionWithinGrace(new Date("2026-12-06T08:31:05Z"), deadline)).toBe(false);
  });
});
