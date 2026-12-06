import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ParsedInitialScoreRow {
  rowNumber: number;
  nis: string;
  initialScore: number;
}

export interface InitialScoreImportError {
  rowNumber: number;
  reason: string;
}

export interface InitialScoreParseResult {
  rows: ParsedInitialScoreRow[];
  errors: InitialScoreImportError[];
}

const NIS_HEADERS = new Set([
  "nis",
  "nisn",
  "nis/nisn",
  "nomor induk",
  "no induk",
  "no. induk",
]);

const SCORE_HEADERS = new Set([
  "nilai awal",
  "nilai_awal",
  "nilai",
  "skor",
  "skor awal",
  "skor_awal",
  "score",
  "initial_score",
]);

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value).trim() : "";
  }
  return String(value).trim();
}

function normalizeNisCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.trunc(value).toString() : "";
  }
  return String(value).trim();
}

function parseScoreValue(raw: string): number | null {
  if (!raw) return null;
  const normalized = raw.replace(",", ".").trim();
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return null;
  }
  return Math.round(num * 100) / 100;
}

function extractCsvRows(buffer: Buffer): Array<Record<string, unknown>> {
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: "greedy",
  });
  return parsed.data;
}

function extractExcelRows(buffer: Buffer): Array<Record<string, unknown>> {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: true,
  });
}

/**
 * Mem-parse berkas CSV/XLSX berisi pasangan NIS dan Nilai Awal (0–100).
 */
export function parseInitialScoreImportBuffer(
  buffer: Buffer,
  fileName: string
): InitialScoreParseResult {
  const isCsv = fileName.toLowerCase().endsWith(".csv");
  const rawRows = isCsv ? extractCsvRows(buffer) : extractExcelRows(buffer);

  if (rawRows.length === 0) {
    return {
      rows: [],
      errors: [{ rowNumber: 1, reason: "Berkas kosong atau tidak memiliki baris data." }],
    };
  }

  const keys = Object.keys(rawRows[0]);
  const nisKey = keys.find((k) => NIS_HEADERS.has(normalizeHeader(k)));
  const scoreKey = keys.find((k) => SCORE_HEADERS.has(normalizeHeader(k)));

  if (!nisKey || !scoreKey) {
    const missing: string[] = [];
    if (!nisKey) missing.push("NIS");
    if (!scoreKey) missing.push("Nilai Awal");
    return {
      rows: [],
      errors: [
        {
          rowNumber: 1,
          reason: `Kolom wajib tidak ditemukan: ${missing.join(", ")}. Gunakan header NIS dan Nilai Awal.`,
        },
      ],
    };
  }

  const seenNis = new Set<string>();
  const rows: ParsedInitialScoreRow[] = [];
  const errors: InitialScoreImportError[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const nis = normalizeNisCell(raw[nisKey]);
    const scoreRaw = normalizeCell(raw[scoreKey]);

    if (!nis && !scoreRaw) {
      return;
    }

    if (!nis || nis.length < 3) {
      errors.push({ rowNumber, reason: "NIS kosong atau kurang dari 3 karakter." });
      return;
    }

    const score = parseScoreValue(scoreRaw);
    if (score === null) {
      errors.push({
        rowNumber,
        reason: `Nilai awal untuk NIS ${nis} tidak valid (${scoreRaw || "kosong"}). Harus angka 0–100.`,
      });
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
      initialScore: score,
    });
  });

  return { rows, errors };
}
