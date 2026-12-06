import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireTeacherApi } from "@/lib/auth-guards";
import { generateStudentPin } from "@/lib/pin";
import { prisma } from "@/lib/prisma";
import { parseStudentImportBuffer } from "@/lib/student-import";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Unggahan harus berupa multipart/form-data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih berkas CSV atau Excel (.xlsx) terlebih dahulu." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      { error: "Ukuran berkas maksimal 5 MB dan tidak boleh kosong." },
      { status: 400 }
    );
  }

  const fileName = file.name.toLowerCase();
  if (!fileName.endsWith(".csv") && !fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
    return NextResponse.json(
      { error: "Format berkas harus .csv, .xlsx, atau .xls." },
      { status: 400 }
    );
  }

  const defaultAcademicYear =
    (typeof formData.get("academicYear") === "string"
      ? String(formData.get("academicYear")).trim()
      : "") || "2025/2026";

  const arrayBuffer = await file.arrayBuffer();
  const { rows, errors } = parseStudentImportBuffer(
    Buffer.from(arrayBuffer),
    file.name,
    defaultAcademicYear
  );

  if (rows.length === 0) {
    return NextResponse.json(
      {
        error: errors[0]?.reason ?? "Tidak ada baris siswa yang valid untuk diimpor.",
        createdCount: 0,
        skippedCount: 0,
        errors,
        createdStudents: [],
        skipped: [],
      },
      { status: 400 }
    );
  }

  try {
    // 1. Pastikan seluruh kelas dari berkas tersedia di master ClassGroup
    const uniqueClassNames = Array.from(new Set(rows.map((r) => r.className)));
    const existingClasses = await prisma.classGroup.findMany({
      where: { name: { in: uniqueClassNames } },
      select: { id: true, name: true },
    });

    const classMap = new Map<string, string>(
      existingClasses.map((cls) => [cls.name, cls.id])
    );

    for (const className of uniqueClassNames) {
      if (classMap.has(className)) continue;
      const sample = rows.find((r) => r.className === className)!;
      const createdClass = await prisma.classGroup.create({
        data: {
          name: className,
          gradeLevel: sample.gradeLevel,
          academicYear: sample.academicYear,
        },
        select: { id: true, name: true },
      });
      classMap.set(createdClass.name, createdClass.id);
    }

    // 2. Cek NIS yang sudah terdaftar di database
    const existingStudents = await prisma.student.findMany({
      where: { nis: { in: rows.map((r) => r.nis) } },
      select: { nis: true },
    });
    const existingNisSet = new Set(existingStudents.map((s) => s.nis));

    const skipped: Array<{ rowNumber: number; nis: string; fullName: string; reason: string }> = [];
    const pendingCreate: Array<{
      nis: string;
      fullName: string;
      classId: string;
      className: string;
      pin: string;
    }> = [];

    for (const row of rows) {
      if (existingNisSet.has(row.nis)) {
        skipped.push({
          rowNumber: row.rowNumber,
          nis: row.nis,
          fullName: row.fullName,
          reason: "NIS sudah terdaftar.",
        });
        continue;
      }

      const classId = classMap.get(row.className)!;
      pendingCreate.push({
        nis: row.nis,
        fullName: row.fullName,
        classId,
        className: row.className,
        pin: generateStudentPin(),
      });
    }

    // 3. Hash PIN secara paralel (batch kecil aman) lalu simpan ke database
    const preparedRows = await Promise.all(
      pendingCreate.map(async (item) => ({
        ...item,
        pinHash: await bcrypt.hash(item.pin, 10),
      }))
    );

    const createdStudents: Array<{
      id: string;
      nis: string;
      fullName: string;
      className: string;
      pin: string;
    }> = [];

    await prisma.$transaction(async (tx) => {
      for (const item of preparedRows) {
        const created = await tx.student.create({
          data: {
            nis: item.nis,
            fullName: item.fullName,
            classId: item.classId,
            pinHash: item.pinHash,
          },
          select: { id: true, nis: true, fullName: true },
        });
        createdStudents.push({
          id: created.id,
          nis: created.nis,
          fullName: created.fullName,
          className: item.className,
          pin: item.pin,
        });
      }
    });

    return NextResponse.json({
      createdCount: createdStudents.length,
      skippedCount: skipped.length,
      errors,
      createdStudents,
      skipped,
    });
  } catch (error) {
    console.error("Import students error:", error);
    return NextResponse.json(
      { error: "Gagal memproses impor daftar siswa." },
      { status: 500 }
    );
  }
}
