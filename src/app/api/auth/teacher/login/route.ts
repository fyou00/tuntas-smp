import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  attachSessionCookie,
  getClientIp,
} from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import { createSessionToken } from "@/lib/session";

const teacherLoginSchema = z.object({
  email: z.string().trim().email("Format email guru tidak valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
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

  const parsed = teacherLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data masuk guru tidak valid." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const { password } = parsed.data;
  const rateKey = `teacher:${email}:${getClientIp(req)}`;
  const rate = checkRateLimit(rateKey, 8, 10 * 60 * 1000);
  if (!rate.allowed) {
    const minutes = Math.ceil(rate.retryAfterSeconds / 60);
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutes} menit.`,
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      { status: 429 }
    );
  }

  try {
    const teacher = await prisma.teacher.findUnique({
      where: { email },
    });

    if (!teacher) {
      recordFailedAttempt(rateKey, 10 * 60 * 1000);
      return NextResponse.json(
        { error: "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    if (!teacher.isActive) {
      return NextResponse.json(
        { error: "Akun guru ini sedang dinonaktifkan oleh Guru Pemilik." },
        { status: 403 }
      );
    }

    const isMatch = await bcrypt.compare(password, teacher.passwordHash);
    if (!isMatch) {
      recordFailedAttempt(rateKey, 10 * 60 * 1000);
      return NextResponse.json(
        { error: "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    clearRateLimit(rateKey);

    const token = createSessionToken({
      kind: "teacher",
      id: teacher.id,
      name: teacher.name,
      role: teacher.role,
    });

    const response = NextResponse.json({
      ok: true,
      teacher: {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        role: teacher.role,
      },
    });
    return attachSessionCookie(response, token);
  } catch (error) {
    console.error("Teacher login error:", error);
    return NextResponse.json(
      { error: "Gagal terhubung ke database sekolah." },
      { status: 503 }
    );
  }
}
