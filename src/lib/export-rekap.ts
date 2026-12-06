import Papa from "papaparse";
import * as XLSX from "xlsx";
import { calculateFinalGrade, type GradingPolicyType } from "@/lib/grading";

export const GRADING_POLICY_LABELS: Record<GradingPolicyType, string> = {
  MAX_KKM: "Maksimal KKM/KKTP",
  AVERAGE: "Rata-rata Awal & Remedial",
  HIGHEST: "Nilai Tertinggi",
  LATEST: "Nilai Remedial Terbaru",
};

export interface RekapEnrollmentInput {
  nis: string;
  fullName: string;
  className: string;
  initialScore: number | null;
  attemptsCount: number;
  rawRemedialScore: number | null;
  finalScore: number | null;
  isPassed: boolean;
  status: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  totalTabSwitches: number;
  lastSubmittedAt: Date | string | null;
}

export interface RekapSessionInfo {
  kkm: number;
  gradingPolicy: GradingPolicyType;
}

export interface RekapExportRow {
  NIS: string;
  "Nama Siswa": string;
  Kelas: string;
  "Nilai Awal": number | string;
  "Jumlah Percobaan": number;
  "Nilai Remedial Mentah": number | string;
  "Nilai Akhir Terolah": number | string;
  "Kebijakan Nilai": string;
  "Status Ketuntasan": string;
  "Pindah Tab": number;
  "Waktu Selesai": string;
}

/**
 * Memformat tanggal/jam ke zona Asia/Jakarta (WIB) untuk buku nilai guru.
 */
export function formatWibDateTime(input: Date | string | null): string {
  if (!input) return "-";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "-";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${formatted.replace(",", "").replace(".", ":")} WIB`;
}

function resolveStatusLabel(
  item: RekapEnrollmentInput,
  session: RekapSessionInfo
): string {
  if (item.status === "NOT_STARTED") return "Belum Mulai";
  if (item.status === "IN_PROGRESS") return "Sedang Ujian";
  if (item.status === "SUBMITTED") return "Koreksi Esai";

  const base = item.isPassed ? "Tuntas" : "Belum Tuntas";
  if (item.rawRemedialScore !== null) {
    const check = calculateFinalGrade({
      initialScore: item.initialScore,
      rawRemedialScore: item.rawRemedialScore,
      kkm: session.kkm,
      policy: session.gradingPolicy,
    });
    if (check.needsInitialScore) {
      return `${base} (Butuh Nilai Awal)`;
    }
  }
  return base;
}

/**
 * Menyusun baris rekap nilai sesuai spesifikasi PRD FR-25 (11 kolom standar).
 */
export function buildRekapRows(
  enrollments: readonly RekapEnrollmentInput[],
  session: RekapSessionInfo
): RekapExportRow[] {
  const policyLabel = GRADING_POLICY_LABELS[session.gradingPolicy];

  return enrollments.map((item) => ({
    NIS: item.nis,
    "Nama Siswa": item.fullName,
    Kelas: item.className,
    "Nilai Awal": item.initialScore !== null ? item.initialScore : "-",
    "Jumlah Percobaan": item.attemptsCount,
    "Nilai Remedial Mentah":
      item.rawRemedialScore !== null ? item.rawRemedialScore : "-",
    "Nilai Akhir Terolah": item.finalScore !== null ? item.finalScore : "-",
    "Kebijakan Nilai": policyLabel,
    "Status Ketuntasan": resolveStatusLabel(item, session),
    "Pindah Tab": item.totalTabSwitches,
    "Waktu Selesai": formatWibDateTime(item.lastSubmittedAt),
  }));
}

/**
 * Menghasilkan buffer Excel (.xlsx) dari baris rekap nilai guru.
 */
export function generateRekapXlsxBuffer(
  rows: readonly RekapExportRow[],
  sheetTitle = "Rekap Nilai"
): Buffer {
  const worksheet = XLSX.utils.json_to_sheet([...rows]);
  worksheet["!cols"] = [
    { wch: 14 }, // NIS
    { wch: 24 }, // Nama Siswa
    { wch: 10 }, // Kelas
    { wch: 12 }, // Nilai Awal
    { wch: 16 }, // Jumlah Percobaan
    { wch: 20 }, // Nilai Remedial Mentah
    { wch: 18 }, // Nilai Akhir Terolah
    { wch: 24 }, // Kebijakan Nilai
    { wch: 24 }, // Status Ketuntasan
    { wch: 12 }, // Pindah Tab
    { wch: 22 }, // Waktu Selesai
  ];

  const safeSheetName =
    sheetTitle.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Rekap Nilai";

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/**
 * Menghasilkan string CSV dengan UTF-8 BOM agar dibuka rapi di Microsoft Excel Indonesia.
 */
export function generateRekapCsvString(rows: readonly RekapExportRow[]): string {
  const csv = Papa.unparse([...rows]);
  return `\uFEFF${csv}`;
}

/**
 * Membersihkan judul menjadi slug nama berkas yang aman.
 */
export function sanitizeFilenameSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "rekap-remedial"
  );
}
