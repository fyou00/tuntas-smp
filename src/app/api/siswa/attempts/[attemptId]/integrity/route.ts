import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStudentApi } from "@/lib/auth-guards";
import { finalizeSubmissionAttempt } from "@/lib/attempt-finalizer";
import { prisma } from "@/lib/prisma";

const integritySchema = z.object({
  eventType: z.enum(["TAB_HIDDEN", "WINDOW_BLUR"]),
});

export async function POST(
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

  const parsed = integritySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Jenis kejadian pengawasan tidak valid." },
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
                trackTabSwitch: true,
                maxTabViolations: true,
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
      return NextResponse.json({
        ok: true,
        tabSwitchCount: attempt.tabSwitchCount,
        autoSubmitted: true,
        redirectTo: `/siswa/hasil/${session.id}`,
      });
    }

    if (!session.trackTabSwitch) {
      return NextResponse.json({
        ok: true,
        tabSwitchCount: attempt.tabSwitchCount,
        autoSubmitted: false,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.integrityLog.create({
        data: {
          attemptId: attempt.id,
          eventType: parsed.data.eventType,
        },
      });

      return tx.submissionAttempt.update({
        where: { id: attempt.id },
        data: {
          tabSwitchCount: { increment: 1 },
        },
        select: { tabSwitchCount: true },
      });
    });

    const reachedLimit =
      session.maxTabViolations !== null &&
      session.maxTabViolations > 0 &&
      updated.tabSwitchCount >= session.maxTabViolations;

    if (reachedLimit) {
      await finalizeSubmissionAttempt(attempt.id, "AUTO_SUBMITTED");
      return NextResponse.json({
        ok: true,
        tabSwitchCount: updated.tabSwitchCount,
        autoSubmitted: true,
        redirectTo: `/siswa/hasil/${session.id}`,
      });
    }

    return NextResponse.json({
      ok: true,
      tabSwitchCount: updated.tabSwitchCount,
      autoSubmitted: false,
    });
  } catch (error) {
    console.error("Integrity log error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat log pengawasan." },
      { status: 500 }
    );
  }
}
