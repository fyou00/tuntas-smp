import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { attachSessionCookie, requireOwnerApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session";

const registerTeacherSchema = z.object({
  name: z.string().trim().min(2, "Nama guru minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email guru tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(100),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = registerTeacherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." },
      { status: 400 }
    );
  }

  const name = parsed.data.name;
  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  try {
    const existingCount = await prisma.teacher.count();
    const isInitialBootstrap = existingCount === 0;

    if (!isInitialBootstrap) {
      const ownerOrResponse = await requireOwnerApi();
      if (ownerOrResponse instanceof NextResponse) {
        return ownerOrResponse;
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const teacher = await prisma.teacher.create({
      data: {
        name,
        email,
        passwordHash,
        role: isInitialBootstrap ? "OWNER" : "TEACHER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    const response = NextResponse.json(
      {
        ok: true,
        teacher,
      },
      { status: 201 }
    );

    if (isInitialBootstrap) {
      const token = createSessionToken({
        kind: "teacher",
        id: teacher.id,
        name: teacher.name,
        role: teacher.role,
      });
      return attachSessionCookie(response, token);
    }

    return response;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Email guru sudah terdaftar." },
        { status: 409 }
      );
    }
    console.error("Teacher register error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan akun guru." },
      { status: 503 }
    );
  }
}
