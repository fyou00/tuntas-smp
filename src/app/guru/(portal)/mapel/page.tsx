import { SubjectsManager } from "@/components/guru/subjects-manager";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MapelPage() {
  const teacher = await requireTeacherPage();

  const subjects = await prisma.subject.findMany({
    where: { teacherId: teacher.id },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      defaultKkm: true,
      _count: {
        select: { sessions: true },
      },
    },
  });

  return <SubjectsManager initialSubjects={subjects} />;
}
