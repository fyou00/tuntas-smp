export type GradingPolicyType = "MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST";

export interface FinalGradeInput {
  initialScore: number | null;
  rawRemedialScore: number;
  kkm: number;
  policy: GradingPolicyType;
}

export interface FinalGradeResult {
  finalScore: number;
  isPassed: boolean;
  needsInitialScore: boolean;
}

function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, roundScore(value)));
}

/**
 * Menghitung Nilai Akhir Terolah guru sesuai kebijakan KKM/KKTP pada sesi remedial.
 * Siswa tetap dinyatakan tuntas apabila rawRemedialScore >= kkm.
 */
export function calculateFinalGrade({
  initialScore,
  rawRemedialScore,
  kkm,
  policy,
}: FinalGradeInput): FinalGradeResult {
  const remedial = clampScore(rawRemedialScore);
  const initial = initialScore === null ? null : clampScore(initialScore);
  const isPassed = remedial >= kkm;

  switch (policy) {
    case "MAX_KKM": {
      if (isPassed) {
        return {
          finalScore: kkm,
          isPassed: true,
          needsInitialScore: false,
        };
      }
      return {
        finalScore: Math.max(initial ?? 0, remedial),
        isPassed: false,
        needsInitialScore: false,
      };
    }

    case "AVERAGE": {
      if (initial === null) {
        // Fallback aman: tidak menganggap nilai awal kosong sebagai 0
        return {
          finalScore: remedial,
          isPassed,
          needsInitialScore: true,
        };
      }
      return {
        finalScore: Math.round((initial + remedial) / 2),
        isPassed,
        needsInitialScore: false,
      };
    }

    case "HIGHEST": {
      return {
        finalScore: Math.max(initial ?? 0, remedial),
        isPassed,
        needsInitialScore: false,
      };
    }

    case "LATEST": {
      return {
        finalScore: remedial,
        isPassed,
        needsInitialScore: false,
      };
    }
  }
}

/**
 * Menghitung skor mentah ujian (0–100) dari total poin PG + Esai dibagi total poin maksimal.
 */
export function calculateRawExamScore(
  mcqPointsEarned: number,
  essayPointsEarned: number,
  totalMaxPoints: number
): number {
  if (totalMaxPoints <= 0) return 0;
  const raw = ((mcqPointsEarned + essayPointsEarned) / totalMaxPoints) * 100;
  return clampScore(raw);
}

/**
 * Memilih skor remedial efektif dari daftar percobaan yang sudah dinilai.
 */
export function selectEffectiveRemedialScore(
  attemptScores: number[],
  policy: GradingPolicyType
): number | null {
  if (attemptScores.length === 0) return null;
  if (policy === "LATEST") {
    return clampScore(attemptScores[attemptScores.length - 1]);
  }
  return clampScore(Math.max(...attemptScores));
}

/**
 * Menghitung batas waktu efektif pengerjaan siswa: nilai paling awal antara
 * (startedAt + durationMinutes) dan sessionEndAt.
 */
export function computeEffectiveDeadline(
  startedAt: Date,
  durationMinutes: number | null,
  sessionEndAt: Date | null
): Date | null {
  const candidates: number[] = [];

  if (durationMinutes !== null && durationMinutes > 0) {
    candidates.push(startedAt.getTime() + durationMinutes * 60 * 1000);
  }
  if (sessionEndAt !== null) {
    candidates.push(sessionEndAt.getTime());
  }

  if (candidates.length === 0) return null;
  return new Date(Math.min(...candidates));
}

/**
 * Memeriksa apakah pengiriman jawaban masih berada dalam grace period (default 60 detik).
 */
export function isSubmissionWithinGrace(
  now: Date,
  effectiveDeadline: Date | null,
  graceSeconds = 60
): boolean {
  if (!effectiveDeadline) return true;
  return now.getTime() <= effectiveDeadline.getTime() + graceSeconds * 1000;
}
