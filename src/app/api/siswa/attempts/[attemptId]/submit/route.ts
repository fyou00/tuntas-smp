import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStudentApi } from "@/lib/auth-guards";
import {
  finalizeSubmissionAttempt,
  upsertAttemptAnswers,
} from "@/lib/attempt-finalizer";
import { prisma } from "@/lib/prisma";

const submitExamSchema = z.object({
  auto: z.boolean().optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().trim().min(1),
        selectedOptionKey: z.enum(["A", "B", "C", "D"]).nullable().optional(),
        essayAnswer: z.string().max(10000).nullable().optional(),
      })
    )
    .max(100)
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const actor = await requireStudentApi();
  if (actor instanceof NextResponse) return actor;

  const { attemptId } = await context.params;

  let payload: z.infer<typeof submitExamSchema> = {};
  try {
    const raw = await req.text();
    if (raw.trim()) {
      const parsed = submitExamSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Format pengiriman tidak valid." },
          { status: 400 }
        );
      }
      payload = parsed.data;
    }
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  try {
    const attempt = await prisma.submissionAttempt.findUnique({
      where: { id: attemptId },
      include: {
        enrollment: {
          select: {
            studentId: true,
            sessionId: true,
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

    if (attempt.status === "IN_PROGRESS" && payload.answers && payload.answers.length > 0) {
      await upsertAttemptAnswers(
        attempt.id,
        attempt.enrollment.sessionId,
        payload.answers
      );
    }

    const result = await finalizeSubmissionAttempt(
      attempt.id,
      payload.auto ? "AUTO_SUBMITTED" : "SUBMITTED"
    );

    if (!result) {
      return NextResponse.json(
        { error: "Gagal menyelesaikan ujian." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      ...result,
      redirectTo: `/siswa/hasil/${result.sessionId}`,
    });
  } catch (error) {
    console.error("Submit exam error:", error);
    return NextResponse.json(
      { error: "Gagal mengumpulkan jawaban ujian." },
      { status: 500 }
    );
  }
}
