"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { Button } from "@/components/ui/button";

export default function TeacherLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [canRegisterOwner, setCanRegisterOwner] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/bootstrap-status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hasOwner?: boolean } | null) => {
        if (active && data && data.hasOwner === false) {
          setCanRegisterOwner(true);
        }
      })
      .catch(() => {
        // Biarkan form tetap berada di mode masuk jika status bootstrap belum dapat dimuat
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === "register" && name.trim().length < 2) {
      setStatusMsg("Masukkan nama lengkap guru minimal 2 karakter.");
      return;
    }
    if (!email.trim() || !password) {
      setStatusMsg("Masukkan email dan kata sandi guru.");
      return;
    }
    if (mode === "register" && password.length < 8) {
      setStatusMsg("Kata sandi Guru Pemilik minimal 8 karakter.");
      return;
    }

    setIsSubmitting(true);
    setStatusMsg(null);

    try {
      const endpoint =
        mode === "register" ? "/api/auth/teacher/register" : "/api/auth/teacher/login";
      const payload =
        mode === "register"
          ? { name: name.trim(), email: email.trim(), password }
          : { email: email.trim(), password };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setStatusMsg(data?.error ?? "Gagal masuk ke portal guru.");
        return;
      }

      router.push("/guru");
      router.refresh();
    } catch {
      setStatusMsg("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-paper flex flex-col justify-center px-5 py-10 mx-auto max-w-[420px]">
      <div className="flex flex-col gap-7">
        <header className="flex flex-col gap-3">
          <BrandHeader subtitle="Portal Guru Mapel" />
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2] mt-1">
            {mode === "register" ? "Daftar Guru Pemilik" : "Masuk portal guru"}
          </h1>
          <p className="text-[15px] text-muted leading-[1.45]">
            {mode === "register"
              ? "Buat akun Guru Pemilik pertama untuk mengelola rekan guru, kelas, siswa, dan sesi remedial."
              : "Kelola sesi ujian remedial, pilih peserta, dan rekap nilai KKM siswa SMP."}
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4"
        >
          {mode === "register" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="teacher-name" className="text-[13px] font-medium text-muted">
                Nama lengkap guru
              </label>
              <input
                id="teacher-name"
                type="text"
                autoComplete="name"
                value={name}
                disabled={isSubmitting}
                onChange={(e) => {
                  setName(e.target.value);
                  setStatusMsg(null);
                }}
                placeholder="Ratna Sari, S.Pd."
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="teacher-email" className="text-[13px] font-medium text-muted">
              Email guru
            </label>
            <input
              id="teacher-email"
              type="email"
              autoComplete="email"
              value={email}
              disabled={isSubmitting}
              onChange={(e) => {
                setEmail(e.target.value);
                setStatusMsg(null);
              }}
              placeholder="ratna@smpn1.sch.id"
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="teacher-password" className="text-[13px] font-medium text-muted">
              Kata sandi
            </label>
            <input
              id="teacher-password"
              type="password"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              disabled={isSubmitting}
              onChange={(e) => {
                setPassword(e.target.value);
                setStatusMsg(null);
              }}
              placeholder={mode === "register" ? "Minimal 8 karakter" : "Masukkan kata sandi"}
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60"
            />
          </div>

          {statusMsg && (
            <p role="status" className="text-[13px] font-medium text-fail">
              {statusMsg}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            disabled={isSubmitting}
            className="min-h-[46px] mt-1"
          >
            {isSubmitting
              ? "Memproses..."
              : mode === "register"
                ? "Buat akun Guru Pemilik"
                : "Masuk ke dashboard guru"}
          </Button>

          {canRegisterOwner && (
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setStatusMsg(null);
              }}
              className="text-[13px] font-semibold text-ink hover:underline text-center py-1 cursor-pointer"
            >
              {mode === "login"
                ? "Daftar sebagai Guru Pemilik pertama"
                : "Sudah punya akun? Masuk di sini"}
            </button>
          )}
        </form>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[14px] font-bold text-ink hover:underline"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Kembali ke login siswa</span>
        </Link>
      </div>
    </main>
  );
}
