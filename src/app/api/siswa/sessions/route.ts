import { NextResponse } from "next/server";
import { requireStudentApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireStudentApi();
  if (actor instanceof NextResponse) return actor;

  try {
    const enrollments = await prisma.remedialEnrollment.findMany({
      where: { studentId: actor.id },
      orderBy: { createdAt: "desc" },
      include: {
        session: {
          select: {
            id: true,
            title: true,
            description: true,
            mode: true,
            status: true,
            kkm: true,
            maxAttempts: true,
            durationMinutes: true,
            startAt: true,
            endAt: true,
            accessToken: true,
            showScoreToStudent: true,
            subject: { select: { name: true } },
            teacher: { select: { name: true } },
            _count: { select: { questions: true } },
          },
        },
        attempts: {
          orderBy: { attemptNumber: "desc" },
          select: {
            id: true,
            attemptNumber: true,
            status: true,
            startedAt: true,
            submittedAt: true,
            computedScore: true,
          },
        },
      },
    });

    const items = enrollments.map((enrollment) => ({
      id: enrollment.id,
      status: enrollment.status,
      isPassed: enrollment.isPassed,
      rawRemedialScore: enrollment.session.showScoreToStudent
        ? enrollment.rawRemedialScore
        : null,
      attemptsUsed: enrollment.attempts.length,
      latestAttempt: enrollment.attempts[0] ?? null,
      session: {
        id: enrollment.session.id,
        title: enrollment.session.title,
        description: enrollment.session.description,
        mode: enrollment.session.mode,
        status: enrollment.session.status,
        kkm: enrollment.session.kkm,
        maxAttempts: enrollment.session.maxAttempts,
        durationMinutes: enrollment.session.durationMinutes,
        startAt: enrollment.session.startAt,
        endAt: enrollment.session.endAt,
        requiresToken: Boolean(enrollment.session.accessToken),
        showScoreToStudent: enrollment.session.showScoreToStudent,
        subjectName: enrollment.session.subject.name,
        teacherName: enrollment.session.teacher.name,
        questionCount: enrollment.session._count.questions,
      },
    }));

    return NextResponse.json({ sessions: items });
  } catch (error) {
    console.error("List student sessions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar remedial Anda." },
      { status: 500 }
    );
  }
}
