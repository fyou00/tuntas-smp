import { notFound } from "next/navigation";
import { SessionForm } from "@/components/guru/session-form";
import { SessionStepHeader } from "@/components/guru/session-step-header";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PengaturanSesiPage(context: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPage();
  const { id } = await context.params;

  const [session, subjects] = await Promise.all([
    prisma.remedialSession.findFirst({
      where: { id, teacherId: teacher.id },
    }),
    prisma.subject.findMany({
      where: { teacherId: teacher.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        defaultKkm: true,
      },
    }),
  ]);

  if (!session) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <SessionStepHeader
        sessionId={session.id}
        sessionTitle={session.title}
        sessionStatus={session.status}
        activeStep={1}
      />

      <SessionForm
        subjects={subjects}
        initialSession={{
          id: session.id,
          subjectId: session.subjectId,
          title: session.title,
          description: session.description,
          mode: session.mode,
          kkm: session.kkm,
          gradingPolicy: session.gradingPolicy,
          maxAttempts: session.maxAttempts,
          durationMinutes: session.durationMinutes,
          startAt: session.startAt ? session.startAt.toISOString() : null,
          endAt: session.endAt ? session.endAt.toISOString() : null,
          accessToken: session.accessToken,
          shuffleQuestions: session.shuffleQuestions,
          shuffleOptions: session.shuffleOptions,
          trackTabSwitch: session.trackTabSwitch,
          maxTabViolations: session.maxTabViolations,
          showScoreToStudent: session.showScoreToStudent,
        }}
      />
    </div>
  );
}
