import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { normalizeSessionData, sessionPayloadSchema } from "@/lib/session-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  try {
    const sessions = await prisma.remedialSession.findMany({
      where: { teacherId: actor.id },
      orderBy: { createdAt: "desc" },
      include: {
        subject: {
          select: { id: true, name: true, defaultKkm: true },
        },
        _count: {
          select: {
            enrollments: true,
            questions: true,
          },
        },
      },
    });
    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("List sessions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar sesi remedial." },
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

  const parsed = sessionPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Pengaturan sesi tidak valid." },
      { status: 400 }
    );
  }

  const normalized = normalizeSessionData(parsed.data);

  try {
    const subject = await prisma.subject.findFirst({
      where: {
        id: normalized.subjectId,
        teacherId: actor.id,
      },
      select: { id: true },
    });

    if (!subject) {
      return NextResponse.json(
        { error: "Mata pelajaran tidak ditemukan pada akun Anda." },
        { status: 404 }
      );
    }

    const session = await prisma.remedialSession.create({
      data: {
        teacherId: actor.id,
        status: "DRAFT",
        ...normalized,
      },
      include: {
        subject: {
          select: { id: true, name: true, defaultKkm: true },
        },
      },
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("Create session error:", error);
    return NextResponse.json(
      { error: "Gagal membuat sesi remedial." },
      { status: 500 }
    );
  }
}
