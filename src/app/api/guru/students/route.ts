import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { generateStudentPin } from "@/lib/pin";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const createStudentSchema = z.object({
  nis: z.string().trim().min(3, "NIS minimal 3 karakter.").max(32),
  fullName: z.string().trim().min(2, "Nama siswa minimal 2 karakter.").max(100),
  classId: z.string().trim().min(1, "Pilih kelas siswa terlebih dahulu."),
  pin: z
    .string()
    .regex(/^\d{6}$/, "PIN harus tepat 6 digit angka.")
    .optional(),
});

export async function GET(req: Request) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { searchParams } = new URL(req.url);
  const classId = searchParams.get("classId")?.trim() || undefined;
  const q = searchParams.get("q")?.trim() || undefined;
  const includeInactive = searchParams.get("includeInactive") === "true";

  try {
    const students = await prisma.student.findMany({
      where: {
        ...(classId ? { classId } : {}),
        ...(includeInactive ? {} : { isActive: true }),
        ...(q
          ? {
              OR: [
                { nis: { contains: q, mode: "insensitive" } },
                { fullName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }, { fullName: "asc" }],
      select: {
        id: true,
        nis: true,
        fullName: true,
        classId: true,
        isActive: true,
        createdAt: true,
        classGroup: {
          select: {
            id: true,
            name: true,
            gradeLevel: true,
            academicYear: true,
          },
        },
      },
    });

    return NextResponse.json({ students });
  } catch (error) {
    console.error("List students error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data siswa." },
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

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data siswa tidak valid." },
      { status: 400 }
    );
  }

  const generatedPin = parsed.data.pin ?? generateStudentPin();

  try {
    const classExists = await prisma.classGroup.findUnique({
      where: { id: parsed.data.classId },
      select: { id: true },
    });

    if (!classExists) {
      return NextResponse.json(
        { error: "Kelas yang dipilih tidak ditemukan." },
        { status: 404 }
      );
    }

    const pinHash = await bcrypt.hash(generatedPin, 10);
    const student = await prisma.student.create({
      data: {
        nis: parsed.data.nis,
        fullName: parsed.data.fullName,
        classId: parsed.data.classId,
        pinHash,
      },
      select: {
        id: true,
        nis: true,
        fullName: true,
        classId: true,
        isActive: true,
        createdAt: true,
        classGroup: {
          select: {
            id: true,
            name: true,
            gradeLevel: true,
            academicYear: true,
          },
        },
      },
    });

    return NextResponse.json(
      { student, generatedPin },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "NIS siswa sudah terdaftar." },
        { status: 409 }
      );
    }
    console.error("Create student error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan siswa." },
      { status: 500 }
    );
  }
}
