/**
 * Usage limit for the public demo: per-IP sliding window + a global daily cap.
 *
 * IN-MEMORY AND BEST-EFFORT: counts live in this server instance's memory.
 * On Vercel several instances can run at once and an instance can restart,
 * so the real ceiling is "about" these numbers, not exact. That's fine for a
 * demo whose goal is to stop runaway spending; it is not a security control.
 * Only counts and IP strings are kept — never any message text.
 */

export type RateLimitConfig = {
  /** Checks allowed per IP per window; 0 or less disables the per-IP limit. */
  perIp: number;
  windowMs: number;
  /** Checks allowed per UTC day for everyone together; 0 or less disables it. */
  dailyCap: number;
  /** Upper bound on how many IPs are tracked at once (memory guard). */
  maxTrackedIps?: number;
};

export type RateLimitDecision =
  | { ok: true }
  | { ok: false; reason: "per_ip" | "daily"; retryAfterSec: number };

export type RateLimiter = {
  /** Records one check if allowed. */
  take(ip: string): RateLimitDecision;
};

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function createRateLimiter(
  config: RateLimitConfig,
  now: () => number = Date.now,
  options: { useDailyCap?: boolean } = {},
): RateLimiter {
  const useDaily = options.useDailyCap ?? true;
  const maxIps = config.maxTrackedIps ?? 10_000;
  const hits = new Map<string, number[]>();
  let day = "";
  let dayCount = 0;

  return {
    take(ip) {
      const t = now();
      const today = utcDay(t);
      if (today !== day) {
        day = today;
        dayCount = 0;
      }
      if (useDaily && config.dailyCap > 0 && dayCount >= config.dailyCap) {
        const tomorrow = Date.parse(`${today}T00:00:00Z`) + 86_400_000;
        return { ok: false, reason: "daily", retryAfterSec: Math.max(1, Math.ceil((tomorrow - t) / 1000)) };
      }

      if (config.perIp > 0) {
        const recent = (hits.get(ip) ?? []).filter((x) => t - x < config.windowMs);
        if (recent.length >= config.perIp) {
          hits.set(ip, recent);
          const retry = Math.ceil((recent[0] + config.windowMs - t) / 1000);
          return { ok: false, reason: "per_ip", retryAfterSec: Math.max(1, retry) };
        }
        recent.push(t);
        hits.delete(ip); // re-insert so Map order = least recently used first
        hits.set(ip, recent);
        while (hits.size > maxIps) {
          const oldest = hits.keys().next().value;
          if (oldest === undefined) break;
          hits.delete(oldest);
        }
      }

      if (useDaily) dayCount++;
      return { ok: true };
    },
  };
}

function intFromEnv(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : fallback;
}

/** RATE_LIMIT_PER_IP (10), RATE_LIMIT_WINDOW_MINUTES (10), RATE_LIMIT_DAILY (500). */
export function rateLimitConfigFromEnv(env: Record<string, string | undefined> = process.env): RateLimitConfig {
  return {
    perIp: intFromEnv(env.RATE_LIMIT_PER_IP, 10),
    windowMs: Math.max(1, intFromEnv(env.RATE_LIMIT_WINDOW_MINUTES, 10)) * 60_000,
    dailyCap: intFromEnv(env.RATE_LIMIT_DAILY, 500),
  };
}

const IP_RE = /^[0-9a-fA-F:.]{2,45}$/;

/**
 * The caller's IP. On Vercel the platform sets x-forwarded-for itself (the
 * first entry is the client), so it can be trusted there; elsewhere a client
 * could send its own header, which only lets it move into another bucket —
 * the daily cap still applies to everyone. Anything that doesn't look like
 * an IP is ignored.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (IP_RE.test(first)) return first;
  const real = headers.get("x-real-ip")?.trim() ?? "";
  if (IP_RE.test(real)) return real;
  return "unknown";
}

let checkLimiter: RateLimiter | null = null;
let shareLimiter: RateLimiter | null = null;

/** Limiter for /api/check (per IP + daily cap). Created from env on first use. */
export function getCheckLimiter(): RateLimiter {
  checkLimiter ??= createRateLimiter(rateLimitConfigFromEnv());
  return checkLimiter;
}

/**
 * Limiter for /share (per IP only). A shared message then runs through
 * /api/check, which counts it toward the daily cap, so it isn't counted twice.
 */
export function getShareLimiter(): RateLimiter {
  shareLimiter ??= createRateLimiter(rateLimitConfigFromEnv(), Date.now, { useDailyCap: false });
  return shareLimiter;
}

/** LIVE_MODEL=off: skip every model call (code checks only). */
export function liveModelOff(env: Record<string, string | undefined> = process.env): boolean {
  return (env.LIVE_MODEL ?? "").trim().toLowerCase() === "off";
}
