import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";

interface SessionStepHeaderProps {
  sessionId?: string;
  sessionTitle?: string;
  sessionStatus?: "DRAFT" | "ACTIVE" | "CLOSED";
  activeStep: 1 | 2 | 3;
}

const STATUS_META: Record<
  "DRAFT" | "ACTIVE" | "CLOSED",
  { label: string; tone: StatusTone }
> = {
  DRAFT: { label: "Draf", tone: "neutral" },
  ACTIVE: { label: "Aktif", tone: "pass" },
  CLOSED: { label: "Ditutup", tone: "ink" },
};

const STEPS: Array<{ num: 1 | 2 | 3; label: string; pathSuffix: string }> = [
  { num: 1, label: "1. Pengaturan sesi", pathSuffix: "pengaturan" },
  { num: 2, label: "2. Pilih peserta", pathSuffix: "peserta" },
  { num: 3, label: "3. Kelola soal", pathSuffix: "soal" },
];

export function SessionStepHeader({
  sessionId,
  sessionTitle,
  sessionStatus = "DRAFT",
  activeStep,
}: SessionStepHeaderProps) {
  const statusMeta = STATUS_META[sessionStatus];

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={sessionId ? `/guru/sesi/${sessionId}` : "/guru"}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink hover:underline"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{sessionId ? "Ringkasan sesi" : "Kembali ke daftar sesi"}</span>
        </Link>

        {sessionId && <StatusDot label={statusMeta.label} tone={statusMeta.tone} />}
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
          {sessionTitle ? sessionTitle : "Buat sesi remedial baru"}
        </h1>
        <p className="text-[14px] text-muted">
          Ikuti tiga langkah berurutan agar sesi ujian ulang siap dikerjakan siswa.
        </p>
      </div>

      <nav
        aria-label="Langkah pembuatan sesi"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {STEPS.map((step) => {
          const isCurrent = step.num === activeStep;
          const href = sessionId ? `/guru/sesi/${sessionId}/${step.pathSuffix}` : null;

          const baseClass = `min-h-[44px] px-4 rounded-xl border flex items-center text-[14px] font-semibold transition-colors ${
            isCurrent
              ? "bg-ink text-paper border-ink"
              : href
                ? "bg-card text-body border-border hover:bg-surface"
                : "bg-surface text-muted border-border opacity-75"
          }`;

          if (href && !isCurrent) {
            return (
              <Link key={step.num} href={href} className={baseClass}>
                {step.label}
              </Link>
            );
          }

          return (
            <div
              key={step.num}
              aria-current={isCurrent ? "step" : undefined}
              className={baseClass}
            >
              {step.label}
            </div>
          );
        })}
      </nav>
    </header>
  );
}
