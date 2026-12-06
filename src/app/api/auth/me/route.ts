import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getCurrentSession();
  if (!actor) {
    return NextResponse.json(
      { error: "Belum masuk." },
      { status: 401 }
    );
  }
  return NextResponse.json({ actor });
}
