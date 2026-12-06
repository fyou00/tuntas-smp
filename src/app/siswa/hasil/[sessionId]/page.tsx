import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, ChevronLeft } from "lucide-react";
import { CircularScore } from "@/components/ui/circular-score";
import { requireStudentPage } from "@/lib/auth-guards";
import { formatWibTime } from "@/lib/exam-engine";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HasilRemedialSiswaPage(context: {
  params: Promise<{ sessionId: string }>;
}) {
  const student = await requireStudentPage();
  const { sessionId } = await context.params;

  const enrollment = await prisma.remedialEnrollment.findUnique({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId: student.id,
      },
    },
    include: {
      session: {
        select: {
          id: true,
          title: true,
          status: true,
          kkm: true,
          maxAttempts: true,
          showScoreToStudent: true,
          subject: { select: { name: true } },
          questions: {
            select: {
              type: true,
              maxPoints: true,
            },
          },
        },
      },
      attempts: {
        where: { status: { not: "IN_PROGRESS" } },
        orderBy: { attemptNumber: "desc" },
        select: {
          id: true,
          attemptNumber: true,
          status: true,
          submittedAt: true,
          mcqScore: true,
          essayScore: true,
          computedScore: true,
        },
      },
    },
  });

  if (!enrollment) {
    notFound();
  }

  const { session, attempts } = enrollment;
  const latestAttempt = attempts[0] ?? null;

  let mcqMaxPoints = 0;
  let essayMaxPoints = 0;
  for (const q of session.questions) {
    if (q.type === "MCQ") mcqMaxPoints += q.maxPoints;
    else essayMaxPoints += q.maxPoints;
  }

  const totalAttemptsCount = await prisma.submissionAttempt.count({
    where: { enrollmentId: enrollment.id },
  });

  const canRetry =
    session.status === "ACTIVE" &&
    !enrollment.isPassed &&
    enrollment.status === "GRADED" &&
    totalAttemptsCount < session.maxAttempts;

  const isScoreVisible =
    Boolean(latestAttempt) &&
    session.showScoreToStudent &&
    latestAttempt?.computedScore !== null &&
    enrollment.status === "GRADED";

  const rawScore =
    isScoreVisible && latestAttempt?.computedScore !== null
      ? latestAttempt.computedScore
      : 0;
  const passedLatest = rawScore >= session.kkm;

  return (
    <main className="flex flex-col gap-5">
      {/* Bar atas: hanya tautan Beranda (tanpa badge kanan) */}
      <nav aria-label="Navigasi kembali">
        <Link
          href="/siswa"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-bold text-ink hover:underline"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Beranda</span>
        </Link>
      </nav>

      {!latestAttempt ? (
        <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3">
          <h1 className="text-[19px] font-bold text-body">
            Belum ada hasil ujian tersimpan
          </h1>
          <p className="text-[14px] text-muted leading-[1.5]">
            Anda belum mengumpulkan percobaan ujian pada sesi{" "}
            <strong>{session.title}</strong>.
          </p>
          {session.status === "ACTIVE" && (
            <Link
              href={`/siswa/ujian/${session.id}`}
              className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body"
            >
              Mulai ujian remedial
            </Link>
          )}
        </section>
      ) : !isScoreVisible ? (
        <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-3">
          <span className="text-[13px] font-semibold text-ink">
            {session.subject.name}
          </span>
          <h1 className="text-[20px] font-bold text-body leading-[1.25]">
            Jawaban telah dikumpulkan
          </h1>
          <p className="text-[14px] text-muted leading-[1.5]">
            {enrollment.status === "SUBMITTED"
              ? "Jawaban Anda berisi soal esai uraian yang sedang diperiksa oleh guru mata pelajaran."
              : "Hasil nilai remedial akan ditampilkan setelah guru merilis nilai."}
          </p>
          <div className="border-t border-rule pt-3 mt-1 flex flex-col gap-2 text-[14px]">
            <div className="flex items-center justify-between">
              <span className="text-muted">Percobaan ke</span>
              <span className="font-mono font-semibold text-body">
                {latestAttempt.attemptNumber} dari{" "}
                {session.maxAttempts === 99 ? "Hingga tuntas" : session.maxAttempts}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Waktu selesai</span>
              <span className="font-mono font-semibold text-body">
                {latestAttempt.submittedAt
                  ? formatWibTime(latestAttempt.submittedAt)
                  : "—"}
              </span>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Kartu Skor Hasil Remedial — Circular Graph (hanya skor mentah remedial) */}
          <section
            className={`rounded-xl border p-5 flex items-center gap-4 ${
              passedLatest
                ? "bg-pass-bg/65 border-pass-border"
                : "bg-fail-bg/65 border-fail-border"
            }`}
          >
            <CircularScore
              score={rawScore}
              size={104}
              passed={passedLatest}
            />
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[13px] font-semibold text-ink">
                {session.subject.name}
              </span>
              <h1 className="text-[18px] font-bold text-body leading-[1.25]">
                {session.title}
              </h1>
              <p
                className={`text-[14px] font-semibold mt-0.5 ${
                  passedLatest ? "text-pass" : "text-fail"
                }`}
              >
                Nilai hasil remedial
              </p>
              <p className="text-[13px] text-muted font-mono">
                Batas KKM {session.kkm}
              </p>
            </div>
          </section>

          {/* Rincian Percobaan */}
          <section
            aria-label="Rincian hasil percobaan"
            className="bg-card border border-border rounded-xl divide-y divide-rule"
          >
            <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
              <span className="text-muted">Percobaan ke</span>
              <span className="font-mono font-semibold text-body">
                {latestAttempt.attemptNumber} dari{" "}
                {session.maxAttempts === 99 ? "Hingga tuntas" : session.maxAttempts}
              </span>
            </div>

            {mcqMaxPoints > 0 && (
              <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                <span className="text-muted">Pilihan ganda</span>
                <span className="font-mono font-semibold text-body">
                  {Math.round(latestAttempt.mcqScore)} / {mcqMaxPoints} poin
                </span>
              </div>
            )}

            {essayMaxPoints > 0 && (
              <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
                <span className="text-muted">Esai uraian</span>
                <span className="font-mono font-semibold text-body">
                  {Math.round(latestAttempt.essayScore)} / {essayMaxPoints} poin
                </span>
              </div>
            )}

            <div className="px-4 py-3.5 flex items-center justify-between text-[14px]">
              <span className="text-muted">Waktu selesai</span>
              <span className="font-mono font-semibold text-body">
                {latestAttempt.submittedAt
                  ? formatWibTime(latestAttempt.submittedAt)
                  : "—"}
              </span>
            </div>
          </section>
        </>
      )}

      {/* Kartu Instruksi Screenshot */}
      {latestAttempt && (
        <section className="bg-surface border border-border rounded-xl p-4 flex items-start gap-3">
          <Camera className="w-5 h-5 text-ink shrink-0 mt-0.5" strokeWidth={1.75} />
          <div className="flex flex-col gap-1">
            <h2 className="text-[14px] font-bold text-body">
              Kirim bukti hasil ke guru
            </h2>
            <p className="text-[13px] text-muted leading-[1.45]">
              Ambil tangkapan layar (screenshot) halaman ini lalu kirimkan kepada guru
              mata pelajaran sebagai bukti penyelesaian remedial.
            </p>
          </div>
        </section>
      )}

      {canRetry && (
        <Link
          href={`/siswa/ujian/${session.id}`}
          className="inline-flex items-center justify-center min-h-[48px] px-4 rounded-lg text-[14px] font-semibold bg-ink text-paper hover:bg-body transition-colors"
        >
          Ulangi ujian remedial
        </Link>
      )}
    </main>
  );
}
