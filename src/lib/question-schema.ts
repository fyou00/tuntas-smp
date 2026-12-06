import { z } from "zod";

export const OPTION_KEYS = ["A", "B", "C", "D"] as const;
export type OptionKey = (typeof OPTION_KEYS)[number];

export interface McqOption {
  key: OptionKey;
  text: string;
  imageUrl?: string | null;
}

const ALLOWED_TAGS = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "sup",
  "sub",
  "br",
  "p",
]);

/**
 * Membersihkan HTML soal dari tag/atribut berbahaya sambil mempertahankan format dasar
 * untuk rumus IPA/Matematika (b, strong, i, em, u, sup, sub, br, p).
 */
export function sanitizePromptHtml(html: string): string {
  if (!html) return "";

  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  return withoutScripts
    .replace(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*)?>/g, (_full, slash: string, rawTag: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }
      if (tag === "br") {
        return "<br />";
      }
      return `<${slash ? "/" : ""}${tag}>`;
    })
    .trim();
}

/**
 * Mengubah prompt HTML menjadi teks polos untuk ringkasan daftar soal.
 */
export function stripPromptHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export const mcqOptionSchema = z.object({
  key: z.enum(OPTION_KEYS),
  text: z.string().trim().max(500, "Teks opsi maksimal 500 karakter."),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
});

export const questionInputSchema = z
  .object({
    type: z.enum(["MCQ", "ESSAY"]),
    promptHtml: z.string().trim().min(1, "Pertanyaan soal wajib diisi.").max(8000),
    imageUrl: z.string().trim().max(1000).nullable().optional(),
    options: z.array(mcqOptionSchema).optional(),
    correctOptionKey: z.enum(OPTION_KEYS).nullable().optional(),
    maxPoints: z.coerce
      .number()
      .int("Bobot poin harus bilangan bulat.")
      .min(1, "Bobot poin minimal 1.")
      .max(100, "Bobot poin maksimal 100."),
    explanationText: z.string().trim().max(2000).nullable().optional(),
    rubricNote: z.string().trim().max(2000).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const plain = stripPromptHtml(sanitizePromptHtml(data.promptHtml));
    if (!plain && !data.imageUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["promptHtml"],
        message: "Tulis teks pertanyaan atau lampirkan gambar soal.",
      });
    }

    if (data.type === "MCQ") {
      if (!data.options || data.options.length !== 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Soal pilihan ganda harus memiliki 4 opsi jawaban (A–D).",
        });
        return;
      }

      const keys = data.options.map((opt) => opt.key);
      for (const expectedKey of OPTION_KEYS) {
        if (!keys.includes(expectedKey)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options"],
            message: `Opsi ${expectedKey} belum tersedia.`,
          });
        }
      }

      for (const opt of data.options) {
        if (!opt.text && !opt.imageUrl) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options"],
            message: `Isi teks atau gambar untuk opsi ${opt.key}.`,
          });
        }
      }

      if (!data.correctOptionKey) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["correctOptionKey"],
          message: "Pilih kunci jawaban benar untuk soal pilihan ganda.",
        });
      }
    }
  });

export type QuestionInput = z.infer<typeof questionInputSchema>;
