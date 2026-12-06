import { ClassesStudentsManager } from "@/components/guru/classes-students-manager";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function KelasSiswaPage() {
  await requireTeacherPage();

  const [classes, students] = await Promise.all([
    prisma.classGroup.findMany({
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        gradeLevel: true,
        academicYear: true,
        _count: {
          select: { students: true },
        },
      },
    }),
    prisma.student.findMany({
      orderBy: [
        { classGroup: { gradeLevel: "asc" } },
        { classGroup: { name: "asc" } },
        { fullName: "asc" },
      ],
      select: {
        id: true,
        nis: true,
        fullName: true,
        classId: true,
        isActive: true,
        classGroup: {
          select: {
            id: true,
            name: true,
            gradeLevel: true,
            academicYear: true,
          },
        },
      },
    }),
  ]);

  return (
    <ClassesStudentsManager
      initialClasses={classes}
      initialStudents={students}
    />
  );
}
