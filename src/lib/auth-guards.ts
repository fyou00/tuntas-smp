import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, SESSION_COOKIE_NAME } from "@/lib/session";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;

export interface TeacherActor {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "TEACHER";
  isActive: boolean;
}

export interface StudentActor {
  id: string;
  nis: string;
  fullName: string;
  classId: string;
  className: string;
  isActive: boolean;
}

/**
 * Mengambil IP klien dari header proxy atau fallback lokal.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

/**
 * Menyematkan cookie sesi HTTP-only pada respons API.
 */
export function attachSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

/**
 * Menghapus cookie sesi dari browser.
 */
export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/**
 * Memverifikasi guru aktif untuk route API /api/guru/*.
 */
export async function requireTeacherApi(): Promise<TeacherActor | NextResponse> {
  const session = await getCurrentSession();
  if (!session || session.kind !== "teacher") {
    return NextResponse.json(
      { error: "Sesi guru tidak ditemukan. Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const teacher = await prisma.teacher.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!teacher) {
    return NextResponse.json(
      { error: "Akun guru tidak ditemukan." },
      { status: 401 }
    );
  }

  if (!teacher.isActive) {
    return NextResponse.json(
      { error: "Akun guru dinonaktifkan oleh guru pemilik." },
      { status: 403 }
    );
  }

  return teacher;
}

/**
 * Memverifikasi Guru Pemilik (OWNER) untuk route manajemen rekan guru & penghapusan master data.
 */
export async function requireOwnerApi(): Promise<TeacherActor | NextResponse> {
  const result = await requireTeacherApi();
  if (result instanceof NextResponse) return result;

  if (result.role !== "OWNER") {
    return NextResponse.json(
      { error: "Akses ini khusus Guru Pemilik." },
      { status: 403 }
    );
  }

  return result;
}

/**
 * Memverifikasi siswa aktif untuk route API /api/siswa/*.
 */
export async function requireStudentApi(): Promise<StudentActor | NextResponse> {
  const session = await getCurrentSession();
  if (!session || session.kind !== "student") {
    return NextResponse.json(
      { error: "Sesi siswa tidak ditemukan. Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const student = await prisma.student.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nis: true,
      fullName: true,
      classId: true,
      isActive: true,
      classGroup: {
        select: { name: true },
      },
    },
  });

  if (!student) {
    return NextResponse.json(
      { error: "Akun siswa tidak ditemukan." },
      { status: 401 }
    );
  }

  if (!student.isActive) {
    return NextResponse.json(
      { error: "Akun siswa tidak aktif. Hubungi guru kelas." },
      { status: 403 }
    );
  }

  return {
    id: student.id,
    nis: student.nis,
    fullName: student.fullName,
    classId: student.classId,
    className: student.classGroup.name,
    isActive: student.isActive,
  };
}

/**
 * Guard halaman Server Component untuk portal guru.
 */
export async function requireTeacherPage(): Promise<TeacherActor> {
  const session = await getCurrentSession();
  if (!session || session.kind !== "teacher") {
    redirect("/guru/login");
  }

  const teacher = await prisma.teacher.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!teacher || !teacher.isActive) {
    redirect("/guru/login");
  }

  return teacher;
}

/**
 * Guard halaman Server Component untuk portal siswa.
 */
export async function requireStudentPage(): Promise<StudentActor> {
  const session = await getCurrentSession();
  if (!session || session.kind !== "student") {
    redirect("/");
  }

  const student = await prisma.student.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nis: true,
      fullName: true,
      classId: true,
      isActive: true,
      classGroup: {
        select: { name: true },
      },
    },
  });

  if (!student || !student.isActive) {
    redirect("/");
  }

  return {
    id: student.id,
    nis: student.nis,
    fullName: student.fullName,
    classId: student.classId,
    className: student.classGroup.name,
    isActive: student.isActive,
  };
}
