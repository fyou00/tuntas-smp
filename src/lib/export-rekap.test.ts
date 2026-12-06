import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  buildRekapRows,
  generateRekapCsvString,
  generateRekapXlsxBuffer,
  sanitizeFilenameSlug,
} from "@/lib/export-rekap";

describe("export-rekap", () => {
  it("menyusun 11 kolom FR-25 dan menandai Butuh Nilai Awal pada kebijakan AVERAGE", () => {
    const rows = buildRekapRows(
      [
        {
          nis: "20240812",
          fullName: "Dimas Pratama",
          className: "VIII-B",
          initialScore: 55,
          attemptsCount: 1,
          rawRemedialScore: 88,
          finalScore: 75,
          isPassed: true,
          status: "GRADED",
          totalTabSwitches: 0,
          lastSubmittedAt: new Date("2026-12-06T06:48:00.000Z"),
        },
        {
          nis: "20240819",
          fullName: "Rizky Saputra",
          className: "VIII-B",
          initialScore: null,
          attemptsCount: 1,
          rawRemedialScore: 80,
          finalScore: 80,
          isPassed: true,
          status: "GRADED",
          totalTabSwitches: 2,
          lastSubmittedAt: new Date("2026-12-06T07:05:00.000Z"),
        },
        {
          nis: "20240824",
          fullName: "Bagas Mahendra",
          className: "VIII-B",
          initialScore: 48,
          attemptsCount: 1,
          rawRemedialScore: null,
          finalScore: null,
          isPassed: false,
          status: "SUBMITTED",
          totalTabSwitches: 1,
          lastSubmittedAt: null,
        },
      ],
      { kkm: 75, gradingPolicy: "AVERAGE" }
    );

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      NIS: "20240812",
      "Nama Siswa": "Dimas Pratama",
      Kelas: "VIII-B",
      "Nilai Awal": 55,
      "Jumlah Percobaan": 1,
      "Nilai Remedial Mentah": 88,
      "Nilai Akhir Terolah": 75,
      "Kebijakan Nilai": "Rata-rata Awal & Remedial",
      "Status Ketuntasan": "Tuntas",
      "Pindah Tab": 0,
    });
    expect(rows[0]["Waktu Selesai"]).toContain("WIB");

    expect(rows[1]["Nilai Awal"]).toBe("-");
    expect(rows[1]["Status Ketuntasan"]).toBe("Tuntas (Butuh Nilai Awal)");
    expect(rows[2]["Status Ketuntasan"]).toBe("Koreksi Esai");
  });

  it("menghasilkan CSV ber-BOM UTF-8 dan file Excel (.xlsx) yang valid", () => {
    const rows = buildRekapRows(
      [
        {
          nis: "20240815",
          fullName: "Siti Aisyah",
          className: "VIII-B",
          initialScore: 62,
          attemptsCount: 1,
          rawRemedialScore: 78,
          finalScore: 75,
          isPassed: true,
          status: "GRADED",
          totalTabSwitches: 0,
          lastSubmittedAt: new Date("2026-12-06T06:50:00.000Z"),
        },
      ],
      { kkm: 75, gradingPolicy: "MAX_KKM" }
    );

    const csv = generateRekapCsvString(rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const parsedCsv = Papa.parse<Record<string, string>>(csv.slice(1), {
      header: true,
    });
    expect(parsedCsv.data).toHaveLength(1);
    expect(parsedCsv.data[0].NIS).toBe("20240815");

    const xlsxBuf = generateRekapXlsxBuffer(rows, "PTS Matematika [Bab Aljabar]");
    const workbook = XLSX.read(xlsxBuf, { type: "buffer" });
    expect(workbook.SheetNames).toHaveLength(1);
    const parsedSheet = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[workbook.SheetNames[0]]
    );
    expect(parsedSheet).toHaveLength(1);
    expect(parsedSheet[0]["Nama Siswa"]).toBe("Siti Aisyah");
    expect(parsedSheet[0]["Nilai Akhir Terolah"]).toBe(75);
  });

  it("membuat slug nama file yang bersih", () => {
    expect(sanitizeFilenameSlug("PTS Matematika — Bab Aljabar!")).toBe(
      "pts-matematika-bab-aljabar"
    );
  });
});
