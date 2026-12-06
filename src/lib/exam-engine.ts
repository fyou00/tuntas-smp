import { calculateRawExamScore } from "@/lib/grading";
import type { McqOption } from "@/lib/question-schema";

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seedNum: number): () => number {
  let state = seedNum >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mengacak array secara deterministik berdasarkan string seed (Fisher-Yates + Mulberry32)
 * tanpa mengubah array sumber.
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const copy = [...items];
  const rand = createMulberry32(hashSeed(seed));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export interface RawQuestionRecord {
  id: string;
  orderIndex: number;
  type: "MCQ" | "ESSAY";
  promptHtml: string;
  imageUrl: string | null;
  optionsJson: unknown;
  correctOptionKey: string | null;
  maxPoints: number;
}

export interface StudentSafeQuestion {
  id: string;
  orderIndex: number;
  type: "MCQ" | "ESSAY";
  promptHtml: string;
  imageUrl: string | null;
  options: McqOption[];
  maxPoints: number;
}

function extractOptions(raw: unknown): McqOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is McqOption =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as McqOption).key === "string" &&
        typeof (item as McqOption).text === "string"
    )
    .map((item) => ({
      key: item.key,
      text: item.text,
      imageUrl: item.imageUrl ?? null,
    }));
}

/**
 * Mengurutkan/mengacak soal dan opsi PG secara konsisten untuk suatu attempt siswa,
 * sekaligus menghapus kunci jawaban dan catatan guru dari payload siswa.
 */
export function orderQuestionsForAttempt(
  questions: readonly RawQuestionRecord[],
  attemptId: string,
  shuffleQuestions: boolean,
  shuffleOptions: boolean
): StudentSafeQuestion[] {
  const sorted = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  const ordered = shuffleQuestions ? seededShuffle(sorted, attemptId) : sorted;

  return ordered.map((question) => {
    const baseOptions = extractOptions(question.optionsJson);
    const finalOptions =
      question.type === "MCQ" && shuffleOptions
        ? seededShuffle(baseOptions, `${attemptId}:${question.id}`)
        : baseOptions;

    return {
      id: question.id,
      orderIndex: question.orderIndex,
      type: question.type,
      promptHtml: question.promptHtml,
      imageUrl: question.imageUrl,
      options: finalOptions,
      maxPoints: question.maxPoints,
    };
  });
}

export interface McqEvaluationQuestion {
  id: string;
  type: "MCQ" | "ESSAY";
  correctOptionKey: string | null;
  maxPoints: number;
}

export interface McqEvaluationResult {
  mcqPointsEarned: number;
  mcqMaxPoints: number;
  essayMaxPoints: number;
  totalMaxPoints: number;
  hasEssay: boolean;
  perQuestionAwarded: Map<string, number>;
  rawScoreIfNoEssay: number | null;
}

/**
 * Menilai seluruh jawaban PG pada suatu attempt dan menghitung skor mentah otomatis
 * apabila sesi tidak memiliki soal esai.
 */
export function evaluateMcqAttempt(
  questions: readonly McqEvaluationQuestion[],
  selectedOptionByQuestionId: ReadonlyMap<string, string | null>
): McqEvaluationResult {
  let mcqPointsEarned = 0;
  let mcqMaxPoints = 0;
  let essayMaxPoints = 0;
  let hasEssay = false;
  const perQuestionAwarded = new Map<string, number>();

  for (const question of questions) {
    if (question.type === "ESSAY") {
      hasEssay = true;
      essayMaxPoints += question.maxPoints;
      continue;
    }

    mcqMaxPoints += question.maxPoints;
    const selected = selectedOptionByQuestionId.get(question.id)?.trim().toUpperCase() ?? null;
    const isCorrect =
      Boolean(question.correctOptionKey) &&
      selected !== null &&
      selected === question.correctOptionKey?.trim().toUpperCase();

    const awarded = isCorrect ? question.maxPoints : 0;
    mcqPointsEarned += awarded;
    perQuestionAwarded.set(question.id, awarded);
  }

  const totalMaxPoints = mcqMaxPoints + essayMaxPoints;
  const rawScoreIfNoEssay = hasEssay
    ? null
    : calculateRawExamScore(mcqPointsEarned, 0, totalMaxPoints);

  return {
    mcqPointsEarned,
    mcqMaxPoints,
    essayMaxPoints,
    totalMaxPoints,
    hasEssay,
    perQuestionAwarded,
    rawScoreIfNoEssay,
  };
}

/**
 * Memformat waktu ke zona Asia/Jakarta (WIB), mis. "13:48 WIB".
 */
export function formatWibTime(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";

  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${formatted.replace(".", ":")} WIB`;
}
