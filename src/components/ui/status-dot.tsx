export type StatusTone = "pass" | "warn" | "fail" | "ink" | "neutral";

interface StatusDotProps {
  label: string;
  tone?: StatusTone;
}

const TONE_MAP: Record<StatusTone, { wrapper: string; dot: string }> = {
  pass: {
    wrapper: "bg-pass-bg text-pass border-pass-border",
    dot: "bg-pass",
  },
  warn: {
    wrapper: "bg-warn-bg text-warn border-warn-border",
    dot: "bg-warn",
  },
  fail: {
    wrapper: "bg-fail-bg text-fail border-fail-border",
    dot: "bg-fail",
  },
  ink: {
    wrapper: "bg-surface text-ink border-border",
    dot: "bg-ink",
  },
  neutral: {
    wrapper: "bg-surface text-muted border-border",
    dot: "bg-muted",
  },
};

export function StatusDot({ label, tone = "neutral" }: StatusDotProps) {
  const styles = TONE_MAP[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[13px] font-medium leading-none ${styles.wrapper}`}
    >
      <span className={`w-[7px] h-[7px] rounded-full shrink-0 ${styles.dot}`} />
      <span>{label}</span>
    </span>
  );
}
