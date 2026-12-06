import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const count = await prisma.teacher.count();
    return NextResponse.json({
      hasOwner: count > 0,
      dbUnavailable: false,
    });
  } catch (error) {
    console.error("Bootstrap status check failed:", error);
    return NextResponse.json(
      {
        hasOwner: true,
        dbUnavailable: true,
        error: "Database belum terhubung.",
      },
      { status: 503 }
    );
  }
}
