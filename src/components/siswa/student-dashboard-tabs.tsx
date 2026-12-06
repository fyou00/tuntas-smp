"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, KeyRound } from "lucide-react";
import { StatusDot } from "@/components/ui/status-dot";

export interface StudentDashboardSessionItem {
  enrollmentId: string;
  enrollmentStatus: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  isPassed: boolean;
  attemptsUsed: number;
  rawRemedialScore: number | null;
  session: {
    id: string;
    title: string;
    mode: "SCHEDULED" | "TAKE_HOME";
    status: "DRAFT" | "ACTIVE" | "CLOSED";
    kkm: number;
    maxAttempts: number;
    durationMinutes: number | null;
    endAtIso: string | null;
    requiresToken: boolean;
    showScoreToStudent: boolean;
    subjectName: string;
    teacherName: string;
    questionCount: number;
  };
}

interface StudentDashboardTabsProps {
  items: StudentDashboardSessionItem[];
}

type TabKey = "kerjakan" | "menunggu" | "selesai";

function formatEndDateWib(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(".", ":");
}

export function StudentDashboardTabs({ items }: StudentDashboardTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("kerjakan");

  const categorized = useMemo(() => {
    const kerjakan: StudentDashboardSessionItem[] = [];
    const menunggu: StudentDashboardSessionItem[] = [];
    const selesai: StudentDashboardSessionItem[] = [];

    for (const item of items) {
      const canRetry =
        item.session.status === "ACTIVE" &&
        item.enrollmentStatus === "GRADED" &&
        !item.isPassed &&
        item.attemptsUsed < item.session.maxAttempts;

      const isKerjakan =
        item.session.status === "ACTIVE" &&
        (item.enrollmentStatus === "NOT_STARTED" ||
          item.enrollmentStatus === "IN_PROGRESS" ||
          canRetry);

      if (isKerjakan) {
        kerjakan.push(item);
      } else if (
        item.enrollmentStatus === "SUBMITTED" ||
        (item.enrollmentStatus === "GRADED" && !item.session.showScoreToStudent)
      ) {
        menunggu.push(item);
      } else {
        selesai.push(item);
      }
    }

    return { kerjakan, menunggu, selesai };
  }, [items]);

  const currentList = categorized[activeTab];

  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: "kerjakan", label: "Kerjakan", count: categorized.kerjakan.length },
    { key: "menunggu", label: "Menunggu", count: categorized.menunggu.length },
    { key: "selesai", label: "Selesai", count: categorized.selesai.length },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* 3 Tab Garis Bawah */}
      <div
        role="tablist"
        aria-label="Status jadwal remedial"
        className="grid grid-cols-3 border-b border-border"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[44px] pb-2.5 text-[14px] transition-colors border-b-2 -mb-[1px] cursor-pointer ${
                selected
                  ? "border-ink text-ink font-bold"
                  : "border-transparent text-muted font-medium hover:text-body"
              }`}
            >
              {tab.label} (<span className="font-mono">{tab.count}</span>)
            </button>
          );
        })}
      </div>

      {currentList.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1.5">
          <p className="text-[15px] font-semibold text-body">
            {activeTab === "kerjakan"
              ? "Tidak ada ujian yang perlu dikerjakan saat ini"
              : activeTab === "menunggu"
                ? "Belum ada ujian yang menunggu penilaian"
                : "Belum ada ujian remedial yang selesai"}
          </p>
          <p className="text-[13px] text-muted leading-[1.5]">
            {activeTab === "kerjakan"
              ? "Jika guru menjadwalkan remedial untuk Anda, kartu ujian akan langsung tampil di tab ini."
              : activeTab === "menunggu"
                ? "Ujian dengan soal esai atau nilai yang belum dirilis guru akan tampil di sini."
                : "Hasil ujian remedial yang sudah dinilai akan tersimpan di tab ini."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {currentList.map((item) => {
            const formattedDeadline = formatEndDateWib(item.session.endAtIso);
            const actionHref =
              activeTab === "kerjakan"
                ? `/siswa/ujian/${item.session.id}`
                : `/siswa/hasil/${item.session.id}`;

            let badgeLabel = "Siap dikerjakan";
            let badgeTone: "ink" | "warn" | "pass" | "fail" | "neutral" = "ink";

            if (item.enrollmentStatus === "IN_PROGRESS") {
              badgeLabel = "Lanjutkan ujian";
              badgeTone = "warn";
            } else if (item.enrollmentStatus === "SUBMITTED") {
              badgeLabel = "Menunggu nilai esai";
              badgeTone = "warn";
            } else if (
              item.enrollmentStatus === "GRADED" &&
              !item.session.showScoreToStudent
            ) {
              badgeLabel = "Nilai belum dirilis";
              badgeTone = "neutral";
            } else if (item.enrollmentStatus === "GRADED") {
              badgeLabel = item.isPassed ? "Tuntas" : "Belum tuntas";
              badgeTone = item.isPassed ? "pass" : "fail";
            }

            const ctaLabel =
              activeTab === "kerjakan"
                ? item.enrollmentStatus === "IN_PROGRESS"
                  ? "Lanjutkan ujian"
                  : item.attemptsUsed > 0
                    ? "Ulangi ujian"
                    : "Mulai ujian"
                : "Lihat hasil";

            return (
              <article
                key={item.enrollmentId}
                className="bg-card border border-border rounded-xl p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink">
                      {item.session.subjectName}
                    </p>
                    <h2 className="text-[17px] font-bold text-body leading-[1.3] mt-0.5">
                      {item.session.title}
                    </h2>
                  </div>
                  <StatusDot label={badgeLabel} tone={badgeTone} />
                </div>

                <div className="flex flex-col gap-1.5 text-[13px] text-muted">
                  <p>Guru: {item.session.teacherName}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 shrink-0 text-ink" strokeWidth={1.75} />
                      <span>
                        {item.session.durationMinutes
                          ? `${item.session.durationMinutes} menit`
                          : "Mandiri tanpa timer"}
                      </span>
                    </span>
                    <span className="font-mono">
                      {item.session.questionCount} soal
                    </span>
                    <span className="font-mono">
                      Percobaan {item.attemptsUsed}/
                      {item.session.maxAttempts === 99
                        ? "∞"
                        : item.session.maxAttempts}
                    </span>
                  </div>

                  {item.session.requiresToken && activeTab === "kerjakan" && (
                    <p className="inline-flex items-center gap-1.5 text-ink font-medium">
                      <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                      <span>Memerlukan token dari guru saat mulai</span>
                    </p>
                  )}

                  {formattedDeadline && (
                    <p>Batas waktu: {formattedDeadline} WIB</p>
                  )}
                </div>

                <Link
                  href={actionHref}
                  className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-[14px] font-semibold transition-colors ${
                    activeTab === "kerjakan"
                      ? "bg-ink text-paper hover:bg-body"
                      : "bg-card text-ink border border-border hover:bg-surface"
                  }`}
                >
                  <span>{ctaLabel}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
