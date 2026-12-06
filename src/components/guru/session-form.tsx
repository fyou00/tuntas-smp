"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface SubjectOption {
  id: string;
  name: string;
  defaultKkm: number;
}

export interface SessionFormInitialData {
  id: string;
  subjectId: string;
  title: string;
  description: string | null;
  mode: "SCHEDULED" | "TAKE_HOME";
  kkm: number;
  gradingPolicy: "MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST";
  maxAttempts: number;
  durationMinutes: number | null;
  startAt: string | null;
  endAt: string | null;
  accessToken: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  trackTabSwitch: boolean;
  maxTabViolations: number | null;
  showScoreToStudent: boolean;
}

interface SessionFormProps {
  subjects: SubjectOption[];
  initialSession?: SessionFormInitialData;
}

const POLICY_OPTIONS: Array<{
  value: "MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST";
  label: string;
  description: string;
}> = [
  {
    value: "MAX_KKM",
    label: "Maksimal KKM / KKTP (bawaan)",
    description:
      "Jika skor remedial mencapai KKM, nilai akhir rapor dicatat tepat sebesar KKM.",
  },
  {
    value: "AVERAGE",
    label: "Rata-rata nilai awal & remedial",
    description:
      "Mengambil rata-rata antara nilai awal ujian utama dan skor hasil remedial.",
  },
  {
    value: "HIGHEST",
    label: "Nilai tertinggi",
    description:
      "Memilih nilai paling tinggi antara nilai awal dan skor hasil remedial.",
  },
  {
    value: "LATEST",
    label: "Skor remedial terbaru",
    description:
      "Menggunakan langsung skor remedial dari percobaan terakhir yang dinilai.",
  },
];

const TOKEN_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generateClientToken(): string {
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += TOKEN_CHARS[Math.floor(Math.random() * TOKEN_CHARS.length)];
  }
  return out;
}

function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function SessionForm({ subjects, initialSession }: SessionFormProps) {
  const router = useRouter();
  const isEdit = Boolean(initialSession);

  const defaultSubject = subjects[0];
  const [subjectId, setSubjectId] = useState(
    initialSession?.subjectId ?? defaultSubject?.id ?? ""
  );
  const [title, setTitle] = useState(initialSession?.title ?? "");
  const [description, setDescription] = useState(initialSession?.description ?? "");
  const [kkm, setKkm] = useState<number>(
    initialSession?.kkm ?? defaultSubject?.defaultKkm ?? 75
  );
  const [gradingPolicy, setGradingPolicy] = useState<
    "MAX_KKM" | "AVERAGE" | "HIGHEST" | "LATEST"
  >(initialSession?.gradingPolicy ?? "MAX_KKM");
  const [maxAttempts, setMaxAttempts] = useState<number>(
    initialSession?.maxAttempts ?? 2
  );
  const [showScoreToStudent, setShowScoreToStudent] = useState<boolean>(
    initialSession?.showScoreToStudent ?? true
  );

  const [mode, setMode] = useState<"SCHEDULED" | "TAKE_HOME">(
    initialSession?.mode ?? "SCHEDULED"
  );
  const [durationMinutes, setDurationMinutes] = useState<string>(
    initialSession?.durationMinutes ? String(initialSession.durationMinutes) : "45"
  );
  const [startAt, setStartAt] = useState<string>(
    toLocalDateTimeInput(initialSession?.startAt)
  );
  const [endAt, setEndAt] = useState<string>(
    toLocalDateTimeInput(initialSession?.endAt)
  );
  const [accessToken, setAccessToken] = useState<string>(
    initialSession?.accessToken ?? ""
  );

  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(
    initialSession?.shuffleQuestions ?? false
  );
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(
    initialSession?.shuffleOptions ?? false
  );
  const [trackTabSwitch, setTrackTabSwitch] = useState<boolean>(
    initialSession?.trackTabSwitch ?? true
  );
  const [maxTabViolations, setMaxTabViolations] = useState<string>(
    initialSession?.maxTabViolations ? String(initialSession.maxTabViolations) : ""
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubjectChange = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    if (!isEdit) {
      const found = subjects.find((s) => s.id === nextSubjectId);
      if (found) {
        setKkm(found.defaultKkm);
      }
    }
  };

  const submitForm = async (goToParticipants: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    try {
      const payload = {
        subjectId,
        title: title.trim(),
        description: description.trim() || null,
        mode,
        kkm,
        gradingPolicy,
        maxAttempts,
        durationMinutes: durationMinutes.trim() ? Number(durationMinutes) : null,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        endAt: endAt ? new Date(endAt).toISOString() : null,
        accessToken: accessToken.trim().toUpperCase() || null,
        shuffleQuestions,
        shuffleOptions,
        trackTabSwitch,
        maxTabViolations:
          trackTabSwitch && maxTabViolations.trim()
            ? Number(maxTabViolations)
            : null,
        showScoreToStudent,
      };

      const url = initialSession
        ? `/api/guru/sessions/${initialSession.id}`
        : "/api/guru/sessions";
      const method = initialSession ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        session?: { id: string };
      } | null;

      if (!response.ok || !data?.session) {
        setErrorMsg(data?.error ?? "Gagal menyimpan pengaturan sesi.");
        return;
      }

      if (goToParticipants || !initialSession) {
        router.push(`/guru/sesi/${data.session.id}/peserta`);
        router.refresh();
        return;
      }

      setSuccessMsg("Pengaturan sesi berhasil diperbarui.");
      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitForm(true);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {errorMsg && (
        <div
          role="status"
          className="rounded-xl border border-fail-border bg-fail-bg px-4 py-3 text-[14px] font-medium text-fail"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-xl border border-pass-border bg-pass-bg px-4 py-3 text-[14px] font-medium text-pass"
        >
          {successMsg}
        </div>
      )}

      {/* Bagian 1: Informasi Umum */}
      <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
        <h2 className="text-[17px] font-bold text-body">Informasi umum sesi</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-subject" className="text-[13px] font-medium text-muted">
              Mata pelajaran
            </label>
            <select
              id="session-subject"
              required
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            >
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name} (KKM bawaan {subject.defaultKkm})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-title" className="text-[13px] font-medium text-muted">
              Judul sesi remedial
            </label>
            <input
              id="session-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: PTS Matematika — Bab Aljabar"
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="session-desc" className="text-[13px] font-medium text-muted">
            Catatan petunjuk untuk siswa (opsional)
          </label>
          <textarea
            id="session-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Kerjakan seluruh soal dengan teliti tanpa membuka buku catatan."
            className="p-3 rounded-lg border border-border bg-card text-[14px] text-body"
          />
        </div>
      </section>

      {/* Bagian 2: Aturan Nilai KKM/KKTP */}
      <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
        <h2 className="text-[17px] font-bold text-body">Aturan nilai KKM / KKTP</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-kkm" className="text-[13px] font-medium text-muted">
              Batas ketuntasan (KKM / KKTP)
            </label>
            <input
              id="session-kkm"
              type="number"
              min={1}
              max={100}
              required
              value={kkm}
              onChange={(e) => setKkm(Number(e.target.value))}
              className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[15px] font-semibold text-body"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-attempts" className="text-[13px] font-medium text-muted">
              Batas maksimal percobaan siswa
            </label>
            <select
              id="session-attempts"
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value))}
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            >
              <option value={1}>1 kali percobaan</option>
              <option value={2}>2 kali percobaan</option>
              <option value={3}>3 kali percobaan</option>
              <option value={99}>Hingga tuntas (maks. 99 kali)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-muted">
            Kebijakan nilai akhir rapor (di buku nilai guru)
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {POLICY_OPTIONS.map((opt) => {
              const selected = gradingPolicy === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`rounded-xl border p-3.5 cursor-pointer flex items-start gap-3 transition-colors ${
                    selected
                      ? "border-ink bg-surface/80"
                      : "border-border bg-card hover:bg-paper"
                  }`}
                >
                  <input
                    type="radio"
                    name="gradingPolicy"
                    value={opt.value}
                    checked={selected}
                    onChange={() => setGradingPolicy(opt.value)}
                    className="mt-1 accent-ink"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-semibold text-body">
                      {opt.label}
                    </span>
                    <span className="text-[13px] text-muted leading-[1.4]">
                      {opt.description}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 text-[14px] text-body cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={showScoreToStudent}
            onChange={(e) => setShowScoreToStudent(e.target.checked)}
            className="w-4 h-4 accent-ink"
          />
          <span>Tampilkan langsung hasil skor remedial kepada siswa setelah selesai</span>
        </label>
      </section>

      {/* Bagian 3: Mode Pelaksanaan & Pengawasan */}
      <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
        <h2 className="text-[17px] font-bold text-body">
          Mode pelaksanaan &amp; pengawasan
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label
            className={`rounded-xl border p-3.5 cursor-pointer flex items-start gap-3 ${
              mode === "SCHEDULED"
                ? "border-ink bg-surface/80"
                : "border-border bg-card hover:bg-paper"
            }`}
          >
            <input
              type="radio"
              name="sessionMode"
              value="SCHEDULED"
              checked={mode === "SCHEDULED"}
              onChange={() => {
                setMode("SCHEDULED");
                if (!durationMinutes) setDurationMinutes("45");
              }}
              className="mt-1 accent-ink"
            />
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-semibold text-body">
                Terjadwal di sekolah
              </span>
              <span className="text-[13px] text-muted">
                Wajib memakai timer hitung mundur (menit) dan cocok untuk lab/kelas.
              </span>
            </div>
          </label>

          <label
            className={`rounded-xl border p-3.5 cursor-pointer flex items-start gap-3 ${
              mode === "TAKE_HOME"
                ? "border-ink bg-surface/80"
                : "border-border bg-card hover:bg-paper"
            }`}
          >
            <input
              type="radio"
              name="sessionMode"
              value="TAKE_HOME"
              checked={mode === "TAKE_HOME"}
              onChange={() => setMode("TAKE_HOME")}
              className="mt-1 accent-ink"
            />
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-semibold text-body">
                Mandiri dari rumah
              </span>
              <span className="text-[13px] text-muted">
                Siswa mengerjakan sebelum batas waktu berakhir (timer opsional).
              </span>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-duration" className="text-[13px] font-medium text-muted">
              Durasi (menit) {mode === "SCHEDULED" ? "*" : "(opsional)"}
            </label>
            <input
              id="session-duration"
              type="number"
              min={5}
              max={300}
              required={mode === "SCHEDULED"}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder={mode === "TAKE_HOME" ? "Tanpa timer" : "45"}
              className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-start" className="text-[13px] font-medium text-muted">
              Waktu buka (opsional)
            </label>
            <input
              id="session-start"
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-end" className="text-[13px] font-medium text-muted">
              Batas waktu tutup (opsional)
            </label>
            <input
              id="session-end"
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-token" className="text-[13px] font-medium text-muted">
              Token sesi (opsional)
            </label>
            <div className="flex gap-2">
              <input
                id="session-token"
                type="text"
                maxLength={10}
                value={accessToken}
                onChange={(e) =>
                  setAccessToken(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                }
                placeholder="Tanpa token"
                className="h-11 w-full px-3 rounded-lg border border-border bg-card font-mono text-[14px] font-semibold tracking-wider text-body"
              />
              <Button
                variant="secondary"
                type="button"
                title="Buat token acak 6 karakter"
                onClick={() => setAccessToken(generateClientToken())}
                className="px-3 shrink-0"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        </div>

        <div className="border-t border-rule pt-4 flex flex-col gap-3">
          <label className="inline-flex items-center gap-2.5 text-[14px] text-body cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="w-4 h-4 accent-ink"
            />
            <span>Acak urutan soal untuk setiap siswa</span>
          </label>

          <label className="inline-flex items-center gap-2.5 text-[14px] text-body cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleOptions}
              onChange={(e) => setShuffleOptions(e.target.checked)}
              className="w-4 h-4 accent-ink"
            />
            <span>Acak urutan opsi A–D pada soal pilihan ganda</span>
          </label>

          <label className="inline-flex items-center gap-2.5 text-[14px] text-body cursor-pointer">
            <input
              type="checkbox"
              checked={trackTabSwitch}
              onChange={(e) => setTrackTabSwitch(e.target.checked)}
              className="w-4 h-4 accent-ink"
            />
            <span>Catat perpindahan tab / keluar layar selama ujian berlangsung</span>
          </label>

          {trackTabSwitch && (
            <div className="pl-6 flex flex-col sm:flex-row sm:items-center gap-2">
              <label htmlFor="session-max-tab" className="text-[13px] text-muted">
                Otomatis kumpulkan jawaban setelah pindah tab sebanyak (kosongkan jika
                hanya mencatat log):
              </label>
              <input
                id="session-max-tab"
                type="number"
                min={1}
                max={20}
                value={maxTabViolations}
                onChange={(e) => setMaxTabViolations(e.target.value)}
                placeholder="Mis. 5"
                className="h-10 w-28 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
              />
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        {isEdit && (
          <Button
            variant="secondary"
            disabled={isSaving}
            onClick={() => void submitForm(false)}
          >
            Simpan perubahan saja
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={isSaving}>
          {isSaving ? "Menyimpan..." : "Simpan & pilih peserta"}
        </Button>
      </div>
    </form>
  );
}
