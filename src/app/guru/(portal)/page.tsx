import Link from "next/link";
import { Plus } from "lucide-react";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const SESSION_STATUS_META: Record<
  "DRAFT" | "ACTIVE" | "CLOSED",
  { label: string; tone: StatusTone }
> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  ACTIVE: { label: "Aktif", tone: "pass" },
  CLOSED: { label: "Ditutup", tone: "ink" },
};

export default async function GuruDashboardPage() {
  const teacher = await requireTeacherPage();

  const [sessions, totalStudents, pendingGradingCount, subjectCount, classCount] =
    await Promise.all([
      prisma.remedialSession.findMany({
        where: { teacherId: teacher.id },
        orderBy: { createdAt: "desc" },
        include: {
          subject: { select: { name: true } },
          _count: {
            select: {
              enrollments: true,
              questions: true,
            },
          },
        },
      }),
      prisma.student.count({ where: { isActive: true } }),
      prisma.remedialEnrollment.count({
        where: {
          status: "SUBMITTED",
          session: { teacherId: teacher.id },
        },
      }),
      prisma.subject.count({ where: { teacherId: teacher.id } }),
      prisma.classGroup.count(),
    ]);

  const activeSessionCount = sessions.filter((s) => s.status === "ACTIVE").length;

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
            Daftar sesi remedial
          </h1>
          <p className="text-[14px] text-muted">
            Kelola jadwal ujian ulang mata pelajaran dan pantau ketuntasan siswa SMP.
          </p>
        </div>

        <Link
          href="/guru/sesi/baru"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body transition-colors shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Buat sesi remedial</span>
        </Link>
      </header>

      <section
        aria-label="Ringkasan portal guru"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-muted">Sesi aktif</span>
          <span className="font-mono text-[28px] font-bold text-body leading-none">
            {activeSessionCount}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-muted">Menunggu penilaian</span>
          <span className="font-mono text-[28px] font-bold text-warn leading-none">
            {pendingGradingCount}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-muted">Total siswa terdaftar</span>
          <span className="font-mono text-[28px] font-bold text-ink leading-none">
            {totalStudents}
          </span>
        </div>
      </section>

      {sessions.length === 0 ? (
        <section className="bg-card border border-border rounded-xl p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-[18px] font-bold text-body">Belum ada sesi remedial</h2>
            <p className="text-[14px] text-muted leading-[1.5]">
              Sebelum membuat sesi remedial pertama, pastikan data kelas, siswa, dan mata
              pelajaran sudah disiapkan.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/guru/kelas"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-surface transition-colors"
            >
              Kelola kelas dan siswa ({classCount} kelas)
            </Link>
            <Link
              href="/guru/mapel"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-surface transition-colors"
            >
              Atur mata pelajaran ({subjectCount} mapel)
            </Link>
          </div>
        </section>
      ) : (
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Judul sesi
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Mata pelajaran
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Mode
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    KKM
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Peserta
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Soal
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Status
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => {
                  const statusMeta = SESSION_STATUS_META[session.status];
                  return (
                    <tr
                      key={session.id}
                      className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                    >
                      <td className="py-3.5 px-4 text-[14px] font-semibold text-body">
                        <Link
                          href={`/guru/sesi/${session.id}`}
                          className="hover:text-ink hover:underline"
                        >
                          {session.title}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-[14px] text-body">
                        {session.subject.name}
                      </td>
                      <td className="py-3.5 px-4 text-[13px] text-muted">
                        {session.mode === "SCHEDULED" ? "Terjadwal di sekolah" : "Mandiri"}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[14px] font-medium text-body">
                        {session.kkm}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[14px] text-body">
                        {session._count.enrollments}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[14px] text-body">
                        {session._count.questions}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusDot label={statusMeta.label} tone={statusMeta.tone} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-3 text-[13px] font-semibold text-ink">
                          <Link
                            href={`/guru/sesi/${session.id}`}
                            className="hover:underline"
                          >
                            Detail
                          </Link>
                          <Link
                            href={`/guru/sesi/${session.id}/peserta`}
                            className="hover:underline"
                          >
                            Peserta
                          </Link>
                          <Link
                            href={`/guru/sesi/${session.id}/soal`}
                            className="hover:underline"
                          >
                            Soal
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
