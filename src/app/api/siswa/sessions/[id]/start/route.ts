import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStudentApi } from "@/lib/auth-guards";
import { finalizeSubmissionAttempt } from "@/lib/attempt-finalizer";
import { orderQuestionsForAttempt } from "@/lib/exam-engine";
import { computeEffectiveDeadline, isSubmissionWithinGrace } from "@/lib/grading";
import { prisma } from "@/lib/prisma";

const startExamSchema = z.object({
  token: z.string().trim().max(20).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireStudentApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  let providedToken = "";
  try {
    const raw = await req.text();
    if (raw.trim()) {
      const parsed = startExamSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
      }
      providedToken = parsed.data.token ?? "";
    }
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  try {
    const enrollment = await prisma.remedialEnrollment.findUnique({
      where: {
        sessionId_studentId: {
          sessionId: id,
          studentId: actor.id,
        },
      },
      include: {
        session: {
          include: {
            subject: { select: { name: true } },
            questions: {
              orderBy: { orderIndex: "asc" },
              select: {
                id: true,
                orderIndex: true,
                type: true,
                promptHtml: true,
                imageUrl: true,
                optionsJson: true,
                correctOptionKey: true,
                maxPoints: true,
              },
            },
          },
        },
        attempts: {
          orderBy: { attemptNumber: "asc" },
          include: {
            answers: {
              select: {
                questionId: true,
                selectedOptionKey: true,
                essayAnswer: true,
              },
            },
          },
        },
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Anda tidak terdaftar pada sesi remedial ini." },
        { status: 404 }
      );
    }

    const { session, attempts } = enrollment;
    const now = new Date();
    const activeAttempt = attempts.find((a) => a.status === "IN_PROGRESS") ?? null;

    if (activeAttempt) {
      const effectiveDeadline = computeEffectiveDeadline(
        activeAttempt.startedAt,
        session.durationMinutes,
        session.endAt
      );

      if (
        session.status !== "ACTIVE" ||
        !isSubmissionWithinGrace(now, effectiveDeadline, 60)
      ) {
        await finalizeSubmissionAttempt(activeAttempt.id, "AUTO_SUBMITTED", now);
        return NextResponse.json({
          autoSubmitted: true,
          redirectTo: `/siswa/hasil/${session.id}`,
        });
      }

      const orderedQuestions = orderQuestionsForAttempt(
        session.questions,
        activeAttempt.id,
        session.shuffleQuestions,
        session.shuffleOptions
      );

      return NextResponse.json({
        autoSubmitted: false,
        serverNow: now.toISOString(),
        effectiveDeadline: effectiveDeadline ? effectiveDeadline.toISOString() : null,
        session: {
          id: session.id,
          title: session.title,
          subjectName: session.subject.name,
          trackTabSwitch: session.trackTabSwitch,
          maxTabViolations: session.maxTabViolations,
        },
        attempt: {
          id: activeAttempt.id,
          attemptNumber: activeAttempt.attemptNumber,
          maxAttempts: session.maxAttempts,
          startedAt: activeAttempt.startedAt.toISOString(),
          tabSwitchCount: activeAttempt.tabSwitchCount,
        },
        questions: orderedQuestions,
        answers: activeAttempt.answers,
      });
    }

    if (session.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Sesi remedial sedang tidak aktif." },
        { status: 403 }
      );
    }

    if (session.startAt && now < session.startAt) {
      return NextResponse.json(
        { error: "Sesi remedial belum memasuki waktu mulai." },
        { status: 403 }
      );
    }

    if (session.endAt && now > session.endAt) {
      return NextResponse.json(
        { error: "Batas waktu sesi remedial sudah berakhir." },
        { status: 403 }
      );
    }

    if (session.questions.length === 0) {
      return NextResponse.json(
        { error: "Soal ujian belum disiapkan oleh guru." },
        { status: 400 }
      );
    }

    if (enrollment.isPassed) {
      return NextResponse.json(
        { error: "Anda sudah dinyatakan tuntas pada sesi remedial ini." },
        { status: 400 }
      );
    }

    if (enrollment.status === "SUBMITTED") {
      return NextResponse.json(
        { error: "Percobaan sebelumnya sedang menunggu koreksi guru." },
        { status: 400 }
      );
    }

    if (attempts.length >= session.maxAttempts) {
      return NextResponse.json(
        { error: "Batas maksimal percobaan remedial Anda sudah habis." },
        { status: 400 }
      );
    }

    if (session.accessToken) {
      if (
        providedToken.trim().toUpperCase() !== session.accessToken.trim().toUpperCase()
      ) {
        return NextResponse.json(
          { error: "Kode token sesi tidak sesuai. Minta token ke guru Anda." },
          { status: 403 }
        );
      }
    }

    const nextAttemptNumber = attempts.length + 1;

    const createdAttempt = await prisma.$transaction(async (tx) => {
      const created = await tx.submissionAttempt.create({
        data: {
          enrollmentId: enrollment.id,
          attemptNumber: nextAttemptNumber,
          status: "IN_PROGRESS",
          startedAt: now,
        },
      });

      await tx.remedialEnrollment.update({
        where: { id: enrollment.id },
        data: { status: "IN_PROGRESS" },
      });

      return created;
    });

    const effectiveDeadline = computeEffectiveDeadline(
      createdAttempt.startedAt,
      session.durationMinutes,
      session.endAt
    );

    const orderedQuestions = orderQuestionsForAttempt(
      session.questions,
      createdAttempt.id,
      session.shuffleQuestions,
      session.shuffleOptions
    );

    return NextResponse.json(
      {
        autoSubmitted: false,
        serverNow: now.toISOString(),
        effectiveDeadline: effectiveDeadline ? effectiveDeadline.toISOString() : null,
        session: {
          id: session.id,
          title: session.title,
          subjectName: session.subject.name,
          trackTabSwitch: session.trackTabSwitch,
          maxTabViolations: session.maxTabViolations,
        },
        attempt: {
          id: createdAttempt.id,
          attemptNumber: createdAttempt.attemptNumber,
          maxAttempts: session.maxAttempts,
          startedAt: createdAttempt.startedAt.toISOString(),
          tabSwitchCount: createdAttempt.tabSwitchCount,
        },
        questions: orderedQuestions,
        answers: [],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Start exam error:", error);
    return NextResponse.json(
      { error: "Gagal memulai ujian remedial." },
      { status: 500 }
    );
  }
}
