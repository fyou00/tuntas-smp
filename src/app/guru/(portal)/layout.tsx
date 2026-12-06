import type { ReactNode } from "react";
import { TeacherSidebar } from "@/components/guru/sidebar";
import { requireTeacherPage } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function GuruPortalLayout({ children }: { children: ReactNode }) {
  const teacher = await requireTeacherPage();

  return (
    <div className="min-h-screen bg-paper flex flex-col lg:flex-row">
      <TeacherSidebar teacherName={teacher.name} teacherRole={teacher.role} />
      <main className="flex-1 min-w-0 px-5 py-6 sm:px-8 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1120px]">{children}</div>
      </main>
    </div>
  );
}
