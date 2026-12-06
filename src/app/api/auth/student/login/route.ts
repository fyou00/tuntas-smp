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

const studentLoginSchema = z.object({
  nis: z.string().trim().min(3, "NIS minimal 3 karakter.").max(32),
  pin: z.string().regex(/^\d{6}$/, "PIN harus tepat 6 digit angka."),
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

  const parsed = studentLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data masuk tidak valid." },
      { status: 400 }
    );
  }

  const { nis, pin } = parsed.data;
  const rateKey = `student:${nis}:${getClientIp(req)}`;
  const rate = checkRateLimit(rateKey, 5, 10 * 60 * 1000);
  if (!rate.allowed) {
    const minutes = Math.ceil(rate.retryAfterSeconds / 60);
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${minutes} menit atau minta guru mereset PIN.`,
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      { status: 429 }
    );
  }

  try {
    const student = await prisma.student.findUnique({
      where: { nis },
      include: {
        classGroup: {
          select: { name: true },
        },
      },
    });

    if (!student || !student.isActive) {
      recordFailedAttempt(rateKey, 10 * 60 * 1000);
      return NextResponse.json(
        { error: "NIS atau PIN tidak sesuai." },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(pin, student.pinHash);
    if (!isMatch) {
      recordFailedAttempt(rateKey, 10 * 60 * 1000);
      return NextResponse.json(
        { error: "NIS atau PIN tidak sesuai." },
        { status: 401 }
      );
    }

    clearRateLimit(rateKey);

    const token = createSessionToken({
      kind: "student",
      id: student.id,
      nis: student.nis,
      fullName: student.fullName,
      className: student.classGroup.name,
    });

    const response = NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        nis: student.nis,
        fullName: student.fullName,
        className: student.classGroup.name,
      },
    });
    return attachSessionCookie(response, token);
  } catch (error) {
    console.error("Student login error:", error);
    return NextResponse.json(
      { error: "Gagal terhubung ke database sekolah." },
      { status: 503 }
    );
  }
}
