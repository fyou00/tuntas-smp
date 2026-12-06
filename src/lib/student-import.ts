import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ParsedStudentRow {
  rowNumber: number;
  nis: string;
  fullName: string;
  className: string;
  gradeLevel: number;
  academicYear: string;
}

export interface ImportRowError {
  rowNumber: number;
  reason: string;
}

export interface StudentImportParseResult {
  rows: ParsedStudentRow[];
  errors: ImportRowError[];
}

const NIS_HEADERS = new Set([
  "nis",
  "nisn",
  "nis/nisn",
  "nomor induk",
  "no induk",
  "no. induk",
]);

const NAME_HEADERS = new Set([
  "nama",
  "nama lengkap",
  "nama siswa",
  "full_name",
  "fullname",
  "name",
]);

const CLASS_HEADERS = new Set([
  "kelas",
  "class",
  "rombel",
  "nama kelas",
]);

const GRADE_HEADERS = new Set([
  "tingkat",
  "grade",
  "grade_level",
  "jenjang",
]);

const YEAR_HEADERS = new Set([
  "tahun ajaran",
  "tahun_ajaran",
  "academic_year",
  "tapel",
]);

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Menyimpulkan tingkat kelas SMP (7, 8, atau 9) dari nama kelas seperti "VIII-B" atau "9A".
 */
export function inferGradeLevel(className: string, explicitGrade?: string): number {
  if (explicitGrade) {
    const trimmed = explicitGrade.trim().toUpperCase();
    if (trimmed === "7" || trimmed === "VII") return 7;
    if (trimmed === "8" || trimmed === "VIII") return 8;
    if (trimmed === "9" || trimmed === "IX") return 9;
  }

  const upper = className.trim().toUpperCase();
  if (/^(IX|9)\b|^(IX|9)[-\s_A-Z]/.test(upper)) return 9;
  if (/^(VIII|8)\b|^(VIII|8)[-\s_A-Z]/.test(upper)) return 8;
  if (/^(VII|7)\b|^(VII|7)[-\s_A-Z]/.test(upper)) return 7;
  return 7;
}

function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.trunc(value).toString() : "";
  }
  return String(value).trim();
}

function normalizeClassName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function extractRawObjectsFromCsv(buffer: Buffer): Array<Record<string, unknown>> {
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
  });
  return parsed.data;
}

function extractRawObjectsFromExcel(buffer: Buffer): Array<Record<string, unknown>> {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: true,
  });
}

function resolveColumnKeys(sampleRow: Record<string, unknown>) {
  const keys = Object.keys(sampleRow);
  const findKey = (candidates: Set<string>) =>
    keys.find((k) => candidates.has(normalizeHeader(k)));

  return {
    nisKey: findKey(NIS_HEADERS),
    nameKey: findKey(NAME_HEADERS),
    classKey: findKey(CLASS_HEADERS),
    gradeKey: findKey(GRADE_HEADERS),
    yearKey: findKey(YEAR_HEADERS),
  };
}

/**
 * Mem-parse buffer CSV atau XLSX berisi daftar siswa SMP (NIS, Nama, Kelas).
 */
export function parseStudentImportBuffer(
  buffer: Buffer,
  fileName: string,
  defaultAcademicYear = "2025/2026"
): StudentImportParseResult {
  const lowerName = fileName.toLowerCase();
  const isCsv = lowerName.endsWith(".csv");

  const rawRows = isCsv
    ? extractRawObjectsFromCsv(buffer)
    : extractRawObjectsFromExcel(buffer);

  if (rawRows.length === 0) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, reason: "Berkas kosong atau tidak memiliki baris data." }],
    };
  }

  const { nisKey, nameKey, classKey, gradeKey, yearKey } = resolveColumnKeys(rawRows[0]);
  if (!nisKey || !nameKey || !classKey) {
    const missing: string[] = [];
    if (!nisKey) missing.push("NIS");
    if (!nameKey) missing.push("Nama");
    if (!classKey) missing.push("Kelas");
    return {
      rows: [],
      errors: [
        {
          rowNumber: 1,
          reason: `Kolom wajib tidak ditemukan: ${missing.join(", ")}. Gunakan header NIS, Nama, dan Kelas.`,
        },
      ],
    };
  }

  const seenNis = new Set<string>();
  const rows: ParsedStudentRow[] = [];
  const errors: ImportRowError[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // baris 1 adalah header
    const nis = normalizeCell(raw[nisKey]);
    const fullName = normalizeCell(raw[nameKey]);
    const className = normalizeClassName(normalizeCell(raw[classKey]));
    const explicitGrade = gradeKey ? normalizeCell(raw[gradeKey]) : undefined;
    const academicYear =
      (yearKey ? normalizeCell(raw[yearKey]) : "") || defaultAcademicYear;

    if (!nis && !fullName && !className) {
      return;
    }

    if (!nis || nis.length < 3) {
      errors.push({ rowNumber, reason: "NIS kosong atau kurang dari 3 karakter." });
      return;
    }

    if (!fullName || fullName.length < 2) {
      errors.push({ rowNumber, reason: `Nama siswa untuk NIS ${nis} belum diisi.` });
      return;
    }

    if (!className) {
      errors.push({ rowNumber, reason: `Kelas untuk NIS ${nis} belum diisi.` });
      return;
    }

    if (seenNis.has(nis)) {
      errors.push({ rowNumber, reason: `NIS ${nis} terduplikasi di dalam berkas.` });
      return;
    }

    seenNis.add(nis);
    rows.push({
      rowNumber,
      nis,
      fullName,
      className,
      gradeLevel: inferGradeLevel(className, explicitGrade),
      academicYear,
    });
  });

  return { rows, errors };
}
