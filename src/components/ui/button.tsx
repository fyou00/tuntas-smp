import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  fullWidth?: boolean;
  children: ReactNode;
}

/**
 * Sistem 1 pasang tombol ketat sesuai audit desain Tuntas SMP:
 * - primary: isi solid tinta #06525c
 * - secondary: latar putih dengan garis batas #cddbde
 */
export function Button({
  variant = "primary",
  fullWidth = false,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  const styles =
    variant === "primary"
      ? "bg-ink text-paper hover:bg-body active:bg-body"
      : "bg-card text-ink border border-border hover:bg-surface active:bg-surface";

  const widthClass = fullWidth ? "w-full" : "";

  return (
    <button
      type={type}
      className={`${base} ${styles} ${widthClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
