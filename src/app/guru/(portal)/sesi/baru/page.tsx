import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireTeacherPage } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function BuatSesiBaruStubPage() {
  await requireTeacherPage();

  return (
    <div className="flex flex-col gap-6 max-w-[680px]">
      <Link
        href="/guru"
        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink hover:underline w-fit"
      >
        <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
        <span>Kembali ke daftar sesi</span>
      </Link>

      <section className="bg-card border border-border rounded-xl p-6 flex flex-col gap-4">
        <h1 className="text-[24px] font-bold tracking-tight text-body leading-[1.2]">
          Wizard pembuatan sesi remedial
        </h1>
        <p className="text-[14px] text-muted leading-[1.55]">
          Alur pembuatan sesi remedial 3 langkah (pengaturan jadwal &amp; KKM, pilih
          peserta per kelas atau impor skor awal, serta editor soal pilihan ganda dan
          esai) akan aktif pada tahap implementasi berikutnya (Slice 2).
        </p>
        <p className="text-[14px] text-body leading-[1.55]">
          Saat ini Anda sudah dapat melengkapi data master kelas, daftar siswa beserta
          PIN masuknya, mata pelajaran, dan akun rekan guru.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/guru/kelas"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body transition-colors"
          >
            Siapkan kelas dan siswa
          </Link>
          <Link
            href="/guru/mapel"
            className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-card text-ink border border-border hover:bg-surface transition-colors"
          >
            Atur mata pelajaran
          </Link>
        </div>
      </section>
    </div>
  );
}
