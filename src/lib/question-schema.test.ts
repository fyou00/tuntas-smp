import { describe, expect, it } from "vitest";
import {
  questionInputSchema,
  sanitizePromptHtml,
  stripPromptHtml,
} from "@/lib/question-schema";
import { generateAccessToken } from "@/lib/session-token";

describe("question-schema & session-token", () => {
  it("mempertahankan tag format matematika/IPA aman dan menghapus script/atribut berbahaya", () => {
    const dirty =
      '<p onclick="alert(1)">Tentukan hasil dari <b>2x<sup>2</sup></b> + H<sub>2</sub>O<i>(l)</i></p><script>alert(2)</script><img src="x" onerror="alert(3)">';
    const clean = sanitizePromptHtml(dirty);

    expect(clean).toBe(
      "<p>Tentukan hasil dari <b>2x<sup>2</sup></b> + H<sub>2</sub>O<i>(l)</i></p>"
    );
    expect(clean).not.toContain("script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("<img");
    expect(stripPromptHtml(clean)).toContain("Tentukan hasil dari 2x 2 + H 2 O (l)");
  });

  it("tetap aman untuk perbandingan matematika seperti x < 5", () => {
    const mathPrompt = "Jika 2x < 10 dan x > 1, berapakah nilai x?";
    expect(sanitizePromptHtml(mathPrompt)).toBe(mathPrompt);
  });

  it("memvalidasi soal PG lengkap dan menolak PG tanpa kunci jawaban atau opsi kosong", () => {
    const validMcq = questionInputSchema.safeParse({
      type: "MCQ",
      promptHtml: "Hasil dari 3x + 2 = 14 adalah...",
      maxPoints: 20,
      correctOptionKey: "B",
      options: [
        { key: "A", text: "3" },
        { key: "B", text: "4" },
        { key: "C", text: "5" },
        { key: "D", text: "6" },
      ],
    });
    expect(validMcq.success).toBe(true);

    const missingKey = questionInputSchema.safeParse({
      type: "MCQ",
      promptHtml: "Pertanyaan tanpa kunci",
      maxPoints: 10,
      options: [
        { key: "A", text: "1" },
        { key: "B", text: "2" },
        { key: "C", text: "3" },
        { key: "D", text: "4" },
      ],
    });
    expect(missingKey.success).toBe(false);

    const emptyOption = questionInputSchema.safeParse({
      type: "MCQ",
      promptHtml: "Opsi C kosong",
      maxPoints: 10,
      correctOptionKey: "A",
      options: [
        { key: "A", text: "1" },
        { key: "B", text: "2" },
        { key: "C", text: "" },
        { key: "D", text: "4" },
      ],
    });
    expect(emptyOption.success).toBe(false);
  });

  it("memvalidasi soal Esai dengan rubrik opsional", () => {
    const validEssay = questionInputSchema.safeParse({
      type: "ESSAY",
      promptHtml: "Jelaskan langkah penyelesaian persamaan linear <b>2x - 4 = 10</b>.",
      maxPoints: 30,
      rubricNote: "Poin penuh jika menuliskan langkah pindah ruas dengan benar.",
    });
    expect(validEssay.success).toBe(true);
  });

  it("menghasilkan token sesi acak 6 karakter huruf besar & angka yang terbaca jelas", () => {
    for (let i = 0; i < 20; i += 1) {
      const token = generateAccessToken(6);
      expect(token).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    }
  });
});
