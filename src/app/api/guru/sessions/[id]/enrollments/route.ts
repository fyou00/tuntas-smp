import { NextResponse } from "next/server";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { calculateFinalGrade } from "@/lib/grading";
import { prisma } from "@/lib/prisma";

const enrollmentSyncSchema = z.object({
  entries: z.array(
    z.object({
      studentId: z.string().trim().min(1),
      initialScore: z.number().min(0).max(100).nullable(),
    })
  ),
});

export async function PUT(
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

  const parsed = enrollmentSyncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Daftar peserta tidak valid." },
      { status: 400 }
    );
  }

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true, kkm: true, gradingPolicy: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const entryMap = new Map<string, number | null>();
    for (const item of parsed.data.entries) {
      const score =
        item.initialScore === null
          ? null
          : Math.round(item.initialScore * 100) / 100;
      entryMap.set(item.studentId, score);
    }

    const preservedLockedStudents: string[] = [];

    const enrollments = await prisma.$transaction(async (tx) => {
      const existing = await tx.remedialEnrollment.findMany({
        where: { sessionId: session.id },
        include: {
          student: { select: { fullName: true } },
          _count: { select: { attempts: true } },
        },
      });

      const existingByStudent = new Map(existing.map((e) => [e.studentId, e]));

      // Hapus peserta yang tidak lagi dicentang (hanya jika belum punya attempt)
      for (const item of existing) {
        if (!entryMap.has(item.studentId)) {
          if (item._count.attempts > 0) {
            preservedLockedStudents.push(item.student.fullName);
          } else {
            await tx.remedialEnrollment.delete({ where: { id: item.id } });
          }
        }
      }

      // Tambah atau perbarui peserta yang dicentang
      for (const [studentId, initialScore] of entryMap.entries()) {
        const current = existingByStudent.get(studentId);
        if (!current) {
          await tx.remedialEnrollment.create({
            data: {
              sessionId: session.id,
              studentId,
              initialScore,
            },
          });
        } else {
          let finalScore = current.finalScore;
          let isPassed = current.isPassed;

          if (current.rawRemedialScore !== null) {
            const recomputed = calculateFinalGrade({
              initialScore,
              rawRemedialScore: current.rawRemedialScore,
              kkm: session.kkm,
              policy: session.gradingPolicy,
            });
            finalScore = recomputed.finalScore;
            isPassed = recomputed.isPassed;
          }

          await tx.remedialEnrollment.update({
            where: { id: current.id },
            data: {
              initialScore,
              finalScore,
              isPassed,
            },
          });
        }
      }

      return tx.remedialEnrollment.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          studentId: true,
          initialScore: true,
          status: true,
          _count: { select: { attempts: true } },
        },
      });
    });

    return NextResponse.json({
      enrollments,
      preservedLockedStudents,
    });
  } catch (error) {
    console.error("Sync enrollments error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan daftar peserta remedial." },
      { status: 500 }
    );
  }
}
