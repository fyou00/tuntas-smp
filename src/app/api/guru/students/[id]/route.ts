import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireOwnerApi, requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

const updateStudentSchema = z.object({
  nis: z.string().trim().min(3).max(32).optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
  classId: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." },
      { status: 400 }
    );
  }

  try {
    const student = await prisma.student.update({
      where: { id },
      data: parsed.data,
      select: {
        id: true,
        nis: true,
        fullName: true,
        classId: true,
        isActive: true,
        createdAt: true,
        classGroup: {
          select: {
            id: true,
            name: true,
            gradeLevel: true,
            academicYear: true,
          },
        },
      },
    });
    return NextResponse.json({ student });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
      }
      if (error.code === "P2002") {
        return NextResponse.json({ error: "NIS sudah digunakan siswa lain." }, { status: 409 });
      }
    }
    console.error("Update student error:", error);
    return NextResponse.json({ error: "Gagal memperbarui data siswa." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireOwnerApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  try {
    const enrollmentCount = await prisma.remedialEnrollment.count({
      where: { studentId: id },
    });

    if (enrollmentCount > 0) {
      return NextResponse.json(
        {
          error:
            "Siswa sudah memiliki riwayat sesi remedial. Gunakan status Nonaktifkan agar arsip nilai tetap terjaga.",
        },
        { status: 409 }
      );
    }

    await prisma.student.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
    }
    console.error("Delete student error:", error);
    return NextResponse.json({ error: "Gagal menghapus siswa." }, { status: 500 });
  }
}
