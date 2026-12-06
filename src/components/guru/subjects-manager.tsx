"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface SubjectItem {
  id: string;
  name: string;
  defaultKkm: number;
  _count: {
    sessions: number;
  };
}

interface SubjectsManagerProps {
  initialSubjects: SubjectItem[];
}

export function SubjectsManager({ initialSubjects }: SubjectsManagerProps) {
  const [subjects, setSubjects] = useState<SubjectItem[]>(initialSubjects);
  const [name, setName] = useState("");
  const [defaultKkm, setDefaultKkm] = useState<number>(75);
  const [isAdding, setIsAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editKkm, setEditKkm] = useState<number>(75);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAdding(true);

    try {
      const response = await fetch("/api/guru/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          defaultKkm,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        subject?: SubjectItem;
      } | null;

      if (!response.ok || !data?.subject) {
        setErrorMsg(data?.error ?? "Gagal menambahkan mata pelajaran.");
        return;
      }

      setSubjects((prev) =>
        [...prev, data.subject!].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      setDefaultKkm(75);
      setSuccessMsg(`Mata pelajaran ${data.subject.name} berhasil ditambahkan.`);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsAdding(false);
    }
  };

  const startEdit = (subject: SubjectItem) => {
    setEditingId(subject.id);
    setEditName(subject.name);
    setEditKkm(subject.defaultKkm);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async (id: string) => {
    setBusyId(id);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch(`/api/guru/subjects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          defaultKkm: editKkm,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        subject?: SubjectItem;
      } | null;

      if (!response.ok || !data?.subject) {
        setErrorMsg(data?.error ?? "Gagal memperbarui mata pelajaran.");
        return;
      }

      setSubjects((prev) =>
        prev.map((item) => (item.id === id ? data.subject! : item))
      );
      setEditingId(null);
      setSuccessMsg("Pengaturan mata pelajaran diperbarui.");
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (subject: SubjectItem) => {
    setBusyId(subject.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch(`/api/guru/subjects/${subject.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal menghapus mata pelajaran.");
        return;
      }

      setSubjects((prev) => prev.filter((item) => item.id !== subject.id));
      setSuccessMsg(`Mata pelajaran ${subject.name} dihapus.`);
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
          Pengaturan mata pelajaran
        </h1>
        <p className="text-[14px] text-muted">
          Tentukan daftar mata pelajaran yang Anda ampu beserta KKM / KKTP bawaan
          untuk sesi remedial.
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

      <form
        onSubmit={handleCreate}
        className="bg-card border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-end gap-4"
      >
        <div className="flex-1 flex flex-col gap-1.5">
          <label htmlFor="subject-name" className="text-[13px] font-medium text-muted">
            Nama mata pelajaran
          </label>
          <input
            id="subject-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Matematika, IPA Terpadu, Bahasa Indonesia"
            className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
          />
        </div>

        <div className="w-full sm:w-[160px] flex flex-col gap-1.5">
          <label htmlFor="subject-kkm" className="text-[13px] font-medium text-muted">
            KKM bawaan
          </label>
          <input
            id="subject-kkm"
            type="number"
            min={1}
            max={100}
            required
            value={defaultKkm}
            onChange={(e) => setDefaultKkm(Number(e.target.value))}
            className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
          />
        </div>

        <Button type="submit" variant="primary" disabled={isAdding}>
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{isAdding ? "Menyimpan..." : "Tambah mapel"}</span>
        </Button>
      </form>

      <section className="bg-card border border-border rounded-xl overflow-hidden">
        {subjects.length === 0 ? (
          <div className="p-6 text-[14px] text-muted">
            Belum ada mata pelajaran. Tambahkan mata pelajaran pertama Anda di atas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Mata pelajaran
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    KKM bawaan
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Sesi remedial
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => {
                  const isEditing = editingId === subject.id;
                  const isBusy = busyId === subject.id;

                  return (
                    <tr
                      key={subject.id}
                      className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                    >
                      <td className="py-3 px-4 text-[14px] font-semibold text-body">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Ubah nama mata pelajaran"
                            className="h-10 px-3 rounded-lg border border-border bg-card text-[14px] text-body w-full max-w-[280px]"
                          />
                        ) : (
                          subject.name
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-[14px] font-medium text-ink">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={editKkm}
                            onChange={(e) => setEditKkm(Number(e.target.value))}
                            aria-label="Ubah KKM bawaan"
                            className="h-10 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body w-24"
                          />
                        ) : (
                          subject.defaultKkm
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono text-[14px] text-body">
                        {subject._count.sessions}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          {isEditing ? (
                            <>
                              <Button
                                variant="secondary"
                                disabled={isBusy}
                                onClick={() => setEditingId(null)}
                              >
                                Batal
                              </Button>
                              <Button
                                variant="primary"
                                disabled={isBusy}
                                onClick={() => handleSaveEdit(subject.id)}
                              >
                                Simpan
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                disabled={isBusy}
                                onClick={() => startEdit(subject)}
                              >
                                Ubah KKM
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={isBusy || subject._count.sessions > 0}
                                title={
                                  subject._count.sessions > 0
                                    ? "Mapel masih dipakai sesi remedial"
                                    : "Hapus mata pelajaran"
                                }
                                onClick={() => handleDelete(subject)}
                              >
                                <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                                <span>Hapus</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
