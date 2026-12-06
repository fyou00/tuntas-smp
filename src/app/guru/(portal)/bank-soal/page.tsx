import Link from "next/link";
import { StatusDot } from "@/components/ui/status-dot";
import { requireTeacherPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export default async function BankSoalPage() {
  const teacher = await requireTeacherPage();

  const questions = await prisma.question.findMany({
    where: {
      session: {
        teacherId: teacher.id,
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      session: {
        select: {
          title: true,
          subject: {
            select: { name: true },
          },
        },
      },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[26px] font-bold tracking-tight text-body leading-[1.2]">
          Bank soal
        </h1>
        <p className="text-[14px] text-muted">
          Arsip butir soal pilihan ganda dan esai uraian dari seluruh sesi remedial Anda.
        </p>
      </header>

      {questions.length === 0 ? (
        <section className="bg-card border border-border rounded-xl p-6 flex flex-col gap-3">
          <h2 className="text-[18px] font-bold text-body">Belum ada soal tersimpan</h2>
          <p className="text-[14px] text-muted">
            Soal pilihan ganda dan esai uraian akan muncul di sini setelah Anda membuat
            sesi remedial dan menambahkan butir soal.
          </p>
          <div>
            <Link
              href="/guru"
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-surface transition-colors"
            >
              Kembali ke daftar sesi
            </Link>
          </div>
        </section>
      ) : (
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface/60">
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Mata pelajaran & sesi
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Jenis
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Cuplikan soal
                  </th>
                  <th className="py-3.5 px-4 text-[13px] font-semibold text-muted">
                    Bobot
                  </th>
                </tr>
              </thead>
              <tbody>
                {questions.map((question) => (
                  <tr
                    key={question.id}
                    className="border-b border-rule last:border-b-0 hover:bg-paper/60"
                  >
                    <td className="py-3.5 px-4 text-[14px]">
                      <div className="font-semibold text-body">
                        {question.session.subject.name}
                      </div>
                      <div className="text-[13px] text-muted">{question.session.title}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusDot
                        label={question.type === "MCQ" ? "Pilihan ganda" : "Esai uraian"}
                        tone={question.type === "MCQ" ? "ink" : "warn"}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-[14px] text-body max-w-[440px]">
                      <p className="line-clamp-2">{stripHtml(question.promptHtml)}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[14px] font-medium text-body">
                      {question.maxPoints} poin
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
