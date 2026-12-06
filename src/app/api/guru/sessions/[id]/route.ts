import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { calculateFinalGrade } from "@/lib/grading";
import { prisma } from "@/lib/prisma";
import { normalizeSessionData, sessionPayloadSchema } from "@/lib/session-schema";

export const dynamic = "force-dynamic";

const statusOnlySchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "CLOSED"]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      include: {
        subject: {
          select: { id: true, name: true, defaultKkm: true },
        },
        questions: {
          orderBy: { orderIndex: "asc" },
        },
        enrollments: {
          orderBy: [
            { student: { classGroup: { gradeLevel: "asc" } } },
            { student: { classGroup: { name: "asc" } } },
            { student: { fullName: "asc" } },
          ],
          include: {
            student: {
              select: {
                id: true,
                nis: true,
                fullName: true,
                classId: true,
                classGroup: {
                  select: { name: true },
                },
              },
            },
            _count: {
              select: { attempts: true },
            },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ session });
  } catch (error) {
    console.error("Get session detail error:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail sesi remedial." },
      { status: 500 }
    );
  }
}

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

  try {
    const existing = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      include: {
        _count: {
          select: {
            enrollments: true,
            questions: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const record = body as Record<string, unknown>;
    const isStatusOnly =
      typeof record?.status === "string" && Object.keys(record).length === 1;

    if (isStatusOnly) {
      const parsedStatus = statusOnlySchema.safeParse(body);
      if (!parsedStatus.success) {
        return NextResponse.json(
          { error: "Status sesi tidak valid." },
          { status: 400 }
        );
      }

      if (parsedStatus.data.status === "ACTIVE") {
        if (existing._count.enrollments === 0) {
          return NextResponse.json(
            { error: "Pilih minimal satu siswa peserta sebelum mengaktifkan sesi." },
            { status: 400 }
          );
        }
        if (existing._count.questions === 0) {
          return NextResponse.json(
            { error: "Buat minimal satu butir soal sebelum mengaktifkan sesi." },
            { status: 400 }
          );
        }
      }

      const session = await prisma.remedialSession.update({
        where: { id: existing.id },
        data: { status: parsedStatus.data.status },
      });

      return NextResponse.json({ session });
    }

    const parsed = sessionPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Pengaturan sesi tidak valid." },
        { status: 400 }
      );
    }

    const normalized = normalizeSessionData(parsed.data);

    const subject = await prisma.subject.findFirst({
      where: { id: normalized.subjectId, teacherId: actor.id },
      select: { id: true },
    });
    if (!subject) {
      return NextResponse.json(
        { error: "Mata pelajaran tidak ditemukan pada akun Anda." },
        { status: 404 }
      );
    }

    const kkmOrPolicyChanged =
      normalized.kkm !== existing.kkm ||
      normalized.gradingPolicy !== existing.gradingPolicy;

    const updated = await prisma.$transaction(async (tx) => {
      const session = await tx.remedialSession.update({
        where: { id: existing.id },
        data: normalized,
      });

      if (kkmOrPolicyChanged) {
        const gradedEnrollments = await tx.remedialEnrollment.findMany({
          where: {
            sessionId: existing.id,
            rawRemedialScore: { not: null },
          },
          select: {
            id: true,
            initialScore: true,
            rawRemedialScore: true,
          },
        });

        for (const item of gradedEnrollments) {
          if (item.rawRemedialScore === null) continue;
          const computed = calculateFinalGrade({
            initialScore: item.initialScore,
            rawRemedialScore: item.rawRemedialScore,
            kkm: session.kkm,
            policy: session.gradingPolicy,
          });
          await tx.remedialEnrollment.update({
            where: { id: item.id },
            data: {
              finalScore: computed.finalScore,
              isPassed: computed.isPassed,
            },
          });
        }
      }

      return session;
    });

    return NextResponse.json({ session: updated });
  } catch (error) {
    console.error("Update session error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui sesi remedial." },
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
    const existing = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const attemptsCount = await prisma.submissionAttempt.count({
      where: {
        enrollment: { sessionId: existing.id },
      },
    });

    if (attemptsCount > 0) {
      return NextResponse.json(
        {
          error:
            "Sesi sudah memiliki riwayat pengerjaan siswa dan tidak dapat dihapus. Gunakan status Tutup sesi.",
        },
        { status: 409 }
      );
    }

    await prisma.remedialSession.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete session error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus sesi remedial." },
      { status: 500 }
    );
  }
}
