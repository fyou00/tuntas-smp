import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { evaluateMcqAttempt } from "@/lib/exam-engine";
import {
  calculateFinalGrade,
  calculateRawExamScore,
  selectEffectiveRemedialScore,
} from "@/lib/grading";
import { prisma } from "@/lib/prisma";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      include: {
        questions: {
          select: {
            id: true,
            type: true,
            correctOptionKey: true,
            maxPoints: true,
          },
        },
        enrollments: {
          include: {
            attempts: {
              where: { status: { not: "IN_PROGRESS" } },
              orderBy: { attemptNumber: "asc" },
              include: {
                answers: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Sesi remedial tidak ditemukan." },
        { status: 404 }
      );
    }

    let recalculatedAttempts = 0;
    let recalculatedEnrollments = 0;

    await prisma.$transaction(async (tx) => {
      for (const enrollment of session.enrollments) {
        const updatedAttemptScores: number[] = [];

        for (const attempt of enrollment.attempts) {
          const selectedMap = new Map<string, string | null>();
          const answerIdMap = new Map<string, string>();
          for (const ans of attempt.answers) {
            selectedMap.set(ans.questionId, ans.selectedOptionKey);
            answerIdMap.set(ans.questionId, ans.id);
          }

          const evaluation = evaluateMcqAttempt(session.questions, selectedMap);

          for (const [questionId, awardedPoints] of evaluation.perQuestionAwarded.entries()) {
            const existingAnswerId = answerIdMap.get(questionId);
            if (existingAnswerId) {
              await tx.answerItem.update({
                where: { id: existingAnswerId },
                data: { awardedPoints },
              });
            }
          }

          const shouldUpdateComputed =
            !evaluation.hasEssay ||
            attempt.computedScore !== null ||
            attempt.status === "GRADED";

          const nextComputedScore = shouldUpdateComputed
            ? calculateRawExamScore(
                evaluation.mcqPointsEarned,
                attempt.essayScore,
                evaluation.totalMaxPoints
              )
            : null;

          await tx.submissionAttempt.update({
            where: { id: attempt.id },
            data: {
              mcqScore: evaluation.mcqPointsEarned,
              ...(nextComputedScore !== null ? { computedScore: nextComputedScore } : {}),
            },
          });

          recalculatedAttempts += 1;
          if (nextComputedScore !== null) {
            updatedAttemptScores.push(nextComputedScore);
          }
        }

        if (updatedAttemptScores.length > 0) {
          const effectiveRaw = selectEffectiveRemedialScore(
            updatedAttemptScores,
            session.gradingPolicy
          );

          if (effectiveRaw !== null) {
            const finalGrade = calculateFinalGrade({
              initialScore: enrollment.initialScore,
              rawRemedialScore: effectiveRaw,
              kkm: session.kkm,
              policy: session.gradingPolicy,
            });

            await tx.remedialEnrollment.update({
              where: { id: enrollment.id },
              data: {
                rawRemedialScore: effectiveRaw,
                finalScore: finalGrade.finalScore,
                isPassed: finalGrade.isPassed,
                status: "GRADED",
              },
            });

            recalculatedEnrollments += 1;
          }
        }
      }
    });

    return NextResponse.json({
      ok: true,
      recalculatedAttempts,
      recalculatedEnrollments,
    });
  } catch (error) {
    console.error("Recalculate MCQ error:", error);
    return NextResponse.json(
      { error: "Gagal menghitung ulang nilai pilihan ganda." },
      { status: 500 }
    );
  }
}
