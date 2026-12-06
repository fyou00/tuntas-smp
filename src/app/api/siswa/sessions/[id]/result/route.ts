import { NextResponse } from "next/server";
import { requireStudentApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireStudentApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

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
          select: {
            id: true,
            title: true,
            status: true,
            kkm: true,
            maxAttempts: true,
            showScoreToStudent: true,
            subject: { select: { name: true } },
            questions: {
              select: {
                type: true,
                maxPoints: true,
              },
            },
          },
        },
        attempts: {
          where: { status: { not: "IN_PROGRESS" } },
          orderBy: { attemptNumber: "desc" },
          select: {
            id: true,
            attemptNumber: true,
            status: true,
            submittedAt: true,
            mcqScore: true,
            essayScore: true,
            computedScore: true,
          },
        },
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Hasil remedial tidak ditemukan." },
        { status: 404 }
      );
    }

    const { session, attempts } = enrollment;
    const latestAttempt = attempts[0] ?? null;

    let mcqMaxPoints = 0;
    let essayMaxPoints = 0;
    for (const q of session.questions) {
      if (q.type === "MCQ") mcqMaxPoints += q.maxPoints;
      else essayMaxPoints += q.maxPoints;
    }

    const totalAttemptsCount = await prisma.submissionAttempt.count({
      where: { enrollmentId: enrollment.id },
    });

    const canRetry =
      session.status === "ACTIVE" &&
      !enrollment.isPassed &&
      enrollment.status === "GRADED" &&
      totalAttemptsCount < session.maxAttempts;

    const rawScore =
      session.showScoreToStudent && latestAttempt?.computedScore !== null
        ? latestAttempt?.computedScore ?? enrollment.rawRemedialScore
        : null;

    return NextResponse.json({
      result: {
        sessionId: session.id,
        sessionTitle: session.title,
        subjectName: session.subject.name,
        kkm: session.kkm,
        showScoreToStudent: session.showScoreToStudent,
        enrollmentStatus: enrollment.status,
        isPassed: enrollment.isPassed,
        canRetry,
        attemptsUsed: totalAttemptsCount,
        maxAttempts: session.maxAttempts,
        mcqMaxPoints,
        essayMaxPoints,
        latestAttempt: latestAttempt
          ? {
              attemptNumber: latestAttempt.attemptNumber,
              status: latestAttempt.status,
              submittedAt: latestAttempt.submittedAt?.toISOString() ?? null,
              rawScore,
              mcqScore: session.showScoreToStudent ? latestAttempt.mcqScore : null,
              essayScore: session.showScoreToStudent ? latestAttempt.essayScore : null,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("Student result error:", error);
    return NextResponse.json(
      { error: "Gagal memuat hasil remedial." },
      { status: 500 }
    );
  }
}
