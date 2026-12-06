import { NextResponse } from "next/server";
import { requireTeacherApi } from "@/lib/auth-guards";
import { getSessionMonitorData } from "@/lib/session-monitor-data";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const actor = await requireTeacherApi();
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const classId = searchParams.get("classId")?.trim() || undefined;

  try {
    const monitor = await getSessionMonitorData(id, actor.id, classId);
    if (!monitor) {
      return NextResponse.json(
        { error: "Sesi remedial tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ monitor });
  } catch (error) {
    console.error("Monitor session error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data pemantauan sesi." },
      { status: 500 }
    );
  }
}
