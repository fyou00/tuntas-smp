import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { generateStudentPin } from "@/lib/pin";
import { prisma } from "@/lib/prisma";

const resetPinSchema = z.object({
  customPin: z
    .string()
    .regex(/^\d{6}$/, "PIN khusus harus tepat 6 digit angka.")
    .optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  let customPin: string | undefined;
  try {
    const raw = await req.text();
    if (raw.trim()) {
      const parsed = resetPinSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Format PIN tidak valid." },
          { status: 400 }
        );
      }
      customPin = parsed.data.customPin;
    }
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const newPin = customPin ?? generateStudentPin();

  try {
    const existing = await prisma.student.findUnique({
      where: { id },
      select: {
        id: true,
        nis: true,
        fullName: true,
        classGroup: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
    }

    const pinHash = await bcrypt.hash(newPin, 10);
    await prisma.student.update({
      where: { id },
      data: { pinHash },
    });

    return NextResponse.json({
      ok: true,
      student: {
        id: existing.id,
        nis: existing.nis,
        fullName: existing.fullName,
        className: existing.classGroup.name,
      },
      newPin,
    });
  } catch (error) {
    console.error("Reset PIN error:", error);
    return NextResponse.json(
      { error: "Gagal mereset PIN siswa." },
      { status: 500 }
    );
  }
}
