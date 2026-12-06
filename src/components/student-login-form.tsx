"use client";

import { useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandHeader } from "@/components/brand-header";
import { Button } from "@/components/ui/button";

export function StudentLoginForm() {
  const router = useRouter();
  const [nis, setNis] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pinRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    const next = [...digits];
    next[index] = cleaned.slice(-1);
    setDigits(next);
    if (index < 5) {
      pinRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      pinRefs.current[index - 1]?.focus();
    }
  };

  const handlePinPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    const focusIndex = Math.min(pasted.length, 5);
    pinRefs.current[focusIndex]?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const pin = digits.join("");
    if (!nis.trim()) {
      setErrorMessage("Masukkan NIS atau NISN terlebih dahulu.");
      return;
    }
    if (pin.length !== 6) {
      setErrorMessage("Lengkapi 6 digit PIN dari guru kelas.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/student/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nis: nis.trim(), pin }),
      });

      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setErrorMessage(data?.error ?? "NIS atau PIN tidak sesuai.");
        return;
      }

      router.push("/siswa");
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-paper flex flex-col justify-between px-5 py-9 mx-auto max-w-[390px]">
      <div className="flex flex-col gap-7">
        <header className="flex flex-col gap-3">
          <BrandHeader subtitle="Portal Remedial Ujian" />
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2] mt-1">
            Masuk jadwal remedial
          </h1>
          <p className="text-[15px] text-muted leading-[1.45]">
            Gunakan NIS dan PIN 6 digit dari guru kelas. Tidak perlu alamat email.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="student-nis" className="text-[13px] font-medium text-muted">
              Nomor Induk Siswa (NIS / NISN)
            </label>
            <input
              id="student-nis"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              value={nis}
              onChange={(e) => {
                setNis(e.target.value);
                setErrorMessage(null);
              }}
              placeholder="Contoh: 20240812"
              className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[15px] font-medium text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted">PIN 6 digit</span>
            <div className="grid grid-cols-6 gap-2">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    pinRefs.current[idx] = el;
                  }}
                  type="password"
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`Digit PIN ke-${idx + 1}`}
                  value={digit}
                  onChange={(e) => {
                    handleDigitChange(idx, e.target.value);
                    setErrorMessage(null);
                  }}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  onPaste={handlePinPaste}
                  className="h-12 w-full text-center rounded-lg border border-border bg-card font-mono text-[18px] font-bold text-body focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-ink"
                />
              ))}
            </div>
          </div>

          {errorMessage && (
            <p role="status" className="text-[13px] font-medium text-fail">
              {errorMessage}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            disabled={isSubmitting}
            className="min-h-[48px] mt-1"
          >
            {isSubmitting ? "Memeriksa akun..." : "Masuk ke akun siswa"}
          </Button>
        </form>
      </div>

      <footer className="pt-6 border-t border-rule mt-8">
        <Link
          href="/guru/login"
          className="flex items-center justify-between py-2 text-[14px] font-bold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-ink rounded"
        >
          <span>Masuk sebagai guru mapel</span>
          <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        </Link>
      </footer>
    </main>
  );
}
