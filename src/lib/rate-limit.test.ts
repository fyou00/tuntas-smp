import { beforeEach, describe, expect, it } from "vitest";
import { generateStudentPin, isValidSixDigitPin } from "@/lib/pin";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
  resetAllRateLimits,
} from "@/lib/rate-limit";

describe("rate-limit & PIN helpers", () => {
  beforeEach(() => {
    resetAllRateLimits();
  });

  it("memperbolehkan hingga 5 percobaan gagal lalu memblokir percobaan ke-6", () => {
    const key = "student:20240812:127.0.0.1";
    const windowMs = 10 * 60 * 1000;
    const baseTime = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      const check = checkRateLimit(key, 5, windowMs, baseTime + i * 1000);
      expect(check.allowed).toBe(true);
      expect(check.remaining).toBe(5 - i);
      recordFailedAttempt(key, windowMs, baseTime + i * 1000);
    }

    const blocked = checkRateLimit(key, 5, windowMs, baseTime + 6000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("mengembalikan akses setelah clearRateLimit dipanggil", () => {
    const key = "student:20240815:127.0.0.1";
    const now = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      recordFailedAttempt(key, 600_000, now);
    }
    expect(checkRateLimit(key, 5, 600_000, now).allowed).toBe(false);

    clearRateLimit(key);
    const afterClear = checkRateLimit(key, 5, 600_000, now);
    expect(afterClear.allowed).toBe(true);
    expect(afterClear.remaining).toBe(5);
  });

  it("membuka blokir secara otomatis setelah jendela waktu berakhir", () => {
    const key = "student:20240819:127.0.0.1";
    const windowMs = 60_000;
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      recordFailedAttempt(key, windowMs, t0 + i * 100);
    }
    expect(checkRateLimit(key, 5, windowMs, t0 + 1000).allowed).toBe(false);

    const afterExpiry = checkRateLimit(key, 5, windowMs, t0 + windowMs + 1000);
    expect(afterExpiry.allowed).toBe(true);
    expect(afterExpiry.remaining).toBe(5);
  });

  it("menghasilkan PIN 6 digit yang valid dan memvalidasi format PIN", () => {
    for (let i = 0; i < 20; i += 1) {
      const pin = generateStudentPin();
      expect(pin).toHaveLength(6);
      expect(isValidSixDigitPin(pin)).toBe(true);
    }

    expect(isValidSixDigitPin("12345")).toBe(false);
    expect(isValidSixDigitPin("1234567")).toBe(false);
    expect(isValidSixDigitPin("12a456")).toBe(false);
    expect(isValidSixDigitPin("004219")).toBe(true);
  });
});
