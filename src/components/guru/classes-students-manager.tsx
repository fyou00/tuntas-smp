"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Download,
  KeyRound,
  Plus,
  Printer,
  Search,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";

export interface ClassGroupItem {
  id: string;
  name: string;
  gradeLevel: number;
  academicYear: string;
  _count: {
    students: number;
  };
}

export interface StudentItem {
  id: string;
  nis: string;
  fullName: string;
  classId: string;
  isActive: boolean;
  classGroup: {
    id: string;
    name: string;
    gradeLevel: number;
    academicYear: string;
  };
}

interface GeneratedPinModalState {
  title: string;
  subtitle: string;
  items: Array<{
    nis: string;
    fullName: string;
    className: string;
    pin: string;
  }>;
  skipped?: Array<{ rowNumber: number; nis: string; fullName: string; reason: string }>;
  errors?: Array<{ rowNumber: number; reason: string }>;
}

interface ClassesStudentsManagerProps {
  initialClasses: ClassGroupItem[];
  initialStudents: StudentItem[];
}

export function ClassesStudentsManager({
  initialClasses,
  initialStudents,
}: ClassesStudentsManagerProps) {
  const [classes, setClasses] = useState<ClassGroupItem[]>(initialClasses);
  const [students, setStudents] = useState<StudentItem[]>(initialStudents);

  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  const [activePanel, setActivePanel] = useState<"none" | "class" | "student" | "import">(
    "none"
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Form tambah kelas
  const [className, setClassName] = useState("");
  const [gradeLevel, setGradeLevel] = useState<number>(8);
  const [academicYear, setAcademicYear] = useState("2025/2026");
  const [isSavingClass, setIsSavingClass] = useState(false);

  // Form tambah siswa
  const [studentNis, setStudentNis] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentClassId, setStudentClassId] = useState(initialClasses[0]?.id ?? "");
  const [studentCustomPin, setStudentCustomPin] = useState("");
  const [isSavingStudent, setIsSavingStudent] = useState(false);

  // Form impor CSV / Excel
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importYear, setImportYear] = useState("2025/2026");
  const [isImporting, setIsImporting] = useState(false);

  // Aksi baris siswa
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [pinModal, setPinModal] = useState<GeneratedPinModalState | null>(null);
  const [copiedPinText, setCopiedPinText] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      if (!showInactive && !student.isActive) return false;
      if (selectedClassId !== "ALL" && student.classId !== selectedClassId) return false;
      if (!q) return true;
      return (
        student.nis.toLowerCase().includes(q) ||
        student.fullName.toLowerCase().includes(q)
      );
    });
  }, [students, selectedClassId, searchQuery, showInactive]);

  const reloadMasterData = async () => {
    const [clsRes, stdRes] = await Promise.all([
      fetch("/api/guru/classes"),
      fetch("/api/guru/students?includeInactive=true"),
    ]);

    if (clsRes.ok) {
      const clsData = (await clsRes.json()) as { classes: ClassGroupItem[] };
      setClasses(clsData.classes);
      if (!studentClassId && clsData.classes[0]) {
        setStudentClassId(clsData.classes[0].id);
      }
    }
    if (stdRes.ok) {
      const stdData = (await stdRes.json()) as { students: StudentItem[] };
      setStudents(stdData.students);
    }
  };

  const handleCreateClass = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setIsSavingClass(true);

    try {
      const response = await fetch("/api/guru/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: className.trim(),
          gradeLevel,
          academicYear: academicYear.trim(),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        classGroup?: ClassGroupItem;
      } | null;

      if (!response.ok || !data?.classGroup) {
        setFeedbackError(data?.error ?? "Gagal menambahkan kelas.");
        return;
      }

      setClasses((prev) => [...prev, data.classGroup!]);
      if (!studentClassId) {
        setStudentClassId(data.classGroup.id);
      }
      setClassName("");
      setActivePanel("none");
      setFeedbackSuccess(`Kelas ${data.classGroup.name} berhasil ditambahkan.`);
    } catch {
      setFeedbackError("Tidak dapat terhubung ke server.");
    } finally {
      setIsSavingClass(false);
    }
  };

  const handleCreateStudent = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setIsSavingStudent(true);

    try {
      const payload: Record<string, string> = {
        nis: studentNis.trim(),
        fullName: studentName.trim(),
        classId: studentClassId,
      };
      if (studentCustomPin.trim()) {
        payload.pin = studentCustomPin.trim();
      }

      const response = await fetch("/api/guru/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        student?: StudentItem;
        generatedPin?: string;
      } | null;

      if (!response.ok || !data?.student || !data.generatedPin) {
        setFeedbackError(data?.error ?? "Gagal menambahkan siswa.");
        return;
      }

      await reloadMasterData();
      setStudentNis("");
      setStudentName("");
      setStudentCustomPin("");
      setActivePanel("none");
      setPinModal({
        title: "Akun siswa berhasil dibuat",
        subtitle:
          "Catat atau bagikan PIN masuk berikut kepada siswa. Demi keamanan, PIN hanya ditampilkan satu kali.",
        items: [
          {
            nis: data.student.nis,
            fullName: data.student.fullName,
            className: data.student.classGroup.name,
            pin: data.generatedPin,
          },
        ],
      });
    } catch {
      setFeedbackError("Tidak dapat terhubung ke server.");
    } finally {
      setIsSavingStudent(false);
    }
  };

  const handleImportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      setFeedbackError("Pilih berkas CSV atau Excel terlebih dahulu.");
      return;
    }

    setFeedbackError(null);
    setFeedbackSuccess(null);
    setIsImporting(true);

    try {
      const formData = new FormData();
      formData.append("file", importFile);
      formData.append("academicYear", importYear.trim() || "2025/2026");

      const response = await fetch("/api/guru/students/import", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        createdCount?: number;
        skippedCount?: number;
        createdStudents?: Array<{
          id: string;
          nis: string;
          fullName: string;
          className: string;
          pin: string;
        }>;
        skipped?: Array<{ rowNumber: number; nis: string; fullName: string; reason: string }>;
        errors?: Array<{ rowNumber: number; reason: string }>;
      } | null;

      if (!response.ok || !data) {
        setFeedbackError(data?.error ?? "Gagal mengimpor data siswa.");
        return;
      }

      await reloadMasterData();
      setImportFile(null);
      setActivePanel("none");

      if ((data.createdStudents?.length ?? 0) > 0) {
        setPinModal({
          title: `Impor selesai: ${data.createdCount} siswa ditambahkan`,
          subtitle:
            "Simpan atau cetak daftar PIN berikut untuk dibagikan kepada siswa di kelas.",
          items: data.createdStudents ?? [],
          skipped: data.skipped,
          errors: data.errors,
        });
      } else {
        setFeedbackSuccess(
          `Tidak ada siswa baru ditambahkan (${data.skippedCount ?? 0} dilewati karena sudah terdaftar).`
        );
      }
    } catch {
      setFeedbackError("Tidak dapat terhubung ke server saat mengimpor.");
    } finally {
      setIsImporting(false);
    }
  };

  const handleResetPin = async (student: StudentItem) => {
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setBusyStudentId(student.id);

    try {
      const response = await fetch(`/api/guru/students/${student.id}/reset-pin`, {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        newPin?: string;
        student?: { nis: string; fullName: string; className: string };
      } | null;

      if (!response.ok || !data?.newPin || !data.student) {
        setFeedbackError(data?.error ?? "Gagal mereset PIN siswa.");
        return;
      }

      setPinModal({
        title: "PIN siswa berhasil direset",
        subtitle:
          "Berikan PIN 6 digit baru ini kepada siswa yang bersangkutan. PIN lama langsung tidak berlaku.",
        items: [
          {
            nis: data.student.nis,
            fullName: data.student.fullName,
            className: data.student.className,
            pin: data.newPin,
          },
        ],
      });
    } catch {
      setFeedbackError("Tidak dapat terhubung ke server.");
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleToggleActive = async (student: StudentItem) => {
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setBusyStudentId(student.id);

    try {
      const response = await fetch(`/api/guru/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !student.isActive }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        student?: StudentItem;
      } | null;

      if (!response.ok || !data?.student) {
        setFeedbackError(data?.error ?? "Gagal mengubah status siswa.");
        return;
      }

      setStudents((prev) =>
        prev.map((item) => (item.id === student.id ? data.student! : item))
      );
      setFeedbackSuccess(
        `Status ${student.fullName} diubah menjadi ${
          data.student.isActive ? "Aktif" : "Nonaktif"
        }.`
      );
    } catch {
      setFeedbackError("Tidak dapat terhubung ke server.");
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const csvContent = [
      "NIS,Nama,Kelas",
      "20240901,Nadia Putri,VIII-B",
      "20240902,Bagas Mahendra,VIII-B",
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "template-impor-siswa-tuntas-smp.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyPins = async () => {
    if (!pinModal) return;
    const text = pinModal.items
      .map((item) => `${item.nis}\t${item.fullName}\t${item.className}\tPIN: ${item.pin}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPinText(true);
      setTimeout(() => setCopiedPinText(false), 2000);
    } catch {
      // Abaikan jika browser memblokir akses clipboard otomatis
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
            Kelas dan siswa
          </h1>
          <p className="text-[14px] text-muted">
            Data master bersama seluruh guru mapel. Impor daftar siswa dan reset PIN
            dengan satu klik.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            onClick={() =>
              setActivePanel(activePanel === "class" ? "none" : "class")
            }
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Tambah kelas</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              setActivePanel(activePanel === "import" ? "none" : "import")
            }
          >
            <Upload className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Impor CSV / Excel</span>
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              setActivePanel(activePanel === "student" ? "none" : "student")
            }
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Tambah siswa</span>
          </Button>
        </div>
      </header>

      {(feedbackError || feedbackSuccess) && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-[14px] font-medium flex items-center justify-between gap-3 print:hidden ${
            feedbackError
              ? "bg-fail-bg border-fail-border text-fail"
              : "bg-pass-bg border-pass-border text-pass"
          }`}
        >
          <span>{feedbackError ?? feedbackSuccess}</span>
          <button
            type="button"
            onClick={() => {
              setFeedbackError(null);
              setFeedbackSuccess(null);
            }}
            aria-label="Tutup pemberitahuan"
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Panel Tambah Kelas */}
      {activePanel === "class" && (
        <form
          onSubmit={handleCreateClass}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-body">Tambah kelas baru</h2>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="text-[13px] font-medium text-muted hover:text-body cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="class-name" className="text-[13px] font-medium text-muted">
                Nama kelas
              </label>
              <input
                id="class-name"
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: VIII-B"
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="class-grade" className="text-[13px] font-medium text-muted">
                Tingkat SMP
              </label>
              <select
                id="class-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(Number(e.target.value))}
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              >
                <option value={7}>Kelas VII</option>
                <option value={8}>Kelas VIII</option>
                <option value={9}>Kelas IX</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="class-year" className="text-[13px] font-medium text-muted">
                Tahun ajaran
              </label>
              <input
                id="class-year"
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025/2026"
                className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setActivePanel("none")}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={isSavingClass}>
              {isSavingClass ? "Menyimpan..." : "Simpan kelas"}
            </Button>
          </div>
        </form>
      )}

      {/* Panel Tambah Siswa */}
      {activePanel === "student" && (
        <form
          onSubmit={handleCreateStudent}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-body">Tambah siswa baru</h2>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="text-[13px] font-medium text-muted hover:text-body cursor-pointer"
            >
              Tutup
            </button>
          </div>

          {classes.length === 0 ? (
            <p className="text-[14px] text-warn">
              Belum ada kelas terdaftar. Tambahkan minimal satu kelas terlebih dahulu
              atau gunakan menu Impor CSV / Excel untuk membuat kelas otomatis.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="student-nis" className="text-[13px] font-medium text-muted">
                    NIS / NISN
                  </label>
                  <input
                    id="student-nis"
                    type="text"
                    required
                    value={studentNis}
                    onChange={(e) => setStudentNis(e.target.value)}
                    placeholder="20240812"
                    className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="student-name" className="text-[13px] font-medium text-muted">
                    Nama lengkap siswa
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Dimas Pratama"
                    className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="student-class" className="text-[13px] font-medium text-muted">
                    Kelas
                  </label>
                  <select
                    id="student-class"
                    value={studentClassId}
                    onChange={(e) => setStudentClassId(e.target.value)}
                    className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({cls.academicYear})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="student-pin" className="text-[13px] font-medium text-muted">
                    PIN 6 digit (opsional)
                  </label>
                  <input
                    id="student-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={studentCustomPin}
                    onChange={(e) =>
                      setStudentCustomPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Otomatis jika kosong"
                    className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <Button variant="secondary" onClick={() => setActivePanel("none")}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" disabled={isSavingStudent}>
                  {isSavingStudent ? "Menyimpan..." : "Simpan siswa"}
                </Button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Panel Impor CSV / Excel */}
      {activePanel === "import" && (
        <form
          onSubmit={handleImportSubmit}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 print:hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-bold text-body">
                Impor siswa massal (CSV / Excel)
              </h2>
              <p className="text-[13px] text-muted mt-0.5">
                Siapkan kolom header <span className="font-mono font-semibold">NIS</span>,{" "}
                <span className="font-mono font-semibold">Nama</span>, dan{" "}
                <span className="font-mono font-semibold">Kelas</span>. Kelas baru akan
                dibuat otomatis beserta PIN 6 digit acak untuk setiap siswa.
              </p>
            </div>
            <Button variant="secondary" onClick={handleDownloadCsvTemplate}>
              <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Unduh contoh CSV</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="import-file" className="text-[13px] font-medium text-muted">
                Berkas daftar siswa (.csv / .xlsx)
              </label>
              <input
                id="import-file"
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[14px] text-body file:mr-3 file:py-2.5 file:px-4 file:rounded-lg file:border file:border-border file:bg-surface file:text-ink file:font-semibold file:cursor-pointer"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="import-year" className="text-[13px] font-medium text-muted">
                Tahun ajaran default (untuk kelas baru)
              </label>
              <input
                id="import-year"
                type="text"
                value={importYear}
                onChange={(e) => setImportYear(e.target.value)}
                placeholder="2025/2026"
                className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setActivePanel("none")}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={isImporting || !importFile}>
              {isImporting ? "Mengimpor siswa..." : "Mulai impor siswa"}
            </Button>
          </div>
        </form>
      )}

      {/* Filter kelas dan pencarian */}
      <section className="flex flex-col gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedClassId("ALL")}
            className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold cursor-pointer transition-colors ${
              selectedClassId === "ALL"
                ? "bg-ink text-paper border-ink"
                : "bg-card text-body border-border hover:bg-surface"
            }`}
          >
            Semua kelas ({students.filter((s) => showInactive || s.isActive).length})
          </button>

          {classes.map((cls) => (
            <button
              key={cls.id}
              type="button"
              onClick={() => setSelectedClassId(cls.id)}
              className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold cursor-pointer transition-colors ${
                selectedClassId === cls.id
                  ? "bg-ink text-paper border-ink"
                  : "bg-card text-body border-border hover:bg-surface"
              }`}
            >
              {cls.name} ({cls._count.students})
            </button>
          ))}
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
              className="w-full h-11 pl-9 pr-3 rounded-lg border border-border bg-card text-[14px] text-body placeholder:text-muted/60"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="w-4 h-4 accent-ink"
            />
            <span>Tampilkan siswa nonaktif</span>
          </label>
        </div>
      </section>

      {/* Tabel daftar siswa transparan sesuai audit desain */}
      <section className="bg-card border border-border rounded-xl overflow-hidden print:hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-6 text-[14px] text-muted">
            Tidak ada data siswa yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">NIS</th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Nama siswa
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Kelas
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
                {filteredStudents.map((student) => {
                  const isBusy = busyStudentId === student.id;
                  return (
                    <tr
                      key={student.id}
                      className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                    >
                      <td className="py-3 px-4 font-mono text-[14px] font-medium text-ink">
                        {student.nis}
                      </td>
                      <td className="py-3 px-4 text-[14px] font-semibold text-body">
                        {student.fullName}
                      </td>
                      <td className="py-3 px-4 text-[14px] text-body">
                        {student.classGroup.name}
                      </td>
                      <td className="py-3 px-4">
                        <StatusDot
                          label={student.isActive ? "Aktif" : "Nonaktif"}
                          tone={student.isActive ? "pass" : "neutral"}
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => handleResetPin(student)}
                          >
                            <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                            <span>Reset PIN</span>
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(student)}
                          >
                            <span>{student.isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                          </Button>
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

      {/* Modal Tampilan PIN Satu Kali (Reset PIN / Hasil Impor) */}
      {pinModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-modal-title"
          className="fixed inset-0 z-50 bg-body/40 flex items-center justify-center p-4 print:static print:bg-transparent print:p-0"
        >
          <div className="bg-card border border-border rounded-xl max-w-[640px] w-full max-h-[88vh] flex flex-col overflow-hidden print:border-0 print:max-h-none">
            <div className="p-5 border-b border-border flex items-start justify-between gap-4">
              <div>
                <h2 id="pin-modal-title" className="text-[19px] font-bold text-body">
                  {pinModal.title}
                </h2>
                <p className="text-[13px] text-muted mt-1">{pinModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPinModal(null)}
                aria-label="Tutup dialog PIN"
                className="p-1.5 text-muted hover:text-body cursor-pointer print:hidden"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex flex-col gap-4">
              <div className="border border-border rounded-xl overflow-hidden">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-surface/60">
                      <th className="py-2.5 px-3 text-[13px] font-semibold text-muted">
                        NIS
                      </th>
                      <th className="py-2.5 px-3 text-[13px] font-semibold text-muted">
                        Nama siswa
                      </th>
                      <th className="py-2.5 px-3 text-[13px] font-semibold text-muted">
                        Kelas
                      </th>
                      <th className="py-2.5 px-3 text-[13px] font-semibold text-muted">
                        PIN 6 digit
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pinModal.items.map((item) => (
                      <tr key={item.nis} className="border-b border-rule last:border-b-0">
                        <td className="py-2.5 px-3 font-mono text-[14px] text-ink">
                          {item.nis}
                        </td>
                        <td className="py-2.5 px-3 text-[14px] font-semibold text-body">
                          {item.fullName}
                        </td>
                        <td className="py-2.5 px-3 text-[14px] text-body">
                          {item.className}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[18px] font-bold tracking-widest text-body">
                          {item.pin}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pinModal.skipped && pinModal.skipped.length > 0 && (
                <div className="bg-warn-bg border border-warn-border rounded-lg p-3.5 text-[13px] text-warn">
                  <p className="font-semibold">
                    {pinModal.skipped.length} baris dilewati (NIS sudah terdaftar):
                  </p>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5">
                    {pinModal.skipped.slice(0, 8).map((item) => (
                      <li key={`${item.rowNumber}-${item.nis}`}>
                        Baris {item.rowNumber}: {item.nis} — {item.fullName}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {pinModal.errors && pinModal.errors.length > 0 && (
                <div className="bg-fail-bg border border-fail-border rounded-lg p-3.5 text-[13px] text-fail">
                  <p className="font-semibold">
                    {pinModal.errors.length} baris bermasalah:
                  </p>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5">
                    {pinModal.errors.slice(0, 8).map((err, i) => (
                      <li key={`${err.rowNumber}-${i}`}>
                        Baris {err.rowNumber}: {err.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="p-5 border-t border-border flex flex-wrap justify-end gap-2.5 print:hidden">
              <Button variant="secondary" onClick={handleCopyPins}>
                {copiedPinText ? (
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
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>Cetak kartu PIN</span>
              </Button>
              <Button variant="primary" onClick={() => setPinModal(null)}>
                Selesai
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
