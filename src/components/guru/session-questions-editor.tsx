"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  ImagePlus,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-dot";
import {
  OPTION_KEYS,
  type McqOption,
  type OptionKey,
  sanitizePromptHtml,
  stripPromptHtml,
} from "@/lib/question-schema";

export interface QuestionRecord {
  id: string;
  orderIndex: number;
  type: "MCQ" | "ESSAY";
  promptHtml: string;
  imageUrl: string | null;
  optionsJson: McqOption[] | null;
  correctOptionKey: string | null;
  maxPoints: number;
  explanationText: string | null;
  rubricNote: string | null;
}

interface SessionQuestionsEditorProps {
  sessionId: string;
  sessionTitle: string;
  subjectName: string;
  sessionStatus: "DRAFT" | "ACTIVE" | "CLOSED";
  durationMinutes: number | null;
  enrollmentsCount: number;
  initialQuestions: QuestionRecord[];
}

function createEmptyOptions(): McqOption[] {
  return OPTION_KEYS.map((key) => ({ key, text: "", imageUrl: null }));
}

function normalizeOptions(raw: McqOption[] | null | undefined): McqOption[] {
  if (!raw || raw.length === 0) return createEmptyOptions();
  return OPTION_KEYS.map((key) => {
    const found = raw.find((item) => item.key === key);
    return {
      key,
      text: found?.text ?? "",
      imageUrl: found?.imageUrl ?? null,
    };
  });
}

export function SessionQuestionsEditor({
  sessionId,
  sessionTitle,
  subjectName,
  sessionStatus,
  durationMinutes,
  enrollmentsCount,
  initialQuestions,
}: SessionQuestionsEditorProps) {
  const router = useRouter();
  const promptRef = useRef<HTMLTextAreaElement | null>(null);

  const [questions, setQuestions] = useState<QuestionRecord[]>(initialQuestions);
  const [status, setStatus] = useState(sessionStatus);
  const [editingId, setEditingId] = useState<string | null>(
    initialQuestions[0]?.id ?? null
  );

  // Form state soal aktif
  const firstQ = initialQuestions[0];
  const [type, setType] = useState<"MCQ" | "ESSAY">(firstQ?.type ?? "MCQ");
  const [promptHtml, setPromptHtml] = useState<string>(firstQ?.promptHtml ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(firstQ?.imageUrl ?? null);
  const [options, setOptions] = useState<McqOption[]>(
    normalizeOptions(firstQ?.optionsJson)
  );
  const [correctOptionKey, setCorrectOptionKey] = useState<OptionKey>(
    (firstQ?.correctOptionKey as OptionKey) ?? "A"
  );
  const [maxPoints, setMaxPoints] = useState<number>(firstQ?.maxPoints ?? 20);
  const [rubricNote, setRubricNote] = useState<string>(firstQ?.rubricNote ?? "");
  const [explanationText, setExplanationText] = useState<string>(
    firstQ?.explanationText ?? ""
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingTarget, setIsUploadingTarget] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewSelectedOption, setPreviewSelectedOption] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + q.maxPoints, 0),
    [questions]
  );

  const loadQuestionIntoForm = (question: QuestionRecord) => {
    setEditingId(question.id);
    setType(question.type);
    setPromptHtml(question.promptHtml);
    setImageUrl(question.imageUrl);
    setOptions(normalizeOptions(question.optionsJson));
    setCorrectOptionKey((question.correctOptionKey as OptionKey) ?? "A");
    setMaxPoints(question.maxPoints);
    setRubricNote(question.rubricNote ?? "");
    setExplanationText(question.explanationText ?? "");
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const startNewQuestion = (nextType: "MCQ" | "ESSAY") => {
    setEditingId(null);
    setType(nextType);
    setPromptHtml("");
    setImageUrl(null);
    setOptions(createEmptyOptions());
    setCorrectOptionKey("A");
    setMaxPoints(nextType === "MCQ" ? 10 : 20);
    setRubricNote("");
    setExplanationText("");
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const applyFormatTag = (tag: "b" | "i" | "sup" | "sub") => {
    const el = promptRef.current;
    if (!el) {
      setPromptHtml((prev) => `${prev}<${tag}>teks</${tag}>`);
      return;
    }

    const start = el.selectionStart ?? promptHtml.length;
    const end = el.selectionEnd ?? promptHtml.length;
    const selected = promptHtml.slice(start, end) || "teks";
    const wrapped = `<${tag}>${selected}</${tag}>`;
    const nextValue =
      promptHtml.slice(0, start) + wrapped + promptHtml.slice(end);
    setPromptHtml(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + wrapped.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const uploadImageFile = async (
    file: File,
    target: "prompt" | OptionKey
  ) => {
    setErrorMsg(null);
    setIsUploadingTarget(target);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/guru/upload-image", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        url?: string;
      } | null;

      if (!response.ok || !data?.url) {
        setErrorMsg(data?.error ?? "Gagal mengunggah gambar.");
        return;
      }

      if (target === "prompt") {
        setImageUrl(data.url);
      } else {
        setOptions((prev) =>
          prev.map((opt) =>
            opt.key === target ? { ...opt, imageUrl: data.url! } : opt
          )
        );
      }
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server saat mengunggah gambar.");
    } finally {
      setIsUploadingTarget(null);
    }
  };

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    try {
      const payload = {
        type,
        promptHtml,
        imageUrl,
        options: type === "MCQ" ? options : undefined,
        correctOptionKey: type === "MCQ" ? correctOptionKey : null,
        maxPoints,
        explanationText: explanationText.trim() || null,
        rubricNote: type === "ESSAY" ? rubricNote.trim() || null : null,
      };

      const url = editingId
        ? `/api/guru/sessions/${sessionId}/questions/${editingId}`
        : `/api/guru/sessions/${sessionId}/questions`;
      const method = editingId ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        question?: QuestionRecord;
      } | null;

      if (!response.ok || !data?.question) {
        setErrorMsg(data?.error ?? "Gagal menyimpan butir soal.");
        return;
      }

      if (editingId) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === editingId ? data.question! : q))
        );
        setSuccessMsg(`Soal nomor ${data.question.orderIndex} diperbarui.`);
      } else {
        setQuestions((prev) => [...prev, data.question!]);
        setEditingId(data.question.id);
        setSuccessMsg(`Soal nomor ${data.question.orderIndex} ditambahkan.`);
      }
      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMoveQuestion = async (
    questionId: string,
    direction: "up" | "down"
  ) => {
    setErrorMsg(null);
    try {
      const response = await fetch(
        `/api/guru/sessions/${sessionId}/questions/${questionId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ move: direction }),
        }
      );

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        questions?: QuestionRecord[];
      } | null;

      if (!response.ok || !data?.questions) {
        setErrorMsg(data?.error ?? "Gagal mengubah urutan soal.");
        return;
      }

      setQuestions(data.questions);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    }
  };

  const handleDeleteQuestion = async (question: QuestionRecord) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch(
        `/api/guru/sessions/${sessionId}/questions/${question.id}`,
        { method: "DELETE" }
      );

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        questions?: QuestionRecord[];
      } | null;

      if (!response.ok || !data?.questions) {
        setErrorMsg(data?.error ?? "Gagal menghapus soal.");
        return;
      }

      setQuestions(data.questions);
      if (editingId === question.id) {
        if (data.questions[0]) {
          loadQuestionIntoForm(data.questions[0]);
        } else {
          startNewQuestion("MCQ");
        }
      }
      setSuccessMsg(`Soal nomor ${question.orderIndex} dihapus.`);
      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    }
  };

  const handlePublishSession = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPublishing(true);

    try {
      const response = await fetch(`/api/guru/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ACTIVE" }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setErrorMsg(data?.error ?? "Gagal mempublikasikan sesi.");
        return;
      }

      setStatus("ACTIVE");
      router.push(`/guru/sesi/${sessionId}`);
      router.refresh();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server.");
    } finally {
      setIsPublishing(false);
    }
  };

  const activePreviewQuestion = questions[previewIndex] ?? null;

  return (
    <div className="flex flex-col gap-5">
      {/* Bar ringkasan & aksi atas */}
      <section className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-[14px]">
          <span>
            Total butir: <strong className="font-mono text-ink">{questions.length}</strong>{" "}
            soal
          </span>
          <span>
            Total bobot: <strong className="font-mono text-ink">{totalPoints}</strong>{" "}
            poin
          </span>
          <span>
            Peserta terdaftar:{" "}
            <strong className="font-mono text-ink">{enrollmentsCount}</strong> siswa
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="secondary"
            disabled={questions.length === 0}
            onClick={() => {
              setPreviewIndex(0);
              setPreviewSelectedOption(null);
              setPreviewOpen(true);
            }}
          >
            <Eye className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>Pratinjau HP siswa</span>
          </Button>

          {status === "DRAFT" ? (
            <Button
              variant="primary"
              disabled={isPublishing || questions.length === 0 || enrollmentsCount === 0}
              onClick={handlePublishSession}
            >
              <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{isPublishing ? "Mengaktifkan..." : "Publikasikan sesi"}</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => router.push(`/guru/sesi/${sessionId}`)}
            >
              <span>Buka ringkasan sesi</span>
            </Button>
          )}
        </div>
      </section>

      {(errorMsg || successMsg) && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-[14px] font-medium flex items-center justify-between gap-3 ${
            errorMsg
              ? "bg-fail-bg border-fail-border text-fail"
              : "bg-pass-bg border-pass-border text-pass"
          }`}
        >
          <span>{errorMsg ?? successMsg}</span>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            aria-label="Tutup pemberitahuan"
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Layout 2 Kolom Editor Soal sesuai FigCraft 03 */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-5 items-start">
        {/* Daftar Soal Kiri */}
        <aside className="bg-card border border-border rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-body">Daftar butir soal</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => startNewQuestion("MCQ")}>
              <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Soal PG</span>
            </Button>
            <Button variant="secondary" onClick={() => startNewQuestion("ESSAY")}>
              <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Soal esai</span>
            </Button>
          </div>

          {questions.length === 0 ? (
            <p className="text-[13px] text-muted py-3">
              Belum ada butir soal. Buat soal PG atau Esai di formulir sebelah kanan.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-rule border-t border-rule mt-1">
              {questions.map((question, idx) => {
                const isSelected = editingId === question.id;
                return (
                  <li
                    key={question.id}
                    className={`py-3 flex flex-col gap-2 ${
                      isSelected ? "bg-surface/75 -mx-2 px-2 rounded-lg" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadQuestionIntoForm(question)}
                      className="text-left flex flex-col gap-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-ink">
                          No. {question.orderIndex} ·{" "}
                          {question.type === "MCQ" ? "PG" : "Esai"}
                        </span>
                        <span className="font-mono text-[13px] text-muted">
                          {question.maxPoints} poin
                        </span>
                      </div>
                      <p className="text-[13px] text-body line-clamp-2">
                        {stripPromptHtml(question.promptHtml) || "(Soal bergambar)"}
                      </p>
                    </button>

                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveQuestion(question.id, "up")}
                        aria-label={`Pindah soal ${question.orderIndex} ke atas`}
                        className="p-1.5 rounded border border-border text-body hover:bg-surface disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === questions.length - 1}
                        onClick={() => void handleMoveQuestion(question.id, "down")}
                        aria-label={`Pindah soal ${question.orderIndex} ke bawah`}
                        className="p-1.5 rounded border border-border text-body hover:bg-surface disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteQuestion(question)}
                        aria-label={`Hapus soal ${question.orderIndex}`}
                        className="p-1.5 rounded border border-border text-fail hover:bg-fail-bg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Formulir Editor Soal Kanan */}
        <form
          onSubmit={handleSaveQuestion}
          className="bg-card border border-border rounded-xl p-5 flex flex-col gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
            <h2 className="text-[18px] font-bold text-body">
              {editingId
                ? `Edit soal nomor ${
                    questions.find((q) => q.id === editingId)?.orderIndex ?? ""
                  }`
                : "Buat butir soal baru"}
            </h2>
            <StatusDot
              label={type === "MCQ" ? "Pilihan ganda" : "Esai uraian"}
              tone={type === "MCQ" ? "ink" : "warn"}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="question-type" className="text-[13px] font-medium text-muted">
                Jenis soal
              </label>
              <select
                id="question-type"
                value={type}
                onChange={(e) => setType(e.target.value as "MCQ" | "ESSAY")}
                className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
              >
                <option value="MCQ">Pilihan ganda (A–D)</option>
                <option value="ESSAY">Esai / uraian</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="question-points" className="text-[13px] font-medium text-muted">
                Bobot poin maksimal
              </label>
              <input
                id="question-points"
                type="number"
                min={1}
                max={100}
                required
                value={maxPoints}
                onChange={(e) => setMaxPoints(Number(e.target.value))}
                className="h-11 px-3 rounded-lg border border-border bg-card font-mono text-[14px] text-body"
              />
            </div>
          </div>

          {/* Teks pertanyaan + Toolbar format rumus */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="question-prompt" className="text-[13px] font-medium text-muted">
                Pertanyaan soal
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { tag: "b", label: "Tebal" },
                    { tag: "i", label: "Miring" },
                    { tag: "sup", label: "Pangkat" },
                    { tag: "sub", label: "Subskrip" },
                  ] as const
                ).map((tool) => (
                  <button
                    key={tool.tag}
                    type="button"
                    onClick={() => applyFormatTag(tool.tag)}
                    className="min-h-[34px] px-2.5 rounded-lg border border-border bg-surface text-[13px] font-medium text-body hover:bg-card cursor-pointer"
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              ref={promptRef}
              id="question-prompt"
              rows={4}
              value={promptHtml}
              onChange={(e) => setPromptHtml(e.target.value)}
              placeholder="Tulis pertanyaan di sini. Gunakan tombol Pangkat/Subskrip untuk rumus seperti x² atau H₂O."
              className="p-3 rounded-lg border border-border bg-card text-[15px] text-body leading-[1.5]"
            />

            {promptHtml.trim() && (
              <div className="bg-paper border border-rule rounded-lg p-3 text-[14px] text-body">
                <span className="text-[13px] font-medium text-muted block mb-1">
                  Pratinjau teks soal:
                </span>
                <div
                  className="leading-[1.55]"
                  dangerouslySetInnerHTML={{ __html: sanitizePromptHtml(promptHtml) }}
                />
              </div>
            )}
          </div>

          {/* Upload gambar soal */}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-muted">
              Gambar pendukung soal (opsional, maks. 2 MB)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg border border-border bg-card text-[14px] font-semibold text-ink hover:bg-surface cursor-pointer">
                <ImagePlus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {isUploadingTarget === "prompt"
                    ? "Mengunggah gambar..."
                    : "Unggah gambar soal"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={isUploadingTarget !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void uploadImageFile(file, "prompt");
                  }}
                />
              </label>

              {imageUrl && (
                <Button
                  variant="secondary"
                  onClick={() => setImageUrl(null)}
                >
                  Hapus gambar soal
                </Button>
              )}
            </div>

            {imageUrl && (
              <div className="mt-1">
                <img
                  src={imageUrl}
                  alt="Lampiran gambar soal"
                  className="max-h-60 rounded-lg border border-border object-contain bg-paper"
                />
              </div>
            )}
          </div>

          {/* Opsi Pilihan Ganda */}
          {type === "MCQ" && (
            <div className="flex flex-col gap-3">
              <span className="text-[13px] font-medium text-muted">
                Opsi jawaban (pilih radio di sebelah kiri sebagai kunci benar)
              </span>

              {options.map((opt) => {
                const isCorrect = correctOptionKey === opt.key;
                return (
                  <div
                    key={opt.key}
                    className={`rounded-xl border p-3.5 flex flex-col gap-2.5 ${
                      isCorrect
                        ? "border-pass-border bg-pass-bg/35"
                        : "border-border bg-paper/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                        <input
                          type="radio"
                          name="correctOptionKey"
                          checked={isCorrect}
                          onChange={() => setCorrectOptionKey(opt.key)}
                          className="w-4 h-4 accent-ink"
                        />
                        <span className="font-mono text-[15px] font-bold text-ink">
                          {opt.key}
                        </span>
                      </label>

                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((item) =>
                              item.key === opt.key
                                ? { ...item, text: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder={`Teks jawaban opsi ${opt.key}`}
                        aria-label={`Teks opsi ${opt.key}`}
                        className="h-11 flex-1 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
                      />

                      <label className="inline-flex items-center justify-center min-h-[40px] px-3 rounded-lg border border-border bg-card text-[13px] font-semibold text-ink hover:bg-surface cursor-pointer shrink-0">
                        <ImagePlus className="w-4 h-4 mr-1.5" strokeWidth={1.75} />
                        <span>
                          {isUploadingTarget === opt.key ? "Unggah..." : "Gambar"}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          disabled={isUploadingTarget !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void uploadImageFile(file, opt.key);
                          }}
                        />
                      </label>
                    </div>

                    {opt.imageUrl && (
                      <div className="flex items-center gap-3 pl-7">
                        <img
                          src={opt.imageUrl}
                          alt={`Gambar opsi ${opt.key}`}
                          className="max-h-28 rounded-lg border border-border object-contain bg-card"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setOptions((prev) =>
                              prev.map((item) =>
                                item.key === opt.key ? { ...item, imageUrl: null } : item
                              )
                            )
                          }
                          className="text-[13px] font-medium text-fail hover:underline cursor-pointer"
                        >
                          Hapus gambar opsi
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Rubrik Esai */}
          {type === "ESSAY" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="question-rubric" className="text-[13px] font-medium text-muted">
                Panduan rubrik penilaian guru (opsional, tidak tampil ke siswa)
              </label>
              <textarea
                id="question-rubric"
                rows={3}
                value={rubricNote}
                onChange={(e) => setRubricNote(e.target.value)}
                placeholder="Contoh: Poin penuh jika siswa menuliskan langkah pindah ruas dan hasil akhir dengan benar."
                className="p-3 rounded-lg border border-border bg-card text-[14px] text-body"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="question-explanation" className="text-[13px] font-medium text-muted">
              Catatan pembahasan guru (opsional)
            </label>
            <input
              id="question-explanation"
              type="text"
              value={explanationText}
              onChange={(e) => setExplanationText(e.target.value)}
              placeholder="Catatan singkat kunci atau cara pengerjaan"
              className="h-11 px-3 rounded-lg border border-border bg-card text-[14px] text-body"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            {editingId && (
              <Button variant="secondary" onClick={() => startNewQuestion(type)}>
                Buat soal baru
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={isSaving}>
              {isSaving
                ? "Menyimpan..."
                : editingId
                  ? "Simpan perubahan soal"
                  : "Tambahkan soal"}
            </Button>
          </div>
        </form>
      </div>

      {/* Modal Pratinjau HP Siswa (390px) sesuai FigCraft Mobile 03 */}
      {previewOpen && activePreviewQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau tampilan HP siswa"
          className="fixed inset-0 z-50 bg-body/45 flex items-center justify-center p-4"
        >
          <div className="bg-paper border border-border rounded-2xl w-full max-w-[390px] max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header ujian siswa */}
            <div className="bg-card border-b border-border px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink truncate">
                  {subjectName}
                </p>
                <p className="text-[14px] font-bold text-body truncate">
                  {sessionTitle}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[14px] font-bold text-ink px-2.5 py-1 rounded-lg bg-surface border border-border">
                  {durationMinutes ? `${durationMinutes}:00` : "Mandiri"}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Tutup pratinjau"
                  className="p-1.5 text-muted hover:text-body cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Rail nomor soal (tanpa tombol/status Ragu) */}
            <div className="px-5 py-3 border-b border-rule flex flex-wrap gap-2 bg-paper">
              {questions.map((q, idx) => {
                const isCurrent = idx === previewIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setPreviewIndex(idx);
                      setPreviewSelectedOption(null);
                    }}
                    className={`w-9 h-9 rounded-lg font-mono text-[14px] font-bold border cursor-pointer ${
                      isCurrent
                        ? "bg-ink text-paper border-ink"
                        : "bg-card text-body border-border"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Isi pertanyaan */}
            <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-4">
              <div className="flex items-center justify-between text-[13px] text-muted">
                <span className="font-mono font-semibold">
                  Soal {previewIndex + 1} dari {questions.length}
                </span>
                <span className="font-mono">{activePreviewQuestion.maxPoints} poin</span>
              </div>

              <div
                className="text-[16px] text-body leading-[1.55]"
                dangerouslySetInnerHTML={{
                  __html: sanitizePromptHtml(activePreviewQuestion.promptHtml),
                }}
              />

              {activePreviewQuestion.imageUrl && (
                <img
                  src={activePreviewQuestion.imageUrl}
                  alt="Gambar soal pratinjau"
                  className="max-h-56 rounded-lg border border-border object-contain bg-card"
                />
              )}

              {activePreviewQuestion.type === "MCQ" ? (
                <div className="flex flex-col gap-2.5">
                  {normalizeOptions(activePreviewQuestion.optionsJson).map((opt) => {
                    const selected = previewSelectedOption === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPreviewSelectedOption(opt.key)}
                        className={`min-h-[48px] w-full text-left px-4 py-3 rounded-xl border flex items-start gap-3 cursor-pointer ${
                          selected
                            ? "border-ink bg-surface text-body"
                            : "border-border bg-card text-body"
                        }`}
                      >
                        <span className="font-mono text-[15px] font-bold text-ink shrink-0">
                          {opt.key}.
                        </span>
                        <div className="flex flex-col gap-2 flex-1">
                          <span className="text-[15px] leading-[1.45]">{opt.text}</span>
                          {opt.imageUrl && (
                            <img
                              src={opt.imageUrl}
                              alt={`Opsi ${opt.key}`}
                              className="max-h-28 rounded-lg border border-border object-contain"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  rows={4}
                  readOnly
                  value="Area jawaban esai siswa di HP..."
                  className="w-full p-3.5 rounded-xl border border-border bg-card text-[15px] text-muted"
                />
              )}
            </div>

            {/* Footer tanpa border kartu, tepat 2 tombol jarak 16px */}
            <div className="px-5 pb-5 pt-2 flex gap-4">
              <Button
                variant="secondary"
                fullWidth
                disabled={previewIndex === 0}
                onClick={() => {
                  setPreviewIndex((i) => Math.max(0, i - 1));
                  setPreviewSelectedOption(null);
                }}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>Sebelumnya</span>
              </Button>
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  if (previewIndex < questions.length - 1) {
                    setPreviewIndex((i) => i + 1);
                    setPreviewSelectedOption(null);
                  } else {
                    setPreviewOpen(false);
                  }
                }}
              >
                <span>
                  {previewIndex < questions.length - 1 ? "Berikutnya" : "Tutup pratinjau"}
                </span>
                {previewIndex < questions.length - 1 && (
                  <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
