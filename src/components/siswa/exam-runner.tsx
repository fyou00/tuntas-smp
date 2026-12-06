"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";
import type { StudentSafeQuestion } from "@/lib/exam-engine";
import { sanitizePromptHtml } from "@/lib/question-schema";

export interface ExamAnswerEntry {
  questionId: string;
  selectedOptionKey: "A" | "B" | "C" | "D" | null;
  essayAnswer: string | null;
}

export interface ActiveExamState {
  attemptId: string;
  attemptNumber: number;
  maxAttempts: number;
  serverNow: string;
  effectiveDeadline: string | null;
  tabSwitchCount: number;
  trackTabSwitch: boolean;
  maxTabViolations: number | null;
  questions: StudentSafeQuestion[];
  answers: ExamAnswerEntry[];
}

export interface ExamGateInfo {
  sessionId: string;
  title: string;
  subjectName: string;
  description: string | null;
  durationMinutes: number | null;
  questionCount: number;
  attemptsUsed: number;
  maxAttempts: number;
  requiresToken: boolean;
  canStart: boolean;
  blockReason: string | null;
}

interface ExamRunnerProps {
  gateInfo: ExamGateInfo;
  initialActiveExam: ActiveExamState | null;
}

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

function buildInitialAnswerMap(
  attemptId: string,
  serverAnswers: ExamAnswerEntry[]
): Record<string, { selectedOptionKey: "A" | "B" | "C" | "D" | null; essayAnswer: string | null }> {
  const map: Record<
    string,
    { selectedOptionKey: "A" | "B" | "C" | "D" | null; essayAnswer: string | null }
  > = {};

  for (const item of serverAnswers) {
    map[item.questionId] = {
      selectedOptionKey: item.selectedOptionKey,
      essayAnswer: item.essayAnswer,
    };
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(`tuntas_exam_${attemptId}`);
      if (raw) {
        const localParsed = JSON.parse(raw) as Record<
          string,
          { selectedOptionKey?: "A" | "B" | "C" | "D" | null; essayAnswer?: string | null }
        >;
        for (const [qId, val] of Object.entries(localParsed)) {
          const hasLocalValue =
            val.selectedOptionKey !== undefined || val.essayAnswer !== undefined;
          if (hasLocalValue) {
            map[qId] = {
              selectedOptionKey:
                val.selectedOptionKey ?? map[qId]?.selectedOptionKey ?? null,
              essayAnswer: val.essayAnswer ?? map[qId]?.essayAnswer ?? null,
            };
          }
        }
      }
    } catch {
      // Abaikan jika localStorage tidak valid
    }
  }

  return map;
}

export function ExamRunner({ gateInfo, initialActiveExam }: ExamRunnerProps) {
  const router = useRouter();

  const [activeExam, setActiveExam] = useState<ActiveExamState | null>(initialActiveExam);
  const [tokenInput, setTokenInput] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [answersMap, setAnswersMap] = useState<
    Record<string, { selectedOptionKey: "A" | "B" | "C" | "D" | null; essayAnswer: string | null }>
  >(() =>
    initialActiveExam
      ? buildInitialAnswerMap(initialActiveExam.attemptId, initialActiveExam.answers)
      : {}
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [syncState, setSyncState] = useState<"saved" | "saving" | "offline">("saved");
  const [tabSwitchCount, setTabSwitchCount] = useState(
    initialActiveExam?.tabSwitchCount ?? 0
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  const dirtyQuestionIdsRef = useRef<Set<string>>(new Set());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clockOffsetMsRef = useRef<number>(0);
  const hasTriggeredSubmitRef = useRef<boolean>(false);
  const lastIntegritySentAtRef = useRef<number>(0);

  const storageKey = activeExam ? `tuntas_exam_${activeExam.attemptId}` : null;

  const flushDirtyAnswers = useCallback(async () => {
    if (!activeExam || dirtyQuestionIdsRef.current.size === 0) return;

    const idsToSync = Array.from(dirtyQuestionIdsRef.current);
    const payloadAnswers = idsToSync.map((questionId) => {
      const entry = answersMap[questionId] ?? {
        selectedOptionKey: null,
        essayAnswer: null,
      };
      return {
        questionId,
        selectedOptionKey: entry.selectedOptionKey,
        essayAnswer: entry.essayAnswer,
      };
    });

    setSyncState("saving");
    try {
      const response = await fetch(
        `/api/siswa/attempts/${activeExam.attemptId}/answer`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: payloadAnswers }),
        }
      );

      const data = (await response.json().catch(() => null)) as {
        autoSubmitted?: boolean;
        alreadySubmitted?: boolean;
        redirectTo?: string;
      } | null;

      if (data?.autoSubmitted || data?.alreadySubmitted) {
        if (storageKey) window.localStorage.removeItem(storageKey);
        router.push(data.redirectTo ?? `/siswa/hasil/${gateInfo.sessionId}`);
        router.refresh();
        return;
      }

      if (!response.ok) {
        setSyncState("offline");
        return;
      }

      for (const id of idsToSync) {
        dirtyQuestionIdsRef.current.delete(id);
      }
      setSyncState("saved");
    } catch {
      setSyncState("offline");
    }
  }, [activeExam, answersMap, gateInfo.sessionId, router, storageKey]);

  const submitExam = useCallback(
    async (isAuto: boolean) => {
      if (!activeExam || hasTriggeredSubmitRef.current) return;
      hasTriggeredSubmitRef.current = true;
      setIsSubmitting(true);
      setExamError(null);

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      const allAnswers = activeExam.questions.map((q) => {
        const entry = answersMap[q.id];
        return {
          questionId: q.id,
          selectedOptionKey: entry?.selectedOptionKey ?? null,
          essayAnswer: entry?.essayAnswer ?? null,
        };
      });

      try {
        const response = await fetch(
          `/api/siswa/attempts/${activeExam.attemptId}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              auto: isAuto,
              answers: allAnswers,
            }),
          }
        );

        const data = (await response.json().catch(() => null)) as {
          error?: string;
          redirectTo?: string;
        } | null;

        if (!response.ok) {
          hasTriggeredSubmitRef.current = false;
          setIsSubmitting(false);
          setExamError(data?.error ?? "Gagal mengumpulkan jawaban.");
          return;
        }

        if (storageKey) {
          window.localStorage.removeItem(storageKey);
        }
        router.push(data?.redirectTo ?? `/siswa/hasil/${gateInfo.sessionId}`);
        router.refresh();
      } catch {
        hasTriggeredSubmitRef.current = false;
        setIsSubmitting(false);
        setExamError("Koneksi terputus saat mengumpulkan jawaban. Coba lagi.");
      }
    },
    [activeExam, answersMap, gateInfo.sessionId, router, storageKey]
  );

  // Hitung offset jam server & jalankan countdown timer
  useEffect(() => {
    if (!activeExam?.effectiveDeadline) {
      setRemainingSeconds(null);
      return;
    }

    clockOffsetMsRef.current =
      new Date(activeExam.serverNow).getTime() - Date.now();
    const deadlineMs = new Date(activeExam.effectiveDeadline).getTime();

    const updateTick = () => {
      const serverNowApprox = Date.now() + clockOffsetMsRef.current;
      const diffSec = Math.max(0, Math.floor((deadlineMs - serverNowApprox) / 1000));
      setRemainingSeconds(diffSec);
      if (diffSec === 0 && !hasTriggeredSubmitRef.current) {
        void submitExam(true);
      }
    };

    updateTick();
    const interval = setInterval(updateTick, 1000);
    return () => clearInterval(interval);
  }, [activeExam, submitExam]);

  // Sinkronisasi ulang saat koneksi internet pulih
  useEffect(() => {
    if (!activeExam) return;
    const handleOnline = () => {
      void flushDirtyAnswers();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [activeExam, flushDirtyAnswers]);

  // Deteksi pindah tab / keluar jendela selama ujian aktif
  useEffect(() => {
    if (!activeExam || !activeExam.trackTabSwitch) return;

    const sendIntegrityEvent = async (eventType: "TAB_HIDDEN" | "WINDOW_BLUR") => {
      if (hasTriggeredSubmitRef.current) return;
      const now = Date.now();
      if (now - lastIntegritySentAtRef.current < 1500) return;
      lastIntegritySentAtRef.current = now;

      try {
        const response = await fetch(
          `/api/siswa/attempts/${activeExam.attemptId}/integrity`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ eventType }),
          }
        );

        const data = (await response.json().catch(() => null)) as {
          tabSwitchCount?: number;
          autoSubmitted?: boolean;
          redirectTo?: string;
        } | null;

        if (typeof data?.tabSwitchCount === "number") {
          setTabSwitchCount(data.tabSwitchCount);
        }
        if (data?.autoSubmitted) {
          hasTriggeredSubmitRef.current = true;
          if (storageKey) window.localStorage.removeItem(storageKey);
          router.push(data.redirectTo ?? `/siswa/hasil/${gateInfo.sessionId}`);
          router.refresh();
        }
      } catch {
        // Jangan ganggu pengerjaan siswa jika log gagal dikirim sementara
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        void sendIntegrityEvent("TAB_HIDDEN");
      }
    };

    const handleBlur = () => {
      void sendIntegrityEvent("WINDOW_BLUR");
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
    };
  }, [activeExam, gateInfo.sessionId, router, storageKey]);

  // Bersihkan debounce timer saat unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleStartExam = async (e: FormEvent) => {
    e.preventDefault();
    if (gateInfo.requiresToken && !tokenInput.trim()) {
      setStartError("Masukkan kode token dari guru terlebih dahulu.");
      return;
    }

    setStartError(null);
    setIsStarting(true);

    try {
      const response = await fetch(`/api/siswa/sessions/${gateInfo.sessionId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenInput.trim() || undefined }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        autoSubmitted?: boolean;
        redirectTo?: string;
        serverNow?: string;
        effectiveDeadline?: string | null;
        session?: {
          trackTabSwitch: boolean;
          maxTabViolations: number | null;
        };
        attempt?: {
          id: string;
          attemptNumber: number;
          maxAttempts: number;
          tabSwitchCount: number;
        };
        questions?: StudentSafeQuestion[];
        answers?: ExamAnswerEntry[];
      } | null;

      if (data?.autoSubmitted) {
        router.push(data.redirectTo ?? `/siswa/hasil/${gateInfo.sessionId}`);
        router.refresh();
        return;
      }

      if (!response.ok || !data?.attempt || !data.questions || !data.serverNow) {
        setStartError(data?.error ?? "Gagal memulai ujian remedial.");
        return;
      }

      const nextExam: ActiveExamState = {
        attemptId: data.attempt.id,
        attemptNumber: data.attempt.attemptNumber,
        maxAttempts: data.attempt.maxAttempts,
        serverNow: data.serverNow,
        effectiveDeadline: data.effectiveDeadline ?? null,
        tabSwitchCount: data.attempt.tabSwitchCount,
        trackTabSwitch: data.session?.trackTabSwitch ?? true,
        maxTabViolations: data.session?.maxTabViolations ?? null,
        questions: data.questions,
        answers: data.answers ?? [],
      };

      setActiveExam(nextExam);
      setAnswersMap(buildInitialAnswerMap(nextExam.attemptId, nextExam.answers));
      setTabSwitchCount(nextExam.tabSwitchCount);
      setCurrentIndex(0);
    } catch {
      setStartError("Tidak dapat terhubung ke server.");
    } finally {
      setIsStarting(false);
    }
  };

  const updateAnswer = (
    questionId: string,
    patch: { selectedOptionKey?: "A" | "B" | "C" | "D" | null; essayAnswer?: string | null }
  ) => {
    setAnswersMap((prev) => {
      const current = prev[questionId] ?? {
        selectedOptionKey: null,
        essayAnswer: null,
      };
      const nextMap = {
        ...prev,
        [questionId]: {
          selectedOptionKey:
            patch.selectedOptionKey !== undefined
              ? patch.selectedOptionKey
              : current.selectedOptionKey,
          essayAnswer:
            patch.essayAnswer !== undefined ? patch.essayAnswer : current.essayAnswer,
        },
      };

      if (storageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(nextMap));
        } catch {
          // Abaikan kuota storage penuh
        }
      }

      return nextMap;
    });

    dirtyQuestionIdsRef.current.add(questionId);
    setSyncState("saving");

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void flushDirtyAnswers();
    }, 1500);
  };

  const answeredCount = useMemo(() => {
    if (!activeExam) return 0;
    return activeExam.questions.filter((q) => {
      const ans = answersMap[q.id];
      if (!ans) return false;
      if (q.type === "MCQ") return Boolean(ans.selectedOptionKey);
      return Boolean(ans.essayAnswer && ans.essayAnswer.trim().length > 0);
    }).length;
  }, [activeExam, answersMap]);

  // Tampilan Gerbang Sebelum Memulai Ujian
  if (!activeExam) {
    return (
      <main className="flex flex-col gap-5">
        <Link
          href="/siswa"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-[14px] font-bold text-ink hover:underline w-fit"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Kembali ke beranda</span>
        </Link>

        <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-ink">
              {gateInfo.subjectName}
            </span>
            <h1 className="text-[22px] font-bold tracking-tight text-body leading-[1.25]">
              {gateInfo.title}
            </h1>
            {gateInfo.description && (
              <p className="text-[14px] text-muted leading-[1.5] mt-1">
                {gateInfo.description}
              </p>
            )}
          </div>

          <div className="border-t border-b border-rule py-3 flex flex-col gap-2 text-[14px]">
            <div className="flex items-center justify-between">
              <span className="text-muted">Jumlah soal</span>
              <span className="font-mono font-semibold text-body">
                {gateInfo.questionCount} butir
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Durasi pengerjaan</span>
              <span className="font-mono font-semibold text-body">
                {gateInfo.durationMinutes
                  ? `${gateInfo.durationMinutes} menit`
                  : "Tanpa batas timer"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Percobaan</span>
              <span className="font-mono font-semibold text-body">
                Ke-{gateInfo.attemptsUsed + 1} dari{" "}
                {gateInfo.maxAttempts === 99 ? "Hingga tuntas" : gateInfo.maxAttempts}
              </span>
            </div>
          </div>

          {!gateInfo.canStart ? (
            <div className="rounded-lg border border-warn-border bg-warn-bg p-3.5 text-[14px] text-warn font-medium">
              {gateInfo.blockReason ?? "Ujian remedial ini belum dapat dimulai."}
            </div>
          ) : (
            <form onSubmit={handleStartExam} className="flex flex-col gap-4">
              {gateInfo.requiresToken && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="exam-token"
                    className="text-[13px] font-medium text-muted inline-flex items-center gap-1.5"
                  >
                    <KeyRound className="w-4 h-4 text-ink" strokeWidth={1.75} />
                    <span>Kode token sesi dari guru</span>
                  </label>
                  <input
                    id="exam-token"
                    type="text"
                    autoCapitalize="characters"
                    maxLength={10}
                    value={tokenInput}
                    onChange={(e) => {
                      setTokenInput(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                      );
                      setStartError(null);
                    }}
                    placeholder="Contoh: ALJB7B"
                    className="h-12 px-3 rounded-lg border border-border bg-card font-mono text-[18px] font-bold tracking-widest text-body"
                  />
                </div>
              )}

              {startError && (
                <p role="status" className="text-[13px] font-medium text-fail">
                  {startError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                fullWidth
                disabled={isStarting}
                className="min-h-[48px]"
              >
                {isStarting ? "Menyiapkan soal..." : "Mulai ujian sekarang"}
              </Button>
            </form>
          )}
        </section>
      </main>
    );
  }

  // Tampilan Ujian Ulang Aktif (sesuai FigCraft Mobile 03 — tanpa tombol Ragu, banner dalam margin 20px, footer 2 tombol tanpa border)
  const currentQuestion = activeExam.questions[currentIndex];
  const currentAnswer = currentQuestion ? answersMap[currentQuestion.id] : undefined;
  const isLastQuestion = currentIndex === activeExam.questions.length - 1;
  const isCriticalTime = remainingSeconds !== null && remainingSeconds <= 300;

  return (
    <main className="flex flex-col gap-4 pb-6">
      {/* Header Ujian */}
      <header className="flex items-start justify-between gap-2 pb-3 border-b border-rule">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink truncate">
            {gateInfo.subjectName}
          </p>
          <h1 className="text-[16px] font-bold text-body truncate">
            {gateInfo.title}
          </h1>
          <div className="mt-1.5">
            <StatusDot
              label={
                syncState === "saving"
                  ? "Menyimpan..."
                  : syncState === "offline"
                    ? "Offline · tersimpan di HP"
                    : "Tersimpan otomatis"
              }
              tone={
                syncState === "saving"
                  ? "warn"
                  : syncState === "offline"
                    ? "fail"
                    : "pass"
              }
            />
          </div>
        </div>

        <div
          aria-label="Sisa waktu ujian"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[15px] font-bold shrink-0 ${
            isCriticalTime
              ? "bg-fail-bg border-fail-border text-fail"
              : "bg-card border-border text-ink"
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>
            {remainingSeconds !== null
              ? formatCountdown(remainingSeconds)
              : "Mandiri"}
          </span>
        </div>
      </header>

      {/* Rail Nomor Soal Atas (tanpa Ragu; siswa melompat/melewati lewat kotak nomor) */}
      <nav
        aria-label="Navigasi nomor soal"
        className="flex flex-wrap gap-2"
      >
        {activeExam.questions.map((question, idx) => {
          const isCurrent = idx === currentIndex;
          const ans = answersMap[question.id];
          const isAnswered =
            question.type === "MCQ"
              ? Boolean(ans?.selectedOptionKey)
              : Boolean(ans?.essayAnswer && ans.essayAnswer.trim().length > 0);

          return (
            <button
              key={question.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-current={isCurrent ? "step" : undefined}
              aria-label={`Soal nomor ${idx + 1}${isAnswered ? ", sudah dijawab" : ""}`}
              className={`w-10 h-10 rounded-lg border font-mono text-[14px] font-bold cursor-pointer transition-colors ${
                isCurrent
                  ? "bg-ink text-paper border-ink"
                  : isAnswered
                    ? "bg-pass-bg text-pass border-pass-border"
                    : "bg-card text-body border-border"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </nav>

      {/* Banner Peringatan Pindah Tab — berada di dalam margin 20px dengan border-radius 8px */}
      {activeExam.trackTabSwitch && tabSwitchCount > 0 && (
        <div
          role="status"
          className="rounded-lg border border-warn-border bg-warn-bg px-4 py-2.5 text-[13px] font-medium text-warn"
        >
          {tabSwitchCount}x pindah layar tercatat · Tetap di halaman ujian
        </div>
      )}

      {examError && (
        <div
          role="status"
          className="rounded-lg border border-fail-border bg-fail-bg px-4 py-2.5 text-[13px] font-medium text-fail"
        >
          {examError}
        </div>
      )}

      {/* Konten Soal Aktif */}
      {currentQuestion && (
        <section className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span className="font-mono font-semibold text-ink">
              Soal {currentIndex + 1} dari {activeExam.questions.length}
            </span>
            <span className="font-mono">{currentQuestion.maxPoints} poin</span>
          </div>

          <div
            className="text-[16px] text-body leading-[1.6]"
            dangerouslySetInnerHTML={{
              __html: sanitizePromptHtml(currentQuestion.promptHtml),
            }}
          />

          {currentQuestion.imageUrl && (
            <img
              src={currentQuestion.imageUrl}
              alt={`Lampiran soal nomor ${currentIndex + 1}`}
              className="max-h-64 rounded-lg border border-border object-contain bg-paper"
            />
          )}

          {currentQuestion.type === "MCQ" ? (
            <div className="flex flex-col gap-2.5 pt-1">
              {currentQuestion.options.map((opt) => {
                const isSelected = currentAnswer?.selectedOptionKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      updateAnswer(currentQuestion.id, {
                        selectedOptionKey: opt.key,
                      })
                    }
                    className={`min-h-[48px] w-full text-left px-4 py-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                      isSelected
                        ? "border-ink bg-surface text-body"
                        : "border-border bg-card text-body hover:bg-paper"
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-md font-mono text-[14px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-ink text-paper"
                          : "bg-surface text-ink border border-border"
                      }`}
                    >
                      {opt.key}
                    </span>

                    <div className="flex flex-col gap-2 flex-1 min-w-0">
                      {opt.text && (
                        <span className="text-[15px] leading-[1.45]">{opt.text}</span>
                      )}
                      {opt.imageUrl && (
                        <img
                          src={opt.imageUrl}
                          alt={`Gambar pilihan ${opt.key}`}
                          className="max-h-36 rounded-lg border border-border object-contain bg-card"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 pt-1">
              <label htmlFor="essay-answer" className="text-[13px] font-medium text-muted">
                Jawaban uraian Anda
              </label>
              <textarea
                id="essay-answer"
                rows={6}
                value={currentAnswer?.essayAnswer ?? ""}
                onChange={(e) =>
                  updateAnswer(currentQuestion.id, { essayAnswer: e.target.value })
                }
                placeholder="Tulis langkah dan jawaban Anda dengan jelas di sini..."
                className="w-full p-3.5 rounded-xl border border-border bg-card text-[15px] text-body leading-[1.55] focus-visible:outline-2 focus-visible:outline-ink"
              />
            </div>
          )}
        </section>
      )}

      {/* Footer bersih tanpa border card, tepat 2 tombol dengan jarak 16px */}
      <footer className="flex gap-4 pt-1">
        <Button
          variant="secondary"
          fullWidth
          disabled={currentIndex === 0 || isSubmitting}
          onClick={() => setCurrentIndex((idx) => Math.max(0, idx - 1))}
        >
          <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>Sebelumnya</span>
        </Button>

        <Button
          variant="primary"
          fullWidth
          disabled={isSubmitting}
          onClick={() => {
            if (!isLastQuestion) {
              setCurrentIndex((idx) =>
                Math.min(activeExam.questions.length - 1, idx + 1)
              );
            } else {
              setConfirmOpen(true);
            }
          }}
        >
          <span>{isLastQuestion ? "Kumpulkan" : "Berikutnya"}</span>
          {!isLastQuestion && (
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          )}
        </Button>
      </footer>

      {/* Dialog Konfirmasi Kumpulkan */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-dialog-title"
          className="fixed inset-0 z-50 bg-body/45 flex items-center justify-center p-5"
        >
          <div className="bg-card border border-border rounded-xl max-w-[360px] w-full p-5 flex flex-col gap-4">
            <div>
              <h2 id="submit-dialog-title" className="text-[18px] font-bold text-body">
                Kumpulkan jawaban ujian?
              </h2>
              <p className="text-[14px] text-muted mt-1.5 leading-[1.5]">
                Anda sudah menjawab{" "}
                <strong className="font-mono text-body">
                  {answeredCount} dari {activeExam.questions.length}
                </strong>{" "}
                soal. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.
              </p>
            </div>

            {answeredCount < activeExam.questions.length && (
              <p className="rounded-lg border border-warn-border bg-warn-bg px-3.5 py-2.5 text-[13px] font-medium text-warn">
                Masih ada {activeExam.questions.length - answeredCount} soal yang belum
                diisi.
              </p>
            )}

            <div className="flex gap-3">
              <Button
                variant="secondary"
                fullWidth
                disabled={isSubmitting}
                onClick={() => setConfirmOpen(false)}
              >
                Periksa lagi
              </Button>
              <Button
                variant="primary"
                fullWidth
                disabled={isSubmitting}
                onClick={() => void submitExam(false)}
              >
                {isSubmitting ? "Mengirim..." : "Ya, kumpulkan"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
