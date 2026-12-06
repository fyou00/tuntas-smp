import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import {
  buildRekapRows,
  generateRekapCsvString,
  generateRekapXlsxBuffer,
  sanitizeFilenameSlug,
} from "@/lib/export-rekap";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format")?.toLowerCase() === "csv" ? "csv" : "xlsx";
  const classId = searchParams.get("classId")?.trim() || undefined;

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      include: {
        enrollments: {
          where: classId ? { student: { classId } } : undefined,
          orderBy: [
            { student: { classGroup: { gradeLevel: "asc" } } },
            { student: { classGroup: { name: "asc" } } },
            { student: { fullName: "asc" } },
          ],
          include: {
            student: {
              select: {
                nis: true,
                fullName: true,
                classGroup: { select: { name: true } },
              },
            },
            attempts: {
              orderBy: { attemptNumber: "desc" },
              select: {
                status: true,
                submittedAt: true,
                tabSwitchCount: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Sesi remedial tidak ditemukan." },
        { status: 404 }
      );
    }

    const rekapInput = session.enrollments.map((enr) => {
      const latestCompleted = enr.attempts.find(
        (att) => att.status !== "IN_PROGRESS" && att.submittedAt !== null
      );
      const totalTabSwitches = enr.attempts.reduce(
        (sum, att) => sum + att.tabSwitchCount,
        0
      );

      return {
        nis: enr.student.nis,
        fullName: enr.student.fullName,
        className: enr.student.classGroup.name,
        initialScore: enr.initialScore,
        attemptsCount: enr.attempts.length,
        rawRemedialScore: enr.rawRemedialScore,
        finalScore: enr.finalScore,
        isPassed: enr.isPassed,
        status: enr.status,
        totalTabSwitches,
        lastSubmittedAt: latestCompleted?.submittedAt ?? null,
      };
    });

    const rows = buildRekapRows(rekapInput, {
      kkm: session.kkm,
      gradingPolicy: session.gradingPolicy,
    });

    const slug = sanitizeFilenameSlug(session.title);

    if (format === "csv") {
      const csv = generateRekapCsvString(rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${slug}-rekap.csv"`,
        },
      });
    }

    const xlsxBuffer = generateRekapXlsxBuffer(rows, session.title);
    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${slug}-rekap.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Export rekap error:", error);
    return NextResponse.json(
      { error: "Gagal mengekspor rekap nilai remedial." },
      { status: 500 }
    );
  }
}
