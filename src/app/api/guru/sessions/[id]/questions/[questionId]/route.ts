import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { questionInputSchema, sanitizePromptHtml } from "@/lib/question-schema";

const moveSchema = z.object({
  move: z.enum(["up", "down"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; questionId: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id, questionId } = await context.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const record = body as Record<string, unknown>;
    if (typeof record?.move === "string" && Object.keys(record).length === 1) {
      const parsedMove = moveSchema.safeParse(body);
      if (!parsedMove.success) {
        return NextResponse.json({ error: "Arah pindah soal tidak valid." }, { status: 400 });
      }

      const questions = await prisma.question.findMany({
        where: { sessionId: session.id },
        orderBy: { orderIndex: "asc" },
        select: { id: true, orderIndex: true },
      });

      const currentIdx = questions.findIndex((q) => q.id === questionId);
      if (currentIdx === -1) {
        return NextResponse.json({ error: "Soal tidak ditemukan." }, { status: 404 });
      }

      const swapIdx =
        parsedMove.data.move === "up" ? currentIdx - 1 : currentIdx + 1;
      if (swapIdx >= 0 && swapIdx < questions.length) {
        const current = questions[currentIdx];
        const neighbor = questions[swapIdx];

        await prisma.$transaction([
          prisma.question.update({
            where: { id: current.id },
            data: { orderIndex: neighbor.orderIndex },
          }),
          prisma.question.update({
            where: { id: neighbor.id },
            data: { orderIndex: current.orderIndex },
          }),
        ]);
      }

      const updatedQuestions = await prisma.question.findMany({
        where: { sessionId: session.id },
        orderBy: { orderIndex: "asc" },
      });
      return NextResponse.json({ questions: updatedQuestions });
    }

    const existing = await prisma.question.findFirst({
      where: { id: questionId, sessionId: session.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Soal tidak ditemukan." }, { status: 404 });
    }

    const parsed = questionInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data soal tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const isMcq = data.type === "MCQ";

    const question = await prisma.question.update({
      where: { id: existing.id },
      data: {
        type: data.type,
        promptHtml: sanitizePromptHtml(data.promptHtml),
        imageUrl: data.imageUrl?.trim() || null,
        optionsJson: isMcq
          ? data.options?.map((opt) => ({
              key: opt.key,
              text: opt.text,
              imageUrl: opt.imageUrl?.trim() || null,
            }))
          : Prisma.DbNull,
        correctOptionKey: isMcq ? data.correctOptionKey ?? null : null,
        maxPoints: data.maxPoints,
        explanationText: data.explanationText?.trim() || null,
        rubricNote: data.rubricNote?.trim() || null,
      },
    });

    return NextResponse.json({ question });
  } catch (error) {
    console.error("Update question error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui butir soal." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; questionId: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id, questionId } = await context.params;

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const target = await prisma.question.findFirst({
      where: { id: questionId, sessionId: session.id },
      include: {
        _count: { select: { answers: true } },
      },
    });

    if (!target) {
      return NextResponse.json({ error: "Soal tidak ditemukan." }, { status: 404 });
    }

    if (target._count.answers > 0) {
      return NextResponse.json(
        {
          error:
            "Soal sudah memiliki jawaban siswa sehingga tidak dapat dihapus. Anda tetap dapat mengedit teks atau kunci jawaban lalu menggunakan Hitung ulang PG.",
        },
        { status: 409 }
      );
    }

    const remaining = await prisma.$transaction(async (tx) => {
      await tx.question.delete({ where: { id: target.id } });
      const list = await tx.question.findMany({
        where: { sessionId: session.id },
        orderBy: { orderIndex: "asc" },
      });

      for (let i = 0; i < list.length; i += 1) {
        if (list[i].orderIndex !== i + 1) {
          await tx.question.update({
            where: { id: list[i].id },
            data: { orderIndex: i + 1 },
          });
          list[i].orderIndex = i + 1;
        }
      }
      return list;
    });

    return NextResponse.json({ ok: true, questions: remaining });
  } catch (error) {
    console.error("Delete question error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus butir soal." },
      { status: 500 }
    );
  }
}
