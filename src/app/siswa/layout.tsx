import type { ReactNode } from "react";
import { requireStudentPage } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function SiswaLayout({ children }: { children: ReactNode }) {
  await requireStudentPage();

  return (
    <div className="min-h-screen bg-paper mx-auto max-w-[430px] px-5 py-6">
      {children}
    </div>
  );
}
