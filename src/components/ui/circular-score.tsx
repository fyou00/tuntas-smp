interface CircularScoreProps {
  score: number;
  size?: number;
  passed?: boolean;
}

export function CircularScore({ score, size = 104, passed = true }: CircularScoreProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  const trackColor = passed ? "#cce7d5" : "#efbaba";
  const progressColor = passed ? "#166534" : "#991b1b";
  const textColor = passed ? "text-pass" : "text-fail";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`Nilai ${clamped} dari 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-mono text-[28px] font-bold ${textColor}`}>{clamped}</span>
        <span className="font-mono text-[13px] font-medium text-muted mt-1">/100</span>
      </div>
    </div>
  );
}
