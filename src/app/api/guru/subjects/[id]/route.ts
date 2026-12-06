import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

const updateSubjectSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  defaultKkm: z.coerce.number().int().min(1).max(100).optional(),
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

  const parsed = updateSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data mata pelajaran tidak valid." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.subject.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Mata pelajaran tidak ditemukan." },
        { status: 404 }
      );
    }

    const subject = await prisma.subject.update({
      where: { id: existing.id },
      data: parsed.data,
      include: {
        _count: {
          select: { sessions: true },
        },
      },
    });
    return NextResponse.json({ subject });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Mata pelajaran dengan nama tersebut sudah ada." },
        { status: 409 }
      );
    }
    console.error("Update subject error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui mata pelajaran." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  try {
    const existing = await prisma.subject.findFirst({
      where: { id, teacherId: actor.id },
      include: {
        _count: {
          select: { sessions: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Mata pelajaran tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing._count.sessions > 0) {
      return NextResponse.json(
        { error: "Mata pelajaran masih dipakai oleh sesi remedial." },
        { status: 409 }
      );
    }

    await prisma.subject.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete subject error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus mata pelajaran." },
      { status: 500 }
    );
  }
}
