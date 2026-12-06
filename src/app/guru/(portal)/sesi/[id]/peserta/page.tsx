import { notFound } from "next/navigation";
import {
  SessionParticipantsManager,
  type ParticipantRowState,
} from "@/components/guru/session-participants-manager";
import { SessionStepHeader } from "@/components/guru/session-step-header";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PilihPesertaPage(context: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPage();
  const { id } = await context.params;

  const [session, classes, students] = await Promise.all([
    prisma.remedialSession.findFirst({
      where: { id, teacherId: teacher.id },
      include: {
        enrollments: {
          select: {
            studentId: true,
            initialScore: true,
            _count: { select: { attempts: true } },
          },
        },
      },
    }),
    prisma.classGroup.findMany({
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.student.findMany({
      where: { isActive: true },
      orderBy: [
        { classGroup: { gradeLevel: "asc" } },
        { classGroup: { name: "asc" } },
        { fullName: "asc" },
      ],
      select: {
        id: true,
        nis: true,
        fullName: true,
        classId: true,
        classGroup: { select: { name: true } },
      },
    }),
  ]);

  if (!session) {
    notFound();
  }

  const enrolledByStudentId = new Map(
    session.enrollments.map((e) => [e.studentId, e])
  );

  const initialRows: ParticipantRowState[] = students.map((student) => {
    const enrolled = enrolledByStudentId.get(student.id);
    return {
      studentId: student.id,
      nis: student.nis,
      fullName: student.fullName,
      classId: student.classId,
      className: student.classGroup.name,
      selected: Boolean(enrolled),
      initialScore:
        enrolled && enrolled.initialScore !== null
          ? String(enrolled.initialScore)
          : "",
      attemptCount: enrolled?._count.attempts ?? 0,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <SessionStepHeader
        sessionId={session.id}
        sessionTitle={session.title}
        sessionStatus={session.status}
        activeStep={2}
      />

      <SessionParticipantsManager
        sessionId={session.id}
        kkm={session.kkm}
        gradingPolicy={session.gradingPolicy}
        classes={classes}
        initialRows={initialRows}
      />
    </div>
  );
}
