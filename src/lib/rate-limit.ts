const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const PRUNE_THRESHOLD = 500;

interface RateLimitEntry {
  timestamps: number[];
}

const attemptsStore = new Map<string, RateLimitEntry>();

function pruneExpired(now: number, windowMs: number): void {
  if (attemptsStore.size < PRUNE_THRESHOLD) return;
  for (const [key, entry] of attemptsStore.entries()) {
    const active = entry.timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      attemptsStore.delete(key);
    } else {
      entry.timestamps = active;
    }
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Memeriksa batas percobaan gagal dalam jendela waktu berjalan (sliding window).
 */
export function checkRateLimit(
  key: string,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  windowMs = DEFAULT_WINDOW_MS,
  now = Date.now()
): RateLimitCheckResult {
  const entry = attemptsStore.get(key);
  if (!entry) {
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }

  const active = entry.timestamps.filter((ts) => now - ts < windowMs);
  if (active.length === 0) {
    attemptsStore.delete(key);
    return { allowed: true, remaining: maxAttempts, retryAfterSeconds: 0 };
  }

  entry.timestamps = active;
  if (active.length >= maxAttempts) {
    const oldest = active[0];
    const retryAfterMs = Math.max(1000, windowMs - (now - oldest));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - active.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Mencatat satu kali percobaan gagal untuk kunci tertentu.
 */
export function recordFailedAttempt(
  key: string,
  windowMs = DEFAULT_WINDOW_MS,
  now = Date.now()
): void {
  pruneExpired(now, windowMs);
  const existing = attemptsStore.get(key);
  const active = existing ? existing.timestamps.filter((ts) => now - ts < windowMs) : [];
  active.push(now);
  attemptsStore.set(key, { timestamps: active });
}

/**
 * Menghapus catatan batas percobaan setelah login berhasil.
 */
export function clearRateLimit(key: string): void {
  attemptsStore.delete(key);
}

/**
 * Mengosongkan seluruh penyimpanan rate limiter (khusus pengujian unit).
 */
export function resetAllRateLimits(): void {
  attemptsStore.clear();
}
