"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Download, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";

export interface ParticipantClassOption {
  id: string;
  name: string;
}

export interface ParticipantRowState {
  studentId: string;
  nis: string;
  fullName: string;
  classId: string;
  className: string;
  selected: boolean;
  initialScore: string;
  attemptCount: number;
}

interface SessionParticipantsManagerProps {
  sessionId: string;
  kkm: number;
  gradingPolicy: "MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST";
  classes: ParticipantClassOption[];
  initialRows: ParticipantRowState[];
}

export function SessionParticipantsManager({
  sessionId,
  kkm,
  gradingPolicy,
  classes,
  initialRows,
}: SessionParticipantsManagerProps) {
  const router = useRouter();
  const [rows, setRows] = useState<ParticipantRowState[]>(initialRows);
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes[0]?.id ?? "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importUnmatched, setImportUnmatched] = useState<
    Array<{ rowNumber: number; nis: string; initialScore: number }>
  >([]);
  const [importErrors, setImportErrors] = useState<
    Array<{ rowNumber: number; reason: string }>
  >([]);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (selectedClassId !== "ALL" && row.classId !== selectedClassId) return false;
      if (!q) return true;
      return (
        row.nis.toLowerCase().includes(q) || row.fullName.toLowerCase().includes(q)
      );
    });
  }, [rows, selectedClassId, searchQuery]);

  const selectedCount = useMemo(
    () => rows.filter((row) => row.selected).length,
    [rows]
  );

  const missingAverageScoreCount = useMemo(() => {
    if (gradingPolicy !== "AVERAGE") return 0;
    return rows.filter((row) => row.selected && row.initialScore.trim() === "").length;
  }, [rows, gradingPolicy]);

  const toggleSelect = (studentId: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.studentId !== studentId) return row;
        if (row.attemptCount > 0) return row;
        return { ...row, selected: !row.selected };
      })
    );
  };

  const updateInitialScore = (studentId: string, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.studentId === studentId ? { ...row, initialScore: value } : row
      )
    );
  };

  const selectAllVisible = (checked: boolean) => {
    const visibleIds = new Set(visibleRows.map((r) => r.studentId));
    setRows((prev) =>
      prev.map((row) => {
        if (!visibleIds.has(row.studentId)) return row;
        if (!checked && row.attemptCount > 0) return row;
        return { ...row, selected: checked };
      })
    );
  };

  const handleDownloadSampleCsv = () => {
    const sampleRows = rows.slice(0, 4);
    const lines = ["NIS,Nilai Awal"];
    if (sampleRows.length > 0) {
      sampleRows.forEach((row, index) => {
        lines.push(`${row.nis},${index === 2 ? 84 : 58 + index * 5}`);
      });
    } else {
      lines.push("20240812,55");
      lines.push("20240815,62");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "template-nilai-awal-tuntas-smp.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportScores = async (e: FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      setErrorMsg("Pilih berkas nilai awal CSV atau Excel terlebih dahulu.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setImportUnmatched([]);
    setImportErrors([]);
    setIsImporting(true);

    try {
      const formData = new FormData();
      formData.append("file", importFile);

      const response = await fetch(`/api/guru/sessions/${sessionId}/enrollments/import`, {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        matched?: Array<{
          studentId: string;
          initialScore: number;
          autoSelected: boolean;
        }>;
        unmatched?: Array<{ rowNumber: number; nis: string; initialScore: number }>;
        errors?: Array<{ rowNumber: number; reason: string }>;
      } | null;

      if (!response.ok || !data) {
        setErrorMsg(data?.error ?? "Gagal memproses impor nilai awal.");
        return;
      }

      const matchedById = new Map(
        (data.matched ?? []).map((item) => [item.studentId, item])
      );

      setRows((prev) =>
        prev.map((row) => {
          const match = matchedById.get(row.studentId);
          if (!match) return row;
          const keepSelected = row.attemptCount > 0 ? true : match.autoSelected;
          return {
            ...row,
            initialScore: String(match.initialScore),
            selected: keepSelected,
          };
        })
      );

      setImportUnmatched(data.unmatched ?? []);
      setImportErrors(data.errors ?? []);
      setImportFile(null);

      const autoCount = (data.matched ?? []).filter((m) => m.autoSelected).length;
      setSuccessMsg(
        `Nilai awal diterapkan untuk ${data.matched?.length ?? 0} siswa (${autoCount} siswa otomatis dicentang karena nilai < KKM ${kkm}).`
      );
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server saat mengimpor nilai awal.");
    } finally {
      setIsImporting(false);
    }
  };

  const saveEnrollments = async (nextStep: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const entries: Array<{ studentId: string; initialScore: number | null }> = [];
    for (const row of rows) {
      if (!row.selected) continue;
      const trimmed = row.initialScore.trim().replace(",", ".");
      if (!trimmed) {
        entries.push({ studentId: row.studentId, initialScore: null });
        continue;
      }
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        setErrorMsg(
          `Nilai awal untuk ${row.fullName} tidak valid. Masukkan angka 0–100.`
        );
        return;
      }
      entries.push({ studentId: row.studentId, initialScore: num });
    }

    if (entries.length === 0) {
      setErrorMsg("Pilih minimal satu siswa peserta remedial.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/guru/sessions/${sessionId}/enrollments`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        preservedLockedStudents?: string[];
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal menyimpan daftar peserta.");
        return;
      }

      if (nextStep) {
        router.push(`/guru/sesi/${sessionId}/soal`);
        router.refresh();
        return;
      }

      const lockedNote =
        data?.preservedLockedStudents && data.preservedLockedStudents.length > 0
          ? ` (${data.preservedLockedStudents.join(", ")} tetap dipertahankan karena sudah mengerjakan ujian)`
          : "";
      setSuccessMsg(`Daftar ${entries.length} peserta remedial tersimpan${lockedNote}.`);
      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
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

      {missingAverageScoreCount > 0 && (
        <div className="rounded-xl border border-warn-border bg-warn-bg px-4 py-3 text-[14px] text-warn">
          Sesi ini memakai kebijakan <strong>Rata-rata nilai awal &amp; remedial</strong>.
          Terdapat <strong className="font-mono">{missingAverageScoreCount}</strong> siswa
          terpilih yang kolom Nilai Awal-nya masih kosong (akan ditandai{" "}
          <em>Butuh Nilai Awal</em> sampai diisi).
        </div>
      )}

      {/* Filter kelas & alat impor */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedClassId("ALL")}
              className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold cursor-pointer ${
                selectedClassId === "ALL"
                  ? "bg-ink text-paper border-ink"
                  : "bg-card text-body border-border hover:bg-surface"
              }`}
            >
              Semua kelas ({rows.length})
            </button>
            {classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold cursor-pointer ${
                  selectedClassId === cls.id
                    ? "bg-ink text-paper border-ink"
                    : "bg-card text-body border-border hover:bg-surface"
                }`}
              >
                {cls.name}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            onClick={() => setShowImportPanel((prev) => !prev)}
          >
            <Upload className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Impor nilai awal (CSV / Excel)</span>
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-[360px]">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIS atau nama siswa..."
              aria-label="Cari NIS atau nama siswa"
              className="w-full h-11 pl-9 pr-3 rounded-lg border border-border bg-card text-[14px] text-body"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => selectAllVisible(true)}>
              Pilih semua di kelas ini
            </Button>
            <Button variant="secondary" onClick={() => selectAllVisible(false)}>
              Kosongkan kelas ini
            </Button>
          </div>
        </div>
      </section>

      {showImportPanel && (
        <form
          onSubmit={handleImportScores}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-bold text-body">
                Impor nilai awal untuk pilih peserta otomatis
              </h2>
              <p className="text-[13px] text-muted mt-0.5">
                Unggah file berisi kolom <span className="font-mono font-semibold">NIS</span>{" "}
                dan <span className="font-mono font-semibold">Nilai Awal</span>. Siswa
                dengan nilai di bawah KKM <span className="font-mono">{kkm}</span> akan
                dicentang otomatis.
              </p>
            </div>
            <Button variant="secondary" onClick={handleDownloadSampleCsv}>
              <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Unduh contoh CSV</span>
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              className="block flex-1 text-[14px] text-body file:mr-3 file:py-2.5 file:px-4 file:rounded-lg file:border file:border-border file:bg-surface file:text-ink file:font-semibold file:cursor-pointer"
            />
            <Button type="submit" variant="primary" disabled={isImporting || !importFile}>
              {isImporting ? "Membaca berkas..." : "Terapkan nilai awal"}
            </Button>
          </div>

          {(importUnmatched.length > 0 || importErrors.length > 0) && (
            <div className="bg-warn-bg border border-warn-border rounded-lg p-3.5 text-[13px] text-warn flex flex-col gap-1.5">
              {importUnmatched.length > 0 && (
                <p>
                  <strong>{importUnmatched.length} NIS tidak ditemukan</strong> di master
                  siswa aktif:{" "}
                  {importUnmatched
                    .slice(0, 6)
                    .map((u) => u.nis)
                    .join(", ")}
                </p>
              )}
              {importErrors.length > 0 && (
                <p>
                  <strong>{importErrors.length} baris bermasalah</strong>:{" "}
                  {importErrors[0].reason}
                </p>
              )}
            </div>
          )}
        </form>
      )}

      {/* Tabel Pilih Peserta — Grid transparan sesuai FigCraft 02 */}
      <section className="bg-card border border-border rounded-xl overflow-hidden">
        {visibleRows.length === 0 ? (
          <div className="p-6 text-[14px] text-muted">
            Belum ada siswa aktif pada filter ini. Tambahkan siswa terlebih dahulu di menu{" "}
            <strong>Kelas dan siswa</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted w-16">
                    Pilih
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    NIS
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Nama siswa
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Kelas
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted w-44">
                    Nilai awal (opsional)
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Status awal
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const parsedScore =
                    row.initialScore.trim() === ""
                      ? null
                      : Number(row.initialScore.replace(",", "."));
                  const validScore =
                    parsedScore !== null &&
                    Number.isFinite(parsedScore) &&
                    parsedScore >= 0 &&
                    parsedScore <= 100
                      ? parsedScore
                      : null;

                  const needsScoreHighlight =
                    gradingPolicy === "AVERAGE" && row.selected && validScore === null;

                  let statusLabel = "Belum dipilih";
                  let statusTone: "pass" | "fail" | "ink" | "neutral" = "neutral";

                  if (validScore !== null && validScore < kkm) {
                    statusLabel = `Di bawah KKM ${kkm}`;
                    statusTone = "fail";
                  } else if (validScore !== null && validScore >= kkm) {
                    statusLabel = "Sudah tuntas";
                    statusTone = "pass";
                  } else if (row.selected) {
                    statusLabel = "Dipilih manual";
                    statusTone = "ink";
                  }

                  return (
                    <tr
                      key={row.studentId}
                      className={`border-b border-rule last:border-b-0 ${
                        needsScoreHighlight ? "bg-warn-bg/45" : "hover:bg-paper/60"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          disabled={row.attemptCount > 0}
                          onChange={() => toggleSelect(row.studentId)}
                          aria-label={`Pilih ${row.fullName}`}
                          title={
                            row.attemptCount > 0
                              ? "Siswa sudah memiliki percobaan ujian"
                              : undefined
                          }
                          className="w-5 h-5 accent-ink cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-[14px] text-ink">
                        {row.nis}
                      </td>
                      <td className="py-3 px-4 text-[14px] font-semibold text-body">
                        {row.fullName}
                      </td>
                      <td className="py-3 px-4 text-[14px] text-body">
                        {row.className}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={row.initialScore}
                          onChange={(e) =>
                            updateInitialScore(row.studentId, e.target.value)
                          }
                          placeholder="Belum diisi"
                          aria-label={`Nilai awal ${row.fullName}`}
                          className="h-10 w-32 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body placeholder:font-sans placeholder:text-muted/60"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <StatusDot label={statusLabel} tone={statusTone} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bar simpan bawah */}
      <footer className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-body">
          <span className="font-mono text-ink">{selectedCount}</span> siswa dipilih
          mengikuti remedial
        </p>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            disabled={isSaving}
            onClick={() => void saveEnrollments(false)}
          >
            Simpan peserta
          </Button>
          <Button
            variant="primary"
            disabled={isSaving}
            onClick={() => void saveEnrollments(true)}
          >
            {isSaving ? "Menyimpan..." : "Simpan & lanjut ke soal"}
          </Button>
        </div>
      </footer>
    </div>
  );
}
