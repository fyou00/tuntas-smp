import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStudentApi } from "@/lib/auth-guards";
import {
  finalizeSubmissionAttempt,
  upsertAttemptAnswers,
} from "@/lib/attempt-finalizer";
import { computeEffectiveDeadline, isSubmissionWithinGrace } from "@/lib/grading";
import { prisma } from "@/lib/prisma";

const answerPayloadSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        selectedOptionKey: z.enum(["A", "B", "C", "D"]).nullable().optional(),
        essayAnswer: z.string().max(10000).nullable().optional(),
      })
    )
    .min(1)
    .max(100),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const actor = await requireStudentApi();
  if (actor instanceof NextResponse) return actor;

  const { attemptId } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = answerPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data jawaban tidak valid." },
      { status: 400 }
    );
  }

  try {
    const attempt = await prisma.submissionAttempt.findUnique({
      where: { id: attemptId },
      include: {
        enrollment: {
          include: {
            session: {
              select: {
                id: true,
                status: true,
                durationMinutes: true,
                endAt: true,
              },
            },
          },
        },
      },
    });

    if (!attempt || attempt.enrollment.studentId !== actor.id) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    const session = attempt.enrollment.session;

    if (attempt.status !== "IN_PROGRESS") {
      return NextResponse.json(
        {
          error: "Ujian sudah dikumpulkan.",
          alreadySubmitted: true,
          redirectTo: `/siswa/hasil/${session.id}`,
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const effectiveDeadline = computeEffectiveDeadline(
      attempt.startedAt,
      session.durationMinutes,
      session.endAt
    );

    if (
      session.status !== "ACTIVE" ||
      !isSubmissionWithinGrace(now, effectiveDeadline, 60)
    ) {
      await finalizeSubmissionAttempt(attempt.id, "AUTO_SUBMITTED", now);
      return NextResponse.json({
        autoSubmitted: true,
        redirectTo: `/siswa/hasil/${session.id}`,
      });
    }

    await upsertAttemptAnswers(attempt.id, session.id, parsed.data.answers);

    return NextResponse.json({
      ok: true,
      autoSubmitted: false,
      savedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("Auto-save answer error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan jawaban ke server." },
      { status: 500 }
    );
  }
}
