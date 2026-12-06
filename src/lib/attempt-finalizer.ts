import { evaluateMcqAttempt } from "@/lib/exam-engine";
import {
  calculateFinalGrade,
  selectEffectiveRemedialScore,
} from "@/lib/grading";
import { prisma } from "@/lib/prisma";

export interface FinalizeAttemptResult {
  attemptId: string;
  sessionId: string;
  attemptStatus: "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED" | "GRADED";
  enrollmentStatus: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  computedScore: number | null;
  hasEssay: boolean;
}

export interface AnswerSubmissionInput {
  questionId: string;
  selectedOptionKey?: "A" | "B" | "C" | "D" | null;
  essayAnswer?: string | null;
}

/**
 * Menyimpan jawaban sementara/akhir siswa ke AnswerItem dalam transaksi,
 * hanya untuk questionId yang valid pada sesi terkait.
 */
export async function upsertAttemptAnswers(
  attemptId: string,
  sessionId: string,
  answers: readonly AnswerSubmissionInput[]
): Promise<void> {
  if (answers.length === 0) return;

  const validQuestions = await prisma.question.findMany({
    where: {
      sessionId,
      id: { in: answers.map((a) => a.questionId) },
    },
    select: { id: true, type: true },
  });

  const typeByQuestionId = new Map(validQuestions.map((q) => [q.id, q.type]));

  await prisma.$transaction(async (tx) => {
    for (const item of answers) {
      const qType = typeByQuestionId.get(item.questionId);
      if (!qType) continue;

      const selectedOptionKey =
        qType === "MCQ" ? (item.selectedOptionKey ?? null) : null;
      const essayAnswer =
        qType === "ESSAY" ? (item.essayAnswer?.trimEnd() ?? null) : null;

      await tx.answerItem.upsert({
        where: {
          attemptId_questionId: {
            attemptId,
            questionId: item.questionId,
          },
        },
        create: {
          attemptId,
          questionId: item.questionId,
          selectedOptionKey,
          essayAnswer,
        },
        update: {
          ...(item.selectedOptionKey !== undefined ? { selectedOptionKey } : {}),
          ...(item.essayAnswer !== undefined ? { essayAnswer } : {}),
        },
      });
    }
  });
}

/**
 * Mengunci attempt ujian siswa secara idempoten, menilai seluruh butir PG otomatis,
 * dan langsung merilis skor akhir bila tidak ada soal esai.
 */
export async function finalizeSubmissionAttempt(
  attemptId: string,
  submitMode: "SUBMITTED" | "AUTO_SUBMITTED",
  now = new Date()
): Promise<FinalizeAttemptResult | null> {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.submissionAttempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: true,
        enrollment: {
          include: {
            session: {
              select: {
                id: true,
                kkm: true,
                gradingPolicy: true,
                questions: {
                  orderBy: { orderIndex: "asc" },
                  select: {
                    id: true,
                    type: true,
                    correctOptionKey: true,
                    maxPoints: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!attempt) return null;

    const session = attempt.enrollment.session;

    if (attempt.status !== "IN_PROGRESS") {
      const hasEssayExisting = session.questions.some((q) => q.type === "ESSAY");
      return {
        attemptId: attempt.id,
        sessionId: session.id,
        attemptStatus: attempt.status,
        enrollmentStatus: attempt.enrollment.status,
        computedScore: attempt.computedScore,
        hasEssay: hasEssayExisting,
      };
    }

    const selectedByQuestion = new Map<string, string | null>();
    const existingAnswerByQuestion = new Map<string, string>();
    for (const ans of attempt.answers) {
      selectedByQuestion.set(ans.questionId, ans.selectedOptionKey);
      existingAnswerByQuestion.set(ans.questionId, ans.id);
    }

    const evaluation = evaluateMcqAttempt(session.questions, selectedByQuestion);

    // Simpan poin otomatis pada setiap butir PG
    for (const [questionId, awardedPoints] of evaluation.perQuestionAwarded.entries()) {
      const existingId = existingAnswerByQuestion.get(questionId);
      if (existingId) {
        await tx.answerItem.update({
          where: { id: existingId },
          data: { awardedPoints },
        });
      } else {
        await tx.answerItem.create({
          data: {
            attemptId: attempt.id,
            questionId,
            awardedPoints,
          },
        });
      }
    }

    if (!evaluation.hasEssay) {
      const nextAttemptStatus =
        submitMode === "AUTO_SUBMITTED" ? "AUTO_SUBMITTED" : "GRADED";
      const computedScore = evaluation.rawScoreIfNoEssay ?? 0;

      await tx.submissionAttempt.update({
        where: { id: attempt.id },
        data: {
          status: nextAttemptStatus,
          submittedAt: now,
          mcqScore: evaluation.mcqPointsEarned,
          essayScore: 0,
          computedScore,
        },
      });

      const completedAttempts = await tx.submissionAttempt.findMany({
        where: {
          enrollmentId: attempt.enrollment.id,
          computedScore: { not: null },
        },
        orderBy: { attemptNumber: "asc" },
        select: { computedScore: true },
      });

      const attemptScores = completedAttempts
        .map((a) => a.computedScore)
        .filter((s): s is number => s !== null);

      const effectiveRaw =
        selectEffectiveRemedialScore(attemptScores, session.gradingPolicy) ??
        computedScore;

      const finalGrade = calculateFinalGrade({
        initialScore: attempt.enrollment.initialScore,
        rawRemedialScore: effectiveRaw,
        kkm: session.kkm,
        policy: session.gradingPolicy,
      });

      await tx.remedialEnrollment.update({
        where: { id: attempt.enrollment.id },
        data: {
          rawRemedialScore: effectiveRaw,
          finalScore: finalGrade.finalScore,
          isPassed: finalGrade.isPassed,
          status: "GRADED",
        },
      });

      return {
        attemptId: attempt.id,
        sessionId: session.id,
        attemptStatus: nextAttemptStatus,
        enrollmentStatus: "GRADED",
        computedScore,
        hasEssay: false,
      };
    }

    // Sesi campuran/esai: menunggu koreksi guru
    await tx.submissionAttempt.update({
      where: { id: attempt.id },
      data: {
        status: submitMode,
        submittedAt: now,
        mcqScore: evaluation.mcqPointsEarned,
        essayScore: 0,
        computedScore: null,
      },
    });

    await tx.remedialEnrollment.update({
      where: { id: attempt.enrollment.id },
      data: {
        status: "SUBMITTED",
      },
    });

    return {
      attemptId: attempt.id,
      sessionId: session.id,
      attemptStatus: submitMode,
      enrollmentStatus: "SUBMITTED",
      computedScore: null,
      hasEssay: true,
    };
  });
}
