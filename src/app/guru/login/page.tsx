"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { Button } from "@/components/ui/button";

export default function TeacherLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setStatusMsg("Masukkan email dan kata sandi guru.");
      return;
    }
    setStatusMsg("Autentikasi guru sedang disiapkan pada Slice 1.");
  };

  return (
    <main className="min-h-screen bg-paper flex flex-col justify-center px-5 py-10 mx-auto max-w-[420px]">
      <div className="flex flex-col gap-7">
        <header className="flex flex-col gap-3">
          <BrandHeader subtitle="Portal Guru Mapel" />
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2] mt-1">
            Masuk portal guru
          </h1>
          <p className="text-[15px] text-muted leading-[1.45]">
            Kelola sesi ujian remedial, pilih peserta, dan rekap nilai KKM siswa SMP.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="teacher-email" className="text-[13px] font-medium text-muted">
              Email guru
            </label>
            <input
              id="teacher-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setStatusMsg(null);
              }}
              placeholder="ratna@smpn1.sch.id"
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="teacher-password" className="text-[13px] font-medium text-muted">
              Kata sandi
            </label>
            <input
              id="teacher-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setStatusMsg(null);
              }}
              placeholder="Masukkan kata sandi"
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60 focus-visible:outline-2 focus-visible:outline-ink"
            />
          </div>

          {statusMsg && (
            <p role="status" className="text-[13px] font-medium text-fail">
              {statusMsg}
            </p>
          )}

          <Button type="submit" variant="primary" fullWidth className="min-h-[46px] mt-1">
            Masuk ke dashboard guru
          </Button>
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
