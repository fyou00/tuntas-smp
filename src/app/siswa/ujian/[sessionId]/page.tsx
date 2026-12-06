import { notFound, redirect } from "next/navigation";
import {
  ExamRunner,
  type ActiveExamState,
} from "@/components/siswa/exam-runner";
import { requireStudentPage } from "@/lib/auth-guards";
import { finalizeSubmissionAttempt } from "@/lib/attempt-finalizer";
import { orderQuestionsForAttempt } from "@/lib/exam-engine";
import { computeEffectiveDeadline, isSubmissionWithinGrace } from "@/lib/grading";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function UjianSiswaPage(context: {
  params: Promise<{ sessionId: string }>;
}) {
  const student = await requireStudentPage();
  const { sessionId } = await context.params;

  const enrollment = await prisma.remedialEnrollment.findUnique({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId: student.id,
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

  if (!enrollment || enrollment.session.status === "DRAFT") {
    notFound();
  }

  const { session, attempts } = enrollment;
  const now = new Date();
  const activeAttempt = attempts.find((a) => a.status === "IN_PROGRESS") ?? null;

  let initialActiveExam: ActiveExamState | null = null;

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
      redirect(`/siswa/hasil/${session.id}`);
    }

    const orderedQuestions = orderQuestionsForAttempt(
      session.questions,
      activeAttempt.id,
      session.shuffleQuestions,
      session.shuffleOptions
    );

    initialActiveExam = {
      attemptId: activeAttempt.id,
      attemptNumber: activeAttempt.attemptNumber,
      maxAttempts: session.maxAttempts,
      serverNow: now.toISOString(),
      effectiveDeadline: effectiveDeadline ? effectiveDeadline.toISOString() : null,
      tabSwitchCount: activeAttempt.tabSwitchCount,
      trackTabSwitch: session.trackTabSwitch,
      maxTabViolations: session.maxTabViolations,
      questions: orderedQuestions,
      answers: activeAttempt.answers.map((ans) => ({
        questionId: ans.questionId,
        selectedOptionKey:
          (ans.selectedOptionKey as "A" | "B" | "C" | "D" | null) ?? null,
        essayAnswer: ans.essayAnswer,
      })),
    };
  }

  let canStart = true;
  let blockReason: string | null = null;

  if (!activeAttempt) {
    if (session.status !== "ACTIVE") {
      canStart = false;
      blockReason = "Sesi remedial ini sudah ditutup oleh guru.";
    } else if (session.startAt && now < session.startAt) {
      canStart = false;
      blockReason = "Sesi remedial belum memasuki waktu mulai.";
    } else if (session.endAt && now > session.endAt) {
      canStart = false;
      blockReason = "Batas waktu sesi remedial sudah berakhir.";
    } else if (enrollment.isPassed) {
      canStart = false;
      blockReason = "Anda sudah dinyatakan tuntas pada sesi remedial ini.";
    } else if (enrollment.status === "SUBMITTED") {
      canStart = false;
      blockReason = "Jawaban sebelumnya sedang menunggu penilaian guru.";
    } else if (attempts.length >= session.maxAttempts) {
      canStart = false;
      blockReason = "Kesempatan percobaan remedial Anda sudah habis.";
    } else if (session.questions.length === 0) {
      canStart = false;
      blockReason = "Soal ujian belum tersedia.";
    }
  }

  return (
    <ExamRunner
      gateInfo={{
        sessionId: session.id,
        title: session.title,
        subjectName: session.subject.name,
        description: session.description,
        durationMinutes: session.durationMinutes,
        questionCount: session.questions.length,
        attemptsUsed: attempts.length,
        maxAttempts: session.maxAttempts,
        requiresToken: Boolean(session.accessToken),
        canStart,
        blockReason,
      }}
      initialActiveExam={initialActiveExam}
    />
  );
}
