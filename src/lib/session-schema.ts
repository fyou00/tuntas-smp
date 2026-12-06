import { z } from "zod";

const ACCESS_TOKEN_REGEX = /^[A-Z0-9]{4,10}$/;

function parseOptionalDate(value: string | null | undefined): Date | null | "INVALID" {
  if (!value || !value.trim()) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "INVALID";
  }
  return parsed;
}

export const sessionPayloadSchema = z
  .object({
    subjectId: z.string().trim().min(1, "Pilih mata pelajaran terlebih dahulu."),
    title: z
      .string()
      .trim()
      .min(3, "Judul sesi minimal 3 karakter.")
      .max(140, "Judul sesi maksimal 140 karakter."),
    description: z.string().trim().max(1000).nullable().optional(),
    mode: z.enum(["SCHEDULED", "TAKE_HOME"]),
    kkm: z.coerce
      .number()
      .int("KKM harus bilangan bulat.")
      .min(1, "KKM minimal 1.")
      .max(100, "KKM maksimal 100."),
    gradingPolicy: z.enum(["MAX_KKM", "AVERAGE", "HIGHEST", "LATEST"]),
    maxAttempts: z.coerce
      .number()
      .int()
      .min(1, "Minimal 1 kali percobaan.")
      .max(99, "Maksimal 99 kali percobaan."),
    durationMinutes: z.coerce.number().int().min(5).max(300).nullable().optional(),
    startAt: z.string().nullable().optional(),
    endAt: z.string().nullable().optional(),
    accessToken: z.string().trim().nullable().optional(),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    trackTabSwitch: z.boolean().default(true),
    maxTabViolations: z.coerce.number().int().min(1).max(20).nullable().optional(),
    showScoreToStudent: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "SCHEDULED" && (!data.durationMinutes || data.durationMinutes < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["durationMinutes"],
        message: "Mode terjadwal di sekolah wajib mengisi durasi minimal 5 menit.",
      });
    }

    const cleanToken = data.accessToken?.trim().toUpperCase() || null;
    if (cleanToken && !ACCESS_TOKEN_REGEX.test(cleanToken)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accessToken"],
        message: "Token akses harus 4–10 karakter huruf besar atau angka tanpa spasi.",
      });
    }

    const start = parseOptionalDate(data.startAt);
    if (start === "INVALID") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startAt"],
        message: "Format waktu mulai tidak valid.",
      });
    }

    const end = parseOptionalDate(data.endAt);
    if (end === "INVALID") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endAt"],
        message: "Format batas waktu tidak valid.",
      });
    }

    if (
      start instanceof Date &&
      end instanceof Date &&
      end.getTime() <= start.getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endAt"],
        message: "Batas waktu selesai harus lebih akhir daripada waktu mulai.",
      });
    }
  });

export function normalizeSessionData(input: z.infer<typeof sessionPayloadSchema>) {
  const start = parseOptionalDate(input.startAt);
  const end = parseOptionalDate(input.endAt);
  const cleanToken = input.accessToken?.trim().toUpperCase() || null;

  return {
    subjectId: input.subjectId,
    title: input.title,
    description: input.description?.trim() || null,
    mode: input.mode,
    kkm: input.kkm,
    gradingPolicy: input.gradingPolicy,
    maxAttempts: input.maxAttempts,
    durationMinutes: input.durationMinutes ?? null,
    startAt: start instanceof Date ? start : null,
    endAt: end instanceof Date ? end : null,
    accessToken: cleanToken,
    shuffleQuestions: input.shuffleQuestions,
    shuffleOptions: input.shuffleOptions,
    trackTabSwitch: input.trackTabSwitch,
    maxTabViolations: input.trackTabSwitch ? (input.maxTabViolations ?? null) : null,
    showScoreToStudent: input.showScoreToStudent,
  };
}
