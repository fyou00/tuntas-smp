import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseInitialScoreImportBuffer } from "@/lib/initial-score-import";

describe("initial-score-import parser", () => {
  it("mem-parse CSV bertitik-koma dengan desimal koma dan mendeteksi nilai di luar rentang serta duplikasi", () => {
    const csv = [
      "NIS;Nilai Awal",
      "20240812;55",
      "20240815;68,5",
      "20240819;105",
      "20240812;60",
    ].join("\n");

    const result = parseInitialScoreImportBuffer(
      Buffer.from(csv, "utf8"),
      "nilai-pts.csv"
    );

    expect(result.rows).toEqual([
      { rowNumber: 2, nis: "20240812", initialScore: 55 },
      { rowNumber: 3, nis: "20240815", initialScore: 68.5 },
    ]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].reason).toContain("0–100");
    expect(result.errors[1].reason).toContain("terduplikasi");
  });

  it("mem-parse file Excel (.xlsx) dengan header Skor", () => {
    const worksheet = XLSX.utils.json_to_sheet([
      { "NIS/NISN": 20240821, Skor: 88 },
      { "NIS/NISN": "20240824", Skor: 48 },
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Nilai");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const result = parseInitialScoreImportBuffer(buffer, "rekap-nilai.xlsx");
    expect(result.errors).toHaveLength(0);
    expect(result.rows).toEqual([
      { rowNumber: 2, nis: "20240821", initialScore: 88 },
      { rowNumber: 3, nis: "20240824", initialScore: 48 },
    ]);
  });

  it("mengembalikan error jika kolom wajib tidak ditemukan", () => {
    const csv = "Nama,Kelas\nDimas,VIII-B";
    const result = parseInitialScoreImportBuffer(Buffer.from(csv, "utf8"), "salah.csv");
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].reason).toContain("Kolom wajib tidak ditemukan");
  });
});
