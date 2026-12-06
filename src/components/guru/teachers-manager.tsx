"use client";

import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";

export interface TeacherItem {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "TEACHER";
  isActive: boolean;
  _count: {
    sessions: number;
    subjects: number;
  };
}

interface TeachersManagerProps {
  currentTeacherId: string;
  isOwner: boolean;
  initialTeachers: TeacherItem[];
}

export function TeachersManager({
  currentTeacherId,
  isOwner,
  initialTeachers,
}: TeachersManagerProps) {
  const [teachers, setTeachers] = useState<TeacherItem[]>(initialTeachers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsCreating(true);

    try {
      const response = await fetch("/api/guru/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        teacher?: TeacherItem;
      } | null;

      if (!response.ok || !data?.teacher) {
        setErrorMsg(data?.error ?? "Gagal menambahkan akun rekan guru.");
        return;
      }

      setTeachers((prev) => [...prev, data.teacher!]);
      setName("");
      setEmail("");
      setPassword("");
      setSuccessMsg(`Akun rekan guru ${data.teacher.name} berhasil dibuat.`);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleActive = async (teacher: TeacherItem) => {
    setBusyId(teacher.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch(`/api/guru/teachers/${teacher.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !teacher.isActive }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        teacher?: TeacherItem;
      } | null;

      if (!response.ok || !data?.teacher) {
        setErrorMsg(data?.error ?? "Gagal mengubah status akun guru.");
        return;
      }

      setTeachers((prev) =>
        prev.map((item) => (item.id === teacher.id ? data.teacher! : item))
      );
      setSuccessMsg(
        `Akun ${teacher.name} diubah menjadi ${
          data.teacher.isActive ? "Aktif" : "Nonaktif"
        }.`
      );
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
          Rekan guru
        </h1>
        <p className="text-[14px] text-muted">
          Seluruh guru berbagi data master kelas dan siswa yang sama, sementara sesi
          ujian, bank soal, dan nilai tetap terpisah per akun guru.
        </p>
      </header>

      {(errorMsg || successMsg) && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-[14px] font-medium flex items-center justify-between gap-3 ${
            errorMsg
              ? "bg-fail-bg border-fail-border text-fail"
              : "bg-pass-bg border-pass-border text-pass"
          }`}
        >
          <span>{errorMsg ?? successMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            aria-label="Tutup pemberitahuan"
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {isOwner ? (
        <form
          onSubmit={handleCreate}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4"
        >
          <h2 className="text-[17px] font-bold text-body">Tambah akun rekan guru</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="colleague-name" className="text-[13px] font-medium text-muted">
                Nama lengkap
              </label>
              <input
                id="colleague-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Budi Santoso, S.Pd."
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="colleague-email" className="text-[13px] font-medium text-muted">
                Email guru
              </label>
              <input
                id="colleague-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@smpn1.sch.id"
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="colleague-password" className="text-[13px] font-medium text-muted">
                Kata sandi awal
              </label>
              <input
                id="colleague-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={isCreating}>
              <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{isCreating ? "Membuat akun..." : "Tambah rekan guru"}</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="bg-surface border border-border rounded-xl px-4 py-3.5 text-[14px] text-muted">
          Penambahan atau penonaktifan akun rekan guru hanya dapat dilakukan oleh Guru
          Pemilik.
        </div>
      )}

      <section className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-surface/60">
                <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                  Nama guru
                </th>
                <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                  Email
                </th>
                <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                  Peran
                </th>
                <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                  Sesi / Mapel
                </th>
                <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                  Status
                </th>
                {isOwner && (
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted text-right">
                    Aksi
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {teachers.map((teacher) => {
                const isSelf = teacher.id === currentTeacherId;
                const isBusy = busyId === teacher.id;

                return (
                  <tr
                    key={teacher.id}
                    className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                  >
                    <td className="py-3.5 px-4 text-[14px] font-semibold text-body">
                      {teacher.name}
                      {isSelf && (
                        <span className="ml-2 text-[13px] font-normal text-muted">
                          (Anda)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[13px] text-ink">
                      {teacher.email}
                    </td>
                    <td className="py-3.5 px-4 text-[14px] text-body">
                      {teacher.role === "OWNER" ? "Guru Pemilik" : "Guru Mapel"}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[14px] text-body">
                      {teacher._count.sessions} sesi · {teacher._count.subjects} mapel
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusDot
                        label={teacher.isActive ? "Aktif" : "Nonaktif"}
                        tone={teacher.isActive ? "pass" : "neutral"}
                      />
                    </td>
                    {isOwner && (
                      <td className="py-3.5 px-4 text-right">
                        {!isSelf && teacher.role !== "OWNER" ? (
                          <Button
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(teacher)}
                          >
                            {teacher.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                        ) : (
                          <span className="text-[13px] text-muted">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
