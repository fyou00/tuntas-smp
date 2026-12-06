import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { SessionMonitorPanel } from "@/components/guru/session-monitor-panel";
import { SessionStatusActions } from "@/components/guru/session-status-actions";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { requireTeacherPage } from "@/lib/auth-guards";
import { GRADING_POLICY_LABELS } from "@/lib/export-rekap";
import { getSessionMonitorData } from "@/lib/session-monitor-data";

export const dynamic = "force-dynamic";

const STATUS_META: Record<
  "DRAFT" | "ACTIVE" | "CLOSED",
  { label: string; tone: StatusTone }
> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  ACTIVE: { label: "Aktif", tone: "pass" },
  CLOSED: { label: "Ditutup", tone: "ink" },
};

export default async function DetailSesiPage(context: {
  params: Promise<{ id: string }>;
}) {
  const teacher = await requireTeacherPage();
  const { id } = await context.params;

  const monitor = await getSessionMonitorData(id, teacher.id);
  if (!monitor) {
    notFound();
  }

  const { session } = monitor;
  const statusMeta = STATUS_META[session.status];
  const canActivate = monitor.rows.length > 0 && session.questionCount > 0;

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
            {session.subjectName}
          </span>
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
            {session.title}
          </h1>
          <p className="text-[14px] text-muted mt-0.5">
            KKM <span className="font-mono font-semibold text-body">{session.kkm}</span> ·{" "}
            {GRADING_POLICY_LABELS[session.gradingPolicy]} · Token:{" "}
            <span className="font-mono font-semibold text-body">
              {session.accessToken ?? "Tanpa token"}
            </span>{" "}
            · <span className="font-mono">{session.questionCount}</span> soal (
            <span className="font-mono">{session.totalMaxPoints}</span> poin)
          </p>
        </div>

        <SessionStatusActions
          sessionId={session.id}
          currentStatus={session.status}
          canActivate={canActivate}
        />
      </header>

      {/* Tautan cepat langkah konfigurasi sesi */}
      <nav
        aria-label="Navigasi konfigurasi sesi"
        className="flex flex-wrap gap-2.5 pb-1 border-b border-rule"
      >
        <Link
          href={`/guru/sesi/${session.id}/pengaturan`}
          className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-[13px] font-semibold bg-card text-ink border border-border hover:bg-surface"
        >
          1. Pengaturan sesi
        </Link>
        <Link
          href={`/guru/sesi/${session.id}/peserta`}
          className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-[13px] font-semibold bg-card text-ink border border-border hover:bg-surface"
        >
          2. Kelola peserta ({monitor.rows.length})
        </Link>
        <Link
          href={`/guru/sesi/${session.id}/soal`}
          className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-lg text-[13px] font-semibold bg-card text-ink border border-border hover:bg-surface"
        >
          3. Editor soal ({session.questionCount})
        </Link>
      </nav>

      <SessionMonitorPanel initialMonitor={monitor} />
    </div>
  );
}
