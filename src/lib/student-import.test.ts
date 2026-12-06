import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { inferGradeLevel, parseStudentImportBuffer } from "@/lib/student-import";

describe("student-import parser", () => {
  it("menyimpulkan tingkat SMP dari nama kelas dengan tepat", () => {
    expect(inferGradeLevel("VII-A")).toBe(7);
    expect(inferGradeLevel("7C")).toBe(7);
    expect(inferGradeLevel("VIII-B")).toBe(8);
    expect(inferGradeLevel("8A")).toBe(8);
    expect(inferGradeLevel("IX-D")).toBe(9);
    expect(inferGradeLevel("9B")).toBe(9);
    expect(inferGradeLevel("Kelas Unggulan", "9")).toBe(9);
  });

  it("mem-parse file CSV bertitik-koma dan mendeteksi duplikasi NIS dalam file", () => {
    const csv = [
      "NIS;Nama Siswa;Kelas",
      "20240812;Dimas Pratama;VIII-B",
      "20240815;Siti Aisyah;VIII-B",
      "20240812;Duplikat Dimas;VIII-B",
      ";Tanpa NIS;VIII-A",
    ].join("\n");

    const result = parseStudentImportBuffer(Buffer.from(csv, "utf8"), "siswa.csv", "2025/2026");

    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      rowNumber: 2,
      nis: "20240812",
      fullName: "Dimas Pratama",
      className: "VIII-B",
      gradeLevel: 8,
      academicYear: "2025/2026",
    });
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].reason).toContain("terduplikasi");
    expect(result.errors[1].reason).toContain("NIS kosong");
  });

  it("mem-parse workbook Excel (.xlsx) dengan header variasi bahasa Indonesia", () => {
    const worksheet = XLSX.utils.json_to_sheet([
      { "NIS/NISN": 20240901, "Nama Lengkap": "Nadia Putri", Rombel: "IX-A" },
      { "NIS/NISN": "20240902", "Nama Lengkap": "Bagas Mahendra", Rombel: "VII-C" },
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Siswa");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const result = parseStudentImportBuffer(buffer, "daftar-siswa.xlsx");
    expect(result.errors).toHaveLength(0);
    expect(result.rows).toEqual([
      {
        rowNumber: 2,
        nis: "20240901",
        fullName: "Nadia Putri",
        className: "IX-A",
        gradeLevel: 9,
        academicYear: "2025/2026",
      },
      {
        rowNumber: 3,
        nis: "20240902",
        fullName: "Bagas Mahendra",
        className: "VII-C",
        gradeLevel: 7,
        academicYear: "2025/2026",
      },
    ]);
  });

  it("mengembalikan error yang jelas jika kolom wajib tidak ada", () => {
    const csv = "Kode,Alamat\n1,Jakarta";
    const result = parseStudentImportBuffer(Buffer.from(csv, "utf8"), "salah.csv");
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].reason).toContain("Kolom wajib tidak ditemukan");
  });
});
