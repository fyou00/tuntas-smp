import Link from "next/link";
import { SessionForm } from "@/components/guru/session-form";
import { SessionStepHeader } from "@/components/guru/session-step-header";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function BuatSesiBaruPage() {
  const teacher = await requireTeacherPage();

  const subjects = await prisma.subject.findMany({
    where: { teacherId: teacher.id },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      defaultKkm: true,
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <SessionStepHeader activeStep={1} />

      {subjects.length === 0 ? (
        <section className="bg-card border border-border rounded-xl p-6 flex flex-col gap-3 max-w-[640px]">
          <h2 className="text-[18px] font-bold text-body">
            Tambahkan mata pelajaran terlebih dahulu
          </h2>
          <p className="text-[14px] text-muted leading-[1.5]">
            Anda perlu memiliki minimal satu mata pelajaran agar sesi remedial dapat
            dikaitkan ke mapel dan KKM bawaannya.
          </p>
          <div>
            <Link
              href="/guru/mapel"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body transition-colors"
            >
              Buka pengaturan mapel
            </Link>
          </div>
        </section>
      ) : (
        <SessionForm subjects={subjects} />
      )}
    </div>
  );
}
