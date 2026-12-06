import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { SessionStatusActions } from "@/components/guru/session-status-actions";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STATUS_META: Record<
  "DRAFT" | "ACTIVE" | "CLOSED",
  { label: string; tone: StatusTone }
> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  ACTIVE: { label: "Aktif", tone: "pass" },
  CLOSED: { label: "Ditutup", tone: "ink" },
};

const POLICY_LABELS: Record<"MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST", string> = {
  MAX_KKM: "Maksimal KKM / KKTP",
  AVERAGE: "Rata-rata awal & remedial",
  HIGHEST: "Nilai tertinggi",
  LATEST: "Nilai remedial terbaru",
};

export default async function DetailSesiPage(context: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPage();
  const { id } = await context.params;

  const session = await prisma.remedialSession.findFirst({
    where: { id, teacherId: teacher.id },
    include: {
      subject: { select: { name: true } },
      enrollments: {
        orderBy: [
          { student: { classGroup: { gradeLevel: "asc" } } },
          { student: { classGroup: { name: "asc" } } },
          { student: { fullName: "asc" } },
        ],
        include: {
          student: {
            select: {
              nis: true,
              fullName: true,
              classGroup: { select: { name: true } },
            },
          },
        },
      },
      _count: {
        select: { questions: true },
      },
    },
  });

  if (!session) {
    notFound();
  }

  const statusMeta = STATUS_META[session.status];
  const canActivate =
    session.enrollments.length > 0 && session._count.questions > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/guru"
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink hover:underline"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Kembali ke daftar sesi</span>
        </Link>

        <StatusDot label={statusMeta.label} tone={statusMeta.tone} />
      </div>

      <header className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-ink">
            {session.subject.name}
          </span>
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
            {session.title}
          </h1>
          {session.description && (
            <p className="text-[14px] text-muted mt-1">{session.description}</p>
          )}
        </div>

        <SessionStatusActions
          sessionId={session.id}
          currentStatus={session.status}
          canActivate={canActivate}
        />
      </header>

      {/* Kartu ringkasan konfigurasi */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">KKM &amp; aturan</span>
          <span className="font-mono text-[20px] font-bold text-body">
            {session.kkm}
          </span>
          <span className="text-[13px] text-muted">
            {POLICY_LABELS[session.gradingPolicy]}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Peserta remedial</span>
          <span className="font-mono text-[20px] font-bold text-ink">
            {session.enrollments.length} siswa
          </span>
          <Link
            href={`/guru/sesi/${session.id}/peserta`}
            className="text-[13px] font-semibold text-ink hover:underline w-fit"
          >
            Kelola peserta
          </Link>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Jumlah soal</span>
          <span className="font-mono text-[20px] font-bold text-ink">
            {session._count.questions} butir
          </span>
          <Link
            href={`/guru/sesi/${session.id}/soal`}
            className="text-[13px] font-semibold text-ink hover:underline w-fit"
          >
            Kelola soal
          </Link>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Token &amp; mode</span>
          <span className="font-mono text-[20px] font-bold text-body">
            {session.accessToken ?? "Tanpa token"}
          </span>
          <Link
            href={`/guru/sesi/${session.id}/pengaturan`}
            className="text-[13px] font-semibold text-ink hover:underline w-fit"
          >
            Ubah pengaturan
          </Link>
        </div>
      </section>

      {/* Tautan cepat langkah wizard */}
      <section className="bg-surface border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-body">
          Panel pantau langsung, koreksi esai cepat, dan ekspor Excel/CSV akan hadir
          pada Slice 4.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/guru/sesi/${session.id}/pengaturan`}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-paper"
          >
            1. Pengaturan
          </Link>
          <Link
            href={`/guru/sesi/${session.id}/peserta`}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-paper"
          >
            2. Peserta
          </Link>
          <Link
            href={`/guru/sesi/${session.id}/soal`}
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-paper"
          >
            3. Editor soal
          </Link>
        </div>
      </section>

      {/* Daftar peserta ringkas */}
      <section className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-border flex items-center justify-between">
          <h2 className="text-[16px] font-bold text-body">
            Daftar peserta terjadwal ({session.enrollments.length})
          </h2>
          <Link
            href={`/guru/sesi/${session.id}/peserta`}
            className="text-[13px] font-semibold text-ink hover:underline"
          >
            Ubah peserta
          </Link>
        </div>

        {session.enrollments.length === 0 ? (
          <div className="p-5 text-[14px] text-muted">
            Belum ada siswa yang dipilih. Klik{" "}
            <Link
              href={`/guru/sesi/${session.id}/peserta`}
              className="text-ink font-semibold hover:underline"
            >
              Pilih peserta
            </Link>{" "}
            untuk menambahkan siswa wajib remedial.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3 px-4 text-[13px] font-semibold text-muted">NIS</th>
                  <th className="py-3 px-4 text-[13px] font-semibold text-muted">
                    Nama siswa
                  </th>
                  <th className="py-3 px-4 text-[13px] font-semibold text-muted">Kelas</th>
                  <th className="py-3 px-4 text-[13px] font-semibold text-muted">
                    Nilai awal
                  </th>
                  <th className="py-3 px-4 text-[13px] font-semibold text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {session.enrollments.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                  >
                    <td className="py-3 px-4 font-mono text-[14px] text-ink">
                      {item.student.nis}
                    </td>
                    <td className="py-3 px-4 text-[14px] font-semibold text-body">
                      {item.student.fullName}
                    </td>
                    <td className="py-3 px-4 text-[14px] text-body">
                      {item.student.classGroup.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-[14px] text-body">
                      {item.initialScore !== null ? item.initialScore : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <StatusDot
                        label={
                          item.status === "GRADED"
                            ? item.isPassed
                              ? "Tuntas"
                              : "Belum tuntas"
                            : item.status === "SUBMITTED"
                              ? "Koreksi esai"
                              : item.status === "IN_PROGRESS"
                                ? "Sedang ujian"
                                : "Belum mulai"
                        }
                        tone={
                          item.status === "GRADED"
                            ? item.isPassed
                              ? "pass"
                              : "fail"
                            : item.status === "SUBMITTED"
                              ? "warn"
                              : item.status === "IN_PROGRESS"
                                ? "ink"
                                : "neutral"
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
