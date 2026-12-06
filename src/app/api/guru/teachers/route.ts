import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireOwnerApi, requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createColleagueSchema = z.object({
  name: z.string().trim().min(2, "Nama guru minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email guru tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(100),
});

export async function GET() {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  try {
    const teachers = await prisma.teacher.findMany({
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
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
    return NextResponse.json({ teachers });
  } catch (error) {
    console.error("List teachers error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar rekan guru." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const actor = await requireOwnerApi();
  if (actor instanceof NextResponse) return actor;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = createColleagueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data rekan guru tidak valid." },
      { status: 400 }
    );
  }

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const teacher = await prisma.teacher.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        passwordHash,
        role: "TEACHER",
      },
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

    return NextResponse.json({ teacher }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Email guru sudah terdaftar." },
        { status: 409 }
      );
    }
    console.error("Create colleague error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan rekan guru." },
      { status: 500 }
    );
  }
}
