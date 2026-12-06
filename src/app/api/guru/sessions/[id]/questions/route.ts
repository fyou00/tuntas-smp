import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { questionInputSchema, sanitizePromptHtml } from "@/lib/question-schema";

export const dynamic = "force-dynamic";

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
      select: { id: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const questions = await prisma.question.findMany({
      where: { sessionId: session.id },
      orderBy: { orderIndex: "asc" },
    });

    return NextResponse.json({ questions });
  } catch (error) {
    console.error("List questions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar soal." },
      { status: 500 }
    );
  }
}

export async function POST(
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

  const parsed = questionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data soal tidak valid." },
      { status: 400 }
    );
  }

  try {
    const session = await prisma.remedialSession.findFirst({
      where: { id, teacherId: actor.id },
      select: { id: true },
    });

    if (!session) {
      return NextResponse.json({ error: "Sesi remedial tidak ditemukan." }, { status: 404 });
    }

    const lastQuestion = await prisma.question.findFirst({
      where: { sessionId: session.id },
      orderBy: { orderIndex: "desc" },
      select: { orderIndex: true },
    });

    const nextOrder = (lastQuestion?.orderIndex ?? 0) + 1;
    const data = parsed.data;
    const isMcq = data.type === "MCQ";

    const question = await prisma.question.create({
      data: {
        sessionId: session.id,
        orderIndex: nextOrder,
        type: data.type,
        promptHtml: sanitizePromptHtml(data.promptHtml),
        imageUrl: data.imageUrl?.trim() || null,
        optionsJson: isMcq
          ? data.options?.map((opt) => ({
              key: opt.key,
              text: opt.text,
              imageUrl: opt.imageUrl?.trim() || null,
            }))
          : undefined,
        correctOptionKey: isMcq ? data.correctOptionKey ?? null : null,
        maxPoints: data.maxPoints,
        explanationText: data.explanationText?.trim() || null,
        rubricNote: data.rubricNote?.trim() || null,
      },
    });

    return NextResponse.json({ question }, { status: 201 });
  } catch (error) {
    console.error("Create question error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan butir soal." },
      { status: 500 }
    );
  }
}
