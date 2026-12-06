import { notFound } from "next/navigation";
import {
  SessionQuestionsEditor,
  type QuestionRecord,
} from "@/components/guru/session-questions-editor";
import { SessionStepHeader } from "@/components/guru/session-step-header";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import type { McqOption } from "@/lib/question-schema";

export const dynamic = "force-dynamic";

export default async function KelolaSoalPage(context: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPage();
  const { id } = await context.params;

  const session = await prisma.remedialSession.findFirst({
    where: { id, teacherId: teacher.id },
    include: {
      subject: { select: { name: true } },
      questions: {
        orderBy: { orderIndex: "asc" },
      },
      _count: {
        select: { enrollments: true },
      },
    },
  });

  if (!session) {
    notFound();
  }

  const initialQuestions: QuestionRecord[] = session.questions.map((q) => ({
    id: q.id,
    orderIndex: q.orderIndex,
    type: q.type,
    promptHtml: q.promptHtml,
    imageUrl: q.imageUrl,
    optionsJson: Array.isArray(q.optionsJson)
      ? (q.optionsJson as unknown as McqOption[])
      : null,
    correctOptionKey: q.correctOptionKey,
    maxPoints: q.maxPoints,
    explanationText: q.explanationText,
    rubricNote: q.rubricNote,
  }));

  return (
    <div className="flex flex-col gap-6">
      <SessionStepHeader
        sessionId={session.id}
        sessionTitle={session.title}
        sessionStatus={session.status}
        activeStep={3}
      />

      <SessionQuestionsEditor
        sessionId={session.id}
        sessionTitle={session.title}
        subjectName={session.subject.name}
        sessionStatus={session.status}
        durationMinutes={session.durationMinutes}
        enrollmentsCount={session._count.enrollments}
        initialQuestions={initialQuestions}
      />
    </div>
  );
}
