import { BrandHeader } from "@/components/brand-header";
import { StudentLogoutButton } from "@/components/siswa/logout-button";
import {
  StudentDashboardTabs,
  type StudentDashboardSessionItem,
} from "@/components/siswa/student-dashboard-tabs";
import { requireStudentPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function SiswaDashboardPage() {
  const student = await requireStudentPage();

  const enrollments = await prisma.remedialEnrollment.findMany({
    where: { studentId: student.id },
    orderBy: { createdAt: "desc" },
    include: {
      session: {
        select: {
          id: true,
          title: true,
          mode: true,
          status: true,
          kkm: true,
          maxAttempts: true,
          durationMinutes: true,
          endAt: true,
          accessToken: true,
          showScoreToStudent: true,
          subject: { select: { name: true } },
          teacher: { select: { name: true } },
          _count: { select: { questions: true } },
        },
      },
      _count: {
        select: { attempts: true },
      },
    },
  });

  const items: StudentDashboardSessionItem[] = enrollments
    .filter((item) => item.session.status !== "DRAFT")
    .map((item) => ({
      enrollmentId: item.id,
      enrollmentStatus: item.status,
      isPassed: item.isPassed,
      attemptsUsed: item._count.attempts,
      rawRemedialScore: item.session.showScoreToStudent
        ? item.rawRemedialScore
        : null,
      session: {
        id: item.session.id,
        title: item.session.title,
        mode: item.session.mode,
        status: item.session.status,
        kkm: item.session.kkm,
        maxAttempts: item.session.maxAttempts,
        durationMinutes: item.session.durationMinutes,
        endAtIso: item.session.endAt ? item.session.endAt.toISOString() : null,
        requiresToken: Boolean(item.session.accessToken),
        showScoreToStudent: item.session.showScoreToStudent,
        subjectName: item.session.subject.name,
        teacherName: item.session.teacher.name,
        questionCount: item.session._count.questions,
      },
    }));

  return (
    <main className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-3 pb-4 border-b border-rule">
        <div className="flex flex-col gap-2">
          <BrandHeader subtitle="Portal Siswa" />
          <div className="mt-1">
            <h1 className="text-[22px] font-bold tracking-tight text-body leading-[1.2]">
              {student.fullName}
            </h1>
            <p className="text-[13px] text-muted mt-0.5 font-mono">
              NIS {student.nis} · Kelas {student.className}
            </p>
          </div>
        </div>
        <StudentLogoutButton />
      </header>

      <StudentDashboardTabs items={items} />
    </main>
  );
}
