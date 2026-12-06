import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createClassSchema = z.object({
  name: z.string().trim().min(2, "Nama kelas minimal 2 karakter.").max(30),
  gradeLevel: z.coerce
    .number()
    .int()
    .min(7, "Tingkat kelas harus 7, 8, atau 9.")
    .max(9, "Tingkat kelas harus 7, 8, atau 9."),
  academicYear: z.string().trim().min(4, "Tahun ajaran wajib diisi.").max(20),
});

export async function GET() {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  try {
    const classes = await prisma.classGroup.findMany({
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: { students: true },
        },
      },
    });
    return NextResponse.json({ classes });
  } catch (error) {
    console.error("List classes error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar kelas." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data kelas tidak valid." },
      { status: 400 }
    );
  }

  try {
    const classGroup = await prisma.classGroup.create({
      data: {
        name: parsed.data.name,
        gradeLevel: parsed.data.gradeLevel,
        academicYear: parsed.data.academicYear,
      },
      include: {
        _count: {
          select: { students: true },
        },
      },
    });

    return NextResponse.json({ classGroup }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Nama kelas sudah ada." },
        { status: 409 }
      );
    }
    console.error("Create class error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan kelas." },
      { status: 500 }
    );
  }
}
