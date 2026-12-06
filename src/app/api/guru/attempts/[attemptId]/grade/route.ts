import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import {
  calculateFinalGrade,
  calculateRawExamScore,
  selectEffectiveRemedialScore,
} from "@/lib/grading";
import { prisma } from "@/lib/prisma";

const gradeAttemptSchema = z.object({
  mode: z.enum(["DRAFT", "FINAL"]),
  grades: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        awardedPoints: z.coerce.number().min(0).max(100),
        graderNote: z.string().trim().max(1000).nullable().optional(),
      })
    )
    .default([]),
  initialScore: z.coerce.number().min(0).max(100).nullable().optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { attemptId } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = gradeAttemptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data penilaian tidak valid." },
      { status: 400 }
    );
  }

  try {
    const attempt = await prisma.submissionAttempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: true,
        enrollment: {
          include: {
            session: {
              select: {
                id: true,
                teacherId: true,
                kkm: true,
                gradingPolicy: true,
                questions: {
                  select: {
                    id: true,
                    orderIndex: true,
                    type: true,
                    maxPoints: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!attempt || attempt.enrollment.session.teacherId !== actor.id) {
      return NextResponse.json(
        { error: "Percobaan siswa tidak ditemukan." },
        { status: 404 }
      );
    }

    if (attempt.status === "IN_PROGRESS") {
      return NextResponse.json(
        { error: "Siswa masih mengerjakan ujian dan belum mengumpulkan jawaban." },
        { status: 409 }
      );
    }

    const session = attempt.enrollment.session;
    const essayQuestionMap = new Map(
      session.questions
        .filter((q) => q.type === "ESSAY")
        .map((q) => [q.id, q])
    );

    for (const g of parsed.data.grades) {
      const question = essayQuestionMap.get(g.questionId);
      if (!question) {
        return NextResponse.json(
          { error: "Butir soal esai tidak sesuai dengan sesi ini." },
          { status: 400 }
        );
      }
      if (g.awardedPoints > question.maxPoints) {
        return NextResponse.json(
          {
            error: `Poin soal nomor ${question.orderIndex} melebihi bobot maksimal (${question.maxPoints}).`,
          },
          { status: 400 }
        );
      }
    }

    const totalMaxPoints = session.questions.reduce(
      (sum, q) => sum + q.maxPoints,
      0
    );

    const existingAnswerPoints = new Map(
      attempt.answers.map((a) => [a.questionId, a.awardedPoints ?? 0])
    );

    for (const g of parsed.data.grades) {
      existingAnswerPoints.set(g.questionId, Math.round(g.awardedPoints * 100) / 100);
    }

    let essayScore = 0;
    for (const qId of essayQuestionMap.keys()) {
      essayScore += existingAnswerPoints.get(qId) ?? 0;
    }
    essayScore = Math.round(essayScore * 100) / 100;

    const effectiveInitialScore =
      parsed.data.initialScore !== undefined
        ? parsed.data.initialScore
        : attempt.enrollment.initialScore;

    const result = await prisma.$transaction(async (tx) => {
      for (const g of parsed.data.grades) {
        await tx.answerItem.upsert({
          where: {
            attemptId_questionId: {
              attemptId: attempt.id,
              questionId: g.questionId,
            },
          },
          create: {
            attemptId: attempt.id,
            questionId: g.questionId,
            awardedPoints: Math.round(g.awardedPoints * 100) / 100,
            graderNote: g.graderNote?.trim() || null,
          },
          update: {
            awardedPoints: Math.round(g.awardedPoints * 100) / 100,
            graderNote: g.graderNote?.trim() || null,
          },
        });
      }

      if (parsed.data.initialScore !== undefined) {
        await tx.remedialEnrollment.update({
          where: { id: attempt.enrollment.id },
          data: { initialScore: effectiveInitialScore },
        });
      }

      if (parsed.data.mode === "DRAFT") {
        await tx.submissionAttempt.update({
          where: { id: attempt.id },
          data: { essayScore },
        });

        return {
          mode: "DRAFT" as const,
          essayScore,
          computedScore: attempt.computedScore,
          rawRemedialScore: attempt.enrollment.rawRemedialScore,
          finalScore: attempt.enrollment.finalScore,
          isPassed: attempt.enrollment.isPassed,
          needsInitialScore: false,
        };
      }

      const computedScore = calculateRawExamScore(
        attempt.mcqScore,
        essayScore,
        totalMaxPoints
      );

      await tx.submissionAttempt.update({
        where: { id: attempt.id },
        data: {
          essayScore,
          computedScore,
          status: "GRADED",
        },
      });

      const gradedAttempts = await tx.submissionAttempt.findMany({
        where: {
          enrollmentId: attempt.enrollment.id,
          computedScore: { not: null },
        },
        orderBy: { attemptNumber: "asc" },
        select: { computedScore: true },
      });

      const scores = gradedAttempts
        .map((a) => a.computedScore)
        .filter((s): s is number => s !== null);

      const effectiveRaw =
        selectEffectiveRemedialScore(scores, session.gradingPolicy) ?? computedScore;

      const finalGrade = calculateFinalGrade({
        initialScore: effectiveInitialScore,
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
        mode: "FINAL" as const,
        essayScore,
        computedScore,
        rawRemedialScore: effectiveRaw,
        finalScore: finalGrade.finalScore,
        isPassed: finalGrade.isPassed,
        needsInitialScore: finalGrade.needsInitialScore,
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Grade attempt error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan penilaian esai." },
      { status: 500 }
    );
  }
}
