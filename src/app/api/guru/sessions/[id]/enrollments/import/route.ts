import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { parseInitialScoreImportBuffer } from "@/lib/initial-score-import";
import { prisma } from "@/lib/prisma";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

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

  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx") && !lower.endsWith(".xls")) {
    return NextResponse.json(
      { error: "Format berkas harus .csv, .xlsx, atau .xls." },
      { status: 400 }
    );
  }

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true, kkm: true },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Sesi remedial tidak ditemukan." },
        { status: 404 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { rows, errors } = parseInitialScoreImportBuffer(buffer, file.name);

    if (rows.length === 0) {
      return NextResponse.json(
        {
          error: errors[0]?.reason ?? "Tidak ada baris nilai awal yang valid.",
          kkm: session.kkm,
          matched: [],
          unmatched: [],
          errors,
        },
        { status: 400 }
      );
    }

    const students = await prisma.student.findMany({
      where: {
        nis: { in: rows.map((r) => r.nis) },
        isActive: true,
      },
      include: {
        classGroup: { select: { name: true } },
      },
    });

    const studentByNis = new Map(students.map((s) => [s.nis, s]));

    const matched: Array<{
      studentId: string;
      nis: string;
      fullName: string;
      className: string;
      initialScore: number;
      autoSelected: boolean;
    }> = [];
    const unmatched: Array<{ rowNumber: number; nis: string; initialScore: number }> = [];

    for (const row of rows) {
      const student = studentByNis.get(row.nis);
      if (!student) {
        unmatched.push({
          rowNumber: row.rowNumber,
          nis: row.nis,
          initialScore: row.initialScore,
        });
        continue;
      }

      matched.push({
        studentId: student.id,
        nis: student.nis,
        fullName: student.fullName,
        className: student.classGroup.name,
        initialScore: row.initialScore,
        autoSelected: row.initialScore < session.kkm,
      });
    }

    return NextResponse.json({
      kkm: session.kkm,
      matched,
      unmatched,
      errors,
    });
  } catch (error) {
    console.error("Import initial scores error:", error);
    return NextResponse.json(
      { error: "Gagal memproses impor nilai awal." },
      { status: 500 }
    );
  }
}
