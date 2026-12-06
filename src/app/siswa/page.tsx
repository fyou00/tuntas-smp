import { BrandHeader } from "@/components/brand-header";
import { StudentLogoutButton } from "@/components/siswa/logout-button";
import { StatusDot } from "@/components/ui/status-dot";
import { requireStudentPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ENROLLMENT_META = {
  NOT_STARTED: { label: "Belum dikerjakan", tone: "ink" as const },
  IN_PROGRESS: { label: "Sedang dikerjakan", tone: "warn" as const },
  SUBMITTED: { label: "Menunggu nilai guru", tone: "neutral" as const },
  GRADED: { label: "Nilai tersedia", tone: "pass" as const },
};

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
          durationMinutes: true,
          subject: {
            select: { name: true },
          },
          teacher: {
            select: { name: true },
          },
        },
      },
    },
  });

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

      <section className="flex flex-col gap-3">
        <h2 className="text-[17px] font-bold text-body">Jadwal remedial Anda</h2>

        {enrollments.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1.5">
            <p className="text-[15px] font-semibold text-body">
              Belum ada jadwal remedial aktif
            </p>
            <p className="text-[13px] text-muted leading-[1.5]">
              Jika Anda dijadwalkan mengikuti ujian remedial, daftar mata pelajaran akan
              tampil di halaman ini.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {enrollments.map((item) => {
              const statusMeta = ENROLLMENT_META[item.status];
              return (
                <article
                  key={item.id}
                  className="bg-card border border-border rounded-xl p-4 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {item.session.subject.name}
                      </p>
                      <h3 className="text-[16px] font-bold text-body mt-0.5">
                        {item.session.title}
                      </h3>
                    </div>
                    <StatusDot label={statusMeta.label} tone={statusMeta.tone} />
                  </div>
                  <p className="text-[13px] text-muted">
                    Guru: {item.session.teacher.name}
                    {item.session.durationMinutes
                      ? ` · Durasi ${item.session.durationMinutes} menit`
                      : ""}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
