import { TeachersManager } from "@/components/guru/teachers-manager";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RekanGuruPage() {
  const actor = await requireTeacherPage();

  const teachers = await prisma.teacher.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      _count: {
        select: {
          sessions: true,
          subjects: true,
        },
      },
    },
  });

  return (
    <TeachersManager
      currentTeacherId={actor.id}
      isOwner={actor.role === "OWNER"}
      initialTeachers={teachers}
    />
  );
}
