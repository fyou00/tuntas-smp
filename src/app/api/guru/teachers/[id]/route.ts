import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

const updateTeacherSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireOwnerApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = updateTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data rekan guru tidak valid." },
      { status: 400 }
    );
  }

  try {
    const target = await prisma.teacher.findUnique({
      where: { id },
      select: { id: true, role: true, isActive: true },
    });

    if (!target) {
      return NextResponse.json({ error: "Guru tidak ditemukan." }, { status: 404 });
    }

    if (parsed.data.isActive === false) {
      if (target.id === actor.id) {
        return NextResponse.json(
          { error: "Anda tidak dapat menonaktifkan akun sendiri." },
          { status: 400 }
        );
      }

      if (target.role === "OWNER") {
        const activeOwners = await prisma.teacher.count({
          where: { role: "OWNER", isActive: true },
        });
        if (activeOwners <= 1) {
          return NextResponse.json(
            { error: "Harus ada minimal satu Guru Pemilik yang aktif." },
            { status: 400 }
          );
        }
      }
    }

    const teacher = await prisma.teacher.update({
      where: { id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            sessions: true,
            subjects: true,
          },
        },
      },
    });

    return NextResponse.json({ teacher });
  } catch (error) {
    console.error("Update teacher error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data guru." },
      { status: 500 }
    );
  }
}
