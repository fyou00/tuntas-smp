import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createSubjectSchema = z.object({
  name: z.string().trim().min(2, "Nama mata pelajaran minimal 2 karakter.").max(80),
  defaultKkm: z.coerce
    .number()
    .int()
    .min(1, "KKM minimal 1.")
    .max(100, "KKM maksimal 100."),
});

export async function GET() {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  try {
    const subjects = await prisma.subject.findMany({
      where: { teacherId: actor.id },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { sessions: true },
        },
      },
    });
    return NextResponse.json({ subjects });
  } catch (error) {
    console.error("List subjects error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar mata pelajaran." },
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

  const parsed = createSubjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data mata pelajaran tidak valid." },
      { status: 400 }
    );
  }

  try {
    const subject = await prisma.subject.create({
      data: {
        teacherId: actor.id,
        name: parsed.data.name,
        defaultKkm: parsed.data.defaultKkm,
      },
      include: {
        _count: {
          select: { sessions: true },
        },
      },
    });
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Mata pelajaran dengan nama tersebut sudah ada." },
        { status: 409 }
      );
    }
    console.error("Create subject error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan mata pelajaran." },
      { status: 500 }
    );
  }
}
