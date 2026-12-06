"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  RefreshCw,
  RotateCw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot, type StatusTone } from "@/components/ui/status-dot";
import { formatWibDateTime, GRADING_POLICY_LABELS } from "@/lib/export-rekap";
import {
  calculateFinalGrade,
  calculateRawExamScore,
} from "@/lib/grading";
import { sanitizePromptHtml } from "@/lib/question-schema";
import type {
  SessionMonitorData,
  SessionMonitorRow,
} from "@/lib/session-monitor-data";

interface SessionMonitorPanelProps {
  initialMonitor: SessionMonitorData;
}

type StatusFilter = "ALL" | "SUBMITTED" | "PASSED" | "FAILED" | "ACTIVE_OR_PENDING";

function pickDefaultSelectedId(rows: readonly SessionMonitorRow[]): string | null {
  const pending = rows.find((r) => r.enrollmentStatus === "SUBMITTED");
  if (pending) return pending.enrollmentId;
  return rows[0]?.enrollmentId ?? null;
}

function getRowStatusBadge(row: SessionMonitorRow): {
  label: string;
  tone: StatusTone;
} {
  if (row.enrollmentStatus === "GRADED") {
    return row.isPassed
      ? { label: "Tuntas", tone: "pass" }
      : { label: "Belum tuntas", tone: "fail" };
  }
  if (row.enrollmentStatus === "SUBMITTED") {
    return { label: "Koreksi esai", tone: "warn" };
  }
  if (row.enrollmentStatus === "IN_PROGRESS") {
    return { label: "Sedang ujian", tone: "ink" };
  }
  return { label: "Belum mulai", tone: "neutral" };
}

export function SessionMonitorPanel({ initialMonitor }: SessionMonitorPanelProps) {
  const [monitor, setMonitor] = useState<SessionMonitorData>(initialMonitor);
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState<string | null>(() =>
    pickDefaultSelectedId(initialMonitor.rows)
  );

  // State input panel koreksi kanan
  const [draftPoints, setDraftPoints] = useState<Record<string, string>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftInitialScore, setDraftInitialScore] = useState<string>("");
  const [zoomedImages, setZoomedImages] = useState<Record<string, boolean>>({});
  const [rotatedImages, setRotatedImages] = useState<Record<string, number>>({});

  // State aksi API
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [isSavingGrade, setIsSavingGrade] = useState(false);
  const [resettingStudentId, setResettingStudentId] = useState<string | null>(null);
  const [pinModal, setPinModal] = useState<{
    nis: string;
    fullName: string;
    className: string;
    newPin: string;
  } | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedRow = useMemo(
    () =>
      monitor.rows.find((r) => r.enrollmentId === selectedEnrollmentId) ??
      monitor.rows[0] ??
      null,
    [monitor.rows, selectedEnrollmentId]
  );

  // Sinkronkan input form koreksi saat baris siswa yang dipilih berubah
  useEffect(() => {
    if (!selectedRow) return;
    setDraftInitialScore(
      selectedRow.initialScore !== null ? String(selectedRow.initialScore) : ""
    );

    const pointsMap: Record<string, string> = {};
    const notesMap: Record<string, string> = {};
    if (selectedRow.latestCompletedAttempt) {
      for (const item of selectedRow.latestCompletedAttempt.essayAnswers) {
        pointsMap[item.questionId] =
          item.awardedPoints !== null ? String(item.awardedPoints) : "";
        notesMap[item.questionId] = item.graderNote ?? "";
      }
    }
    setDraftPoints(pointsMap);
    setDraftNotes(notesMap);
    setZoomedImages({});
    setRotatedImages({});
  }, [selectedRow]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monitor.rows.filter((row) => {
      if (selectedClassId !== "ALL" && row.classId !== selectedClassId) return false;
      if (statusFilter === "SUBMITTED" && row.enrollmentStatus !== "SUBMITTED") {
        return false;
      }
      if (
        statusFilter === "PASSED" &&
        !(row.enrollmentStatus === "GRADED" && row.isPassed)
      ) {
        return false;
      }
      if (
        statusFilter === "FAILED" &&
        !(row.enrollmentStatus === "GRADED" && !row.isPassed)
      ) {
        return false;
      }
      if (
        statusFilter === "ACTIVE_OR_PENDING" &&
        row.enrollmentStatus !== "IN_PROGRESS" &&
        row.enrollmentStatus !== "NOT_STARTED"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.nis.toLowerCase().includes(q) || row.fullName.toLowerCase().includes(q)
      );
    });
  }, [monitor.rows, selectedClassId, statusFilter, searchQuery]);

  const reloadMonitor = async () => {
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      const response = await fetch(`/api/guru/sessions/${monitor.session.id}/monitor`);
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        monitor?: SessionMonitorData;
      } | null;

      if (!response.ok || !data?.monitor) {
        setErrorMsg(data?.error ?? "Gagal memuat ulang data pemantauan.");
        return;
      }
      setMonitor(data.monitor);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRecalculateMcq = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRecalculating(true);
    try {
      const response = await fetch(
        `/api/guru/sessions/${monitor.session.id}/recalculate-mcq`,
        { method: "POST" }
      );
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        recalculatedAttempts?: number;
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal menghitung ulang nilai PG.");
        return;
      }

      await reloadMonitor();
      setSuccessMsg(
        `Kunci jawaban PG berhasil dihitung ulang untuk ${data?.recalculatedAttempts ?? 0} kiriman siswa.`
      );
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleResetPin = async (row: SessionMonitorRow) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setResettingStudentId(row.studentId);
    try {
      const response = await fetch(`/api/guru/students/${row.studentId}/reset-pin`, {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        newPin?: string;
        student?: { nis: string; fullName: string; className: string };
      } | null;

      if (!response.ok || !data?.newPin || !data.student) {
        setErrorMsg(data?.error ?? "Gagal mereset PIN siswa.");
        return;
      }

      setPinModal({
        nis: data.student.nis,
        fullName: data.student.fullName,
        className: data.student.className,
        newPin: data.newPin,
      });
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setResettingStudentId(null);
    }
  };

  const handleCopyPin = async () => {
    if (!pinModal) return;
    try {
      await navigator.clipboard.writeText(
        `${pinModal.nis} (${pinModal.fullName}) - PIN: ${pinModal.newPin}`
      );
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  // Pratinjau kalkulasi 3 nilai & KKM secara langsung di panel kanan
  const livePreview = useMemo(() => {
    if (!selectedRow?.latestCompletedAttempt) return null;
    const attempt = selectedRow.latestCompletedAttempt;

    let essayTotal = 0;
    for (const item of attempt.essayAnswers) {
      const raw = draftPoints[item.questionId]?.trim().replace(",", ".") ?? "";
      const val = raw === "" ? item.awardedPoints ?? 0 : Number(raw);
      if (Number.isFinite(val) && val >= 0) {
        essayTotal += Math.min(item.maxPoints, val);
      }
    }

    const rawScore = calculateRawExamScore(
      attempt.mcqScore,
      essayTotal,
      monitor.session.totalMaxPoints
    );

    const parsedInitialRaw = draftInitialScore.trim().replace(",", ".");
    const initialNum =
      parsedInitialRaw === "" ? null : Number(parsedInitialRaw);
    const validInitial =
      initialNum !== null &&
      Number.isFinite(initialNum) &&
      initialNum >= 0 &&
      initialNum <= 100
        ? initialNum
        : null;

    const finalCalc = calculateFinalGrade({
      initialScore: validInitial,
      rawRemedialScore: rawScore,
      kkm: monitor.session.kkm,
      policy: monitor.session.gradingPolicy,
    });

    return {
      essayTotal: Math.round(essayTotal * 100) / 100,
      rawScore,
      initialNum: validInitial,
      finalScore: finalCalc.finalScore,
      isPassed: finalCalc.isPassed,
      needsInitialScore: finalCalc.needsInitialScore,
    };
  }, [selectedRow, draftPoints, draftInitialScore, monitor.session]);

  const handleSaveGrade = async (mode: "DRAFT" | "FINAL") => {
    if (!selectedRow?.latestCompletedAttempt) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    const attempt = selectedRow.latestCompletedAttempt;
    const grades: Array<{
      questionId: string;
      awardedPoints: number;
      graderNote: string | null;
    }> = [];

    for (const item of attempt.essayAnswers) {
      const rawVal = draftPoints[item.questionId]?.trim().replace(",", ".") ?? "";
      if (rawVal === "" && mode === "DRAFT") {
        continue;
      }
      const num = rawVal === "" ? 0 : Number(rawVal);
      if (!Number.isFinite(num) || num < 0 || num > item.maxPoints) {
        setErrorMsg(
          `Skor esai soal nomor ${item.orderIndex} harus antara 0 sampai ${item.maxPoints}.`
        );
        return;
      }
      grades.push({
        questionId: item.questionId,
        awardedPoints: num,
        graderNote: draftNotes[item.questionId]?.trim() || null,
      });
    }

    const trimmedInitial = draftInitialScore.trim().replace(",", ".");
    let parsedInitial: number | null = null;
    if (trimmedInitial !== "") {
      const n = Number(trimmedInitial);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        setErrorMsg("Nilai awal harus berupa angka antara 0 dan 100.");
        return;
      }
      parsedInitial = n;
    }

    setIsSavingGrade(true);
    try {
      const response = await fetch(`/api/guru/attempts/${attempt.id}/grade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          grades,
          initialScore: parsedInitial,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal menyimpan penilaian.");
        return;
      }

      await reloadMonitor();
      setSuccessMsg(
        mode === "DRAFT"
          ? `Draf koreksi untuk ${selectedRow.fullName} tersimpan.`
          : `Nilai akhir untuk ${selectedRow.fullName} disimpan.`
      );
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsSavingGrade(false);
    }
  };

  const exportSuffix =
    selectedClassId !== "ALL" ? `&classId=${encodeURIComponent(selectedClassId)}` : "";

  return (
    <div className="flex flex-col gap-5">
      {/* Kartu Ringkasan Status */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Sudah tuntas</span>
          <span className="font-mono text-[26px] font-bold text-pass leading-none">
            {monitor.summary.passed}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Perlu koreksi esai</span>
          <span className="font-mono text-[26px] font-bold text-warn leading-none">
            {monitor.summary.pendingEssay}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">Belum tuntas</span>
          <span className="font-mono text-[26px] font-bold text-fail leading-none">
            {monitor.summary.failed}
          </span>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted">
            Sedang / belum mulai
          </span>
          <span className="font-mono text-[26px] font-bold text-ink leading-none">
            {monitor.summary.inProgress + monitor.summary.notStarted}
          </span>
        </div>
      </section>

      {monitor.summary.needsInitialScore > 0 && (
        <div className="rounded-xl border border-warn-border bg-warn-bg px-4 py-3 text-[14px] text-warn">
          Kebijakan sesi memakai <strong>Rata-rata Awal &amp; Remedial</strong>. Terdapat{" "}
          <strong className="font-mono">{monitor.summary.needsInitialScore}</strong> siswa
          yang belum memiliki <em>Nilai Awal</em> dan perlu dilengkapi di panel koreksi.
        </div>
      )}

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

      {/* Bar Filter & Aksi Pantau */}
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
              Semua kelas ({monitor.rows.length})
            </button>
            {monitor.classes.map((cls) => (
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

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={isRefreshing}
              onClick={() => void reloadMonitor()}
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              <span>Muat ulang</span>
            </Button>

            {monitor.session.mcqMaxPoints > 0 && (
              <Button
                variant="secondary"
                disabled={isRecalculating}
                onClick={() => void handleRecalculateMcq()}
              >
                <span>{isRecalculating ? "Menghitung..." : "Hitung ulang PG"}</span>
              </Button>
            )}

            <a
              href={`/api/guru/sessions/${monitor.session.id}/export?format=xlsx${exportSuffix}`}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Unduh Excel</span>
            </a>

            <a
              href={`/api/guru/sessions/${monitor.session.id}/export?format=csv${exportSuffix}`}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-surface transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>CSV</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-[340px]">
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

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "ALL", label: "Semua status" },
                { key: "SUBMITTED", label: "Koreksi esai" },
                { key: "PASSED", label: "Tuntas" },
                { key: "FAILED", label: "Belum tuntas" },
                { key: "ACTIVE_OR_PENDING", label: "Belum selesai" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`min-h-[38px] px-3 rounded-lg border text-[13px] font-medium cursor-pointer ${
                  statusFilter === opt.key
                    ? "bg-surface border-ink text-ink font-semibold"
                    : "bg-card border-border text-muted hover:text-body"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Workspace 2 Kolom: Tabel Pantau (Kiri) + Panel Koreksi Cepat (Kanan) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_410px] gap-5 items-start">
        {/* Tabel Pantau Transparan sesuai FigCraft 04 */}
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          {filteredRows.length === 0 ? (
            <div className="p-6 text-[14px] text-muted">
              Tidak ada peserta yang cocok dengan filter saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border bg-surface/60">
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      NIS
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Nama &amp; kelas
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Awal
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Mentah
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Akhir
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Tab
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                      Status
                    </th>
                    <th className="py-3.5 px-4 text-[13px] font-semibold text-muted text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => {
                    const isSelected = selectedRow?.enrollmentId === row.enrollmentId;
                    const badge = getRowStatusBadge(row);

                    return (
                      <tr
                        key={row.enrollmentId}
                        onClick={() => setSelectedEnrollmentId(row.enrollmentId)}
                        className={`border-b border-rule last:border-b-0 cursor-pointer transition-colors ${
                          isSelected ? "bg-surface/80" : "hover:bg-paper/60"
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-[13px] text-ink">
                          {row.nis}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-[14px] font-semibold text-body">
                            {row.fullName}
                          </div>
                          <div className="text-[13px] text-muted">{row.className}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[14px] text-body">
                          {row.initialScore !== null ? row.initialScore : "—"}
                        </td>
                        <td className="py-3 px-4 font-mono text-[14px] text-body">
                          {row.rawRemedialScore !== null ? row.rawRemedialScore : "—"}
                        </td>
                        <td className="py-3 px-4 font-mono text-[14px] font-bold text-ink">
                          {row.finalScore !== null ? row.finalScore : "—"}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono text-[14px] ${
                            row.totalTabSwitches > 0
                              ? "font-bold text-warn"
                              : "text-muted"
                          }`}
                        >
                          {row.totalTabSwitches}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusDot label={badge.label} tone={badge.tone} />
                            {row.needsInitialScore && (
                              <span className="text-[13px] font-medium text-warn">
                                Butuh nilai awal
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="py-3 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedEnrollmentId(row.enrollmentId)}
                              className="min-h-[38px] px-3 rounded-lg border border-border bg-card text-[13px] font-semibold text-ink hover:bg-surface cursor-pointer"
                            >
                              {row.enrollmentStatus === "SUBMITTED"
                                ? "Koreksi"
                                : "Detail"}
                            </button>
                            <button
                              type="button"
                              disabled={resettingStudentId === row.studentId}
                              onClick={() => void handleResetPin(row)}
                              title="Reset PIN masuk siswa (1 klik)"
                              aria-label={`Reset PIN ${row.fullName}`}
                              className="min-h-[38px] px-2.5 rounded-lg border border-border bg-card text-[13px] font-semibold text-body hover:bg-surface cursor-pointer disabled:opacity-50"
                            >
                              <KeyRound className="w-4 h-4" strokeWidth={1.75} />
                            </button>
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

        {/* Panel Koreksi Esai Cepat & Kalkulasi KKM */}
        <aside className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 sticky top-6">
          {!selectedRow ? (
            <p className="text-[14px] text-muted">
              Pilih salah satu baris siswa untuk melihat rincian atau mengoreksi esai.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-rule">
                <div>
                  <p className="font-mono text-[13px] text-ink">
                    {selectedRow.nis} · {selectedRow.className}
                  </p>
                  <h2 className="text-[18px] font-bold text-body mt-0.5">
                    {selectedRow.fullName}
                  </h2>
                  {selectedRow.latestCompletedAttempt && (
                    <p className="text-[13px] text-muted mt-0.5">
                      Percobaan ke-{selectedRow.latestCompletedAttempt.attemptNumber} ·{" "}
                      {formatWibDateTime(
                        selectedRow.latestCompletedAttempt.submittedAtIso
                      )}
                    </p>
                  )}
                </div>

                <Button
                  variant="secondary"
                  disabled={resettingStudentId === selectedRow.studentId}
                  onClick={() => void handleResetPin(selectedRow)}
                >
                  <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>PIN</span>
                </Button>
              </div>

              {!selectedRow.latestCompletedAttempt ? (
                <div className="bg-paper border border-rule rounded-xl p-4 text-[14px] text-muted leading-[1.5]">
                  {selectedRow.hasInProgressAttempt
                    ? "Siswa sedang mengerjakan ujian remedial dan belum menekan tombol Kumpulkan."
                    : "Siswa belum memulai ujian remedial ini."}
                </div>
              ) : (
                <>
                  {/* Pratinjau 3 Nilai & Kalkulator KKM Live */}
                  {livePreview && (
                    <div className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-muted">
                          Pratinjau KKM {monitor.session.kkm} ·{" "}
                          {GRADING_POLICY_LABELS[monitor.session.gradingPolicy]}
                        </span>
                        <StatusDot
                          label={livePreview.isPassed ? "Tuntas" : "Belum tuntas"}
                          tone={livePreview.isPassed ? "pass" : "fail"}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div>
                          <span className="text-[13px] text-muted block">Nilai awal</span>
                          <span className="font-mono text-[18px] font-bold text-body">
                            {livePreview.initialNum !== null
                              ? livePreview.initialNum
                              : "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[13px] text-muted block">Skor mentah</span>
                          <span className="font-mono text-[18px] font-bold text-ink">
                            {livePreview.rawScore}
                          </span>
                        </div>
                        <div>
                          <span className="text-[13px] text-muted block">Nilai akhir</span>
                          <span className="font-mono text-[18px] font-bold text-body">
                            {livePreview.finalScore}
                          </span>
                        </div>
                      </div>

                      <div className="text-[13px] text-muted border-t border-rule pt-2 flex items-center justify-between">
                        <span>
                          PG: <strong className="font-mono">{selectedRow.latestCompletedAttempt.mcqScore}</strong> /{" "}
                          {monitor.session.mcqMaxPoints}
                        </span>
                        <span>
                          Esai: <strong className="font-mono">{livePreview.essayTotal}</strong> /{" "}
                          {monitor.session.essayMaxPoints}
                        </span>
                        <span>
                          Tab: <strong className="font-mono">{selectedRow.totalTabSwitches}x</strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Edit Nilai Awal Inline */}
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="panel-initial-score"
                      className="text-[13px] font-medium text-muted"
                    >
                      Nilai awal ujian utama (opsional)
                    </label>
                    <input
                      id="panel-initial-score"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={draftInitialScore}
                      onChange={(e) => setDraftInitialScore(e.target.value)}
                      placeholder="Kosongkan jika tidak diisi"
                      className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
                    />
                  </div>

                  {/* Daftar Soal Esai untuk Dikoreksi */}
                  {selectedRow.latestCompletedAttempt.essayAnswers.length > 0 ? (
                    <div className="flex flex-col gap-4 max-h-[460px] overflow-y-auto pr-1">
                      {selectedRow.latestCompletedAttempt.essayAnswers.map((item) => {
                        const isZoomed = Boolean(zoomedImages[item.questionId]);
                        const rotation = rotatedImages[item.questionId] ?? 0;

                        return (
                          <div
                            key={item.questionId}
                            className="border border-border rounded-xl p-3.5 bg-paper/55 flex flex-col gap-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[13px] font-bold text-ink">
                                Soal No. {item.orderIndex} (Esai)
                              </span>
                              <span className="font-mono text-[13px] text-muted">
                                Maks. {item.maxPoints} poin
                              </span>
                            </div>

                            <div
                              className="text-[14px] text-body leading-[1.45]"
                              dangerouslySetInnerHTML={{
                                __html: sanitizePromptHtml(item.promptHtml),
                              }}
                            />

                            {item.imageUrl && (
                              <div className="flex flex-col gap-2">
                                <div className="overflow-auto rounded-lg border border-border bg-card p-2 flex justify-center">
                                  <img
                                    src={item.imageUrl}
                                    alt={`Lampiran soal ${item.orderIndex}`}
                                    style={{
                                      transform: `rotate(${rotation}deg) scale(${
                                        isZoomed ? 1.35 : 1
                                      })`,
                                      transition: "transform 150ms ease",
                                    }}
                                    className="max-h-48 object-contain"
                                  />
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomedImages((prev) => ({
                                        ...prev,
                                        [item.questionId]: !prev[item.questionId],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-border bg-card text-[13px] font-medium text-ink cursor-pointer"
                                  >
                                    {isZoomed ? (
                                      <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    ) : (
                                      <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    )}
                                    <span>{isZoomed ? "Perkecil" : "Perbesar"}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRotatedImages((prev) => ({
                                        ...prev,
                                        [item.questionId]:
                                          ((prev[item.questionId] ?? 0) + 90) % 360,
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg border border-border bg-card text-[13px] font-medium text-ink cursor-pointer"
                                  >
                                    <RotateCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                                    <span>Putar 90°</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {item.rubricNote && (
                              <p className="text-[13px] text-muted bg-surface rounded-lg px-3 py-2">
                                <strong>Rubrik:</strong> {item.rubricNote}
                              </p>
                            )}

                            <div className="bg-card border border-rule rounded-lg p-3 text-[14px] text-body whitespace-pre-wrap">
                              {item.essayAnswer && item.essayAnswer.trim()
                                ? item.essayAnswer
                                : "(Siswa tidak mengisi jawaban pada soal ini)"}
                            </div>

                            <div className="grid grid-cols-[120px_1fr] gap-2 items-center">
                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={`score-${item.questionId}`}
                                  className="text-[13px] font-medium text-muted"
                                >
                                  Skor esai
                                </label>
                                <input
                                  id={`score-${item.questionId}`}
                                  type="number"
                                  min={0}
                                  max={item.maxPoints}
                                  step="0.5"
                                  value={draftPoints[item.questionId] ?? ""}
                                  onChange={(e) =>
                                    setDraftPoints((prev) => ({
                                      ...prev,
                                      [item.questionId]: e.target.value,
                                    }))
                                  }
                                  placeholder={`0–${item.maxPoints}`}
                                  className="h-10 px-2.5 rounded-lg border border-border bg-card font-mono text-[14px] font-bold text-body"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label
                                  htmlFor={`note-${item.questionId}`}
                                  className="text-[13px] font-medium text-muted"
                                >
                                  Catatan guru (opsional)
                                </label>
                                <input
                                  id={`note-${item.questionId}`}
                                  type="text"
                                  value={draftNotes[item.questionId] ?? ""}
                                  onChange={(e) =>
                                    setDraftNotes((prev) => ({
                                      ...prev,
                                      [item.questionId]: e.target.value,
                                    }))
                                  }
                                  placeholder="Arsip koreksi internal"
                                  className="h-10 px-2.5 rounded-lg border border-border bg-card text-[13px] text-body"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[13px] text-muted">
                      Sesi ini berisi soal Pilihan Ganda saja (dinilai otomatis oleh
                      sistem). Anda tetap dapat memperbarui Nilai Awal di atas bila perlu.
                    </p>
                  )}

                  {/* Aksi Simpan Draf & Simpan Nilai Akhir */}
                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-rule">
                    {selectedRow.latestCompletedAttempt.essayAnswers.length > 0 && (
                      <Button
                        variant="secondary"
                        disabled={isSavingGrade}
                        onClick={() => void handleSaveGrade("DRAFT")}
                      >
                        Simpan draf
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      fullWidth={
                        selectedRow.latestCompletedAttempt.essayAnswers.length === 0
                      }
                      disabled={isSavingGrade}
                      onClick={() => void handleSaveGrade("FINAL")}
                      className="flex-1"
                    >
                      {isSavingGrade ? "Menyimpan..." : "Simpan nilai akhir"}
                    </Button>
                  </div>
                </>
              )}
            </>
          )}
        </aside>
      </div>

      {/* Modal PIN Baru 1-Klik */}
      {pinModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="monitor-pin-title"
          className="fixed inset-0 z-50 bg-body/40 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border rounded-xl max-w-[400px] w-full p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="monitor-pin-title" className="text-[18px] font-bold text-body">
                  PIN siswa berhasil direset
                </h3>
                <p className="text-[13px] text-muted mt-1">
                  Berikan PIN 6 digit berikut kepada siswa agar langsung bisa masuk ulang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPinModal(null)}
                aria-label="Tutup dialog PIN"
                className="p-1 text-muted hover:text-body cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="bg-surface border border-border rounded-xl p-4 flex flex-col gap-1 text-center">
              <span className="text-[14px] font-semibold text-body">
                {pinModal.fullName}
              </span>
              <span className="font-mono text-[13px] text-muted">
                NIS {pinModal.nis} · {pinModal.className}
              </span>
              <span className="font-mono text-[28px] font-bold tracking-[0.22em] text-ink mt-2">
                {pinModal.newPin}
              </span>
            </div>

            <div className="flex gap-2.5">
              <Button variant="secondary" fullWidth onClick={handleCopyPin}>
                {copiedPin ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Salin PIN</span>
                  </>
                )}
              </Button>
              <Button variant="primary" fullWidth onClick={() => setPinModal(null)}>
                Selesai
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
