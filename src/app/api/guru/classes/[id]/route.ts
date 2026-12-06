import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireOwnerApi, requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

const updateClassSchema = z.object({
  name: z.string().trim().min(2).max(30).optional(),
  gradeLevel: z.coerce.number().int().min(7).max(9).optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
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

  const parsed = updateClassSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data kelas tidak valid." },
      { status: 400 }
    );
  }

  try {
    const classGroup = await prisma.classGroup.update({
      where: { id },
      data: parsed.data,
      include: {
        _count: {
          select: { students: true },
        },
      },
    });
    return NextResponse.json({ classGroup });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
      }
      if (error.code === "P2002") {
        return NextResponse.json({ error: "Nama kelas sudah digunakan." }, { status: 409 });
      }
    }
    console.error("Update class error:", error);
    return NextResponse.json({ error: "Gagal memperbarui kelas." }, { status: 500 });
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
    const studentCount = await prisma.student.count({
      where: { classId: id },
    });

    if (studentCount > 0) {
      return NextResponse.json(
        { error: "Kelas masih memiliki siswa terdaftar dan tidak dapat dihapus." },
        { status: 409 }
      );
    }

    await prisma.classGroup.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
    }
    console.error("Delete class error:", error);
    return NextResponse.json({ error: "Gagal menghapus kelas." }, { status: 500 });
  }
}
