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

/**
 * The daily cap is shared by every route that spends model calls
 * (/api/check and /api/listen), so one object is handed to each limiter.
 */
export type DailyCounter = { day: string; count: number };

export function createDailyCounter(): DailyCounter {
  return { day: "", count: 0 };
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** True when the shared daily cap is used up; otherwise counts one more. */
function takeDaily(
  daily: DailyCounter | null,
  dailyCap: number,
  t: number,
): { ok: true } | { ok: false; reason: "daily"; retryAfterSec: number } {
  if (!daily) return { ok: true };
  const today = utcDay(t);
  if (today !== daily.day) {
    daily.day = today;
    daily.count = 0;
  }
  if (dailyCap > 0 && daily.count >= dailyCap) {
    const tomorrow = Date.parse(`${today}T00:00:00Z`) + 86_400_000;
    return { ok: false, reason: "daily", retryAfterSec: Math.max(1, Math.ceil((tomorrow - t) / 1000)) };
  }
  daily.count++;
  return { ok: true };
}

/** Sliding-window check for one IP against one window; records the hit if allowed. */
function takeWindow(
  hits: Map<string, number[]>,
  ip: string,
  limit: number,
  windowMs: number,
  t: number,
  maxIps: number,
): { ok: true } | { ok: false; reason: "per_ip"; retryAfterSec: number } {
  if (limit <= 0) return { ok: true };
  const recent = (hits.get(ip) ?? []).filter((x) => t - x < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    const retry = Math.ceil((recent[0] + windowMs - t) / 1000);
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
  return { ok: true };
}

export function createRateLimiter(
  config: RateLimitConfig,
  now: () => number = Date.now,
  options: { useDailyCap?: boolean; daily?: DailyCounter } = {},
): RateLimiter {
  const useDaily = options.useDailyCap ?? true;
  const maxIps = config.maxTrackedIps ?? 10_000;
  const hits = new Map<string, number[]>();
  const daily = useDaily ? (options.daily ?? createDailyCounter()) : null;

  return {
    take(ip) {
      const t = now();
      // Check the daily cap first (without counting), then the IP window;
      // a refused request never uses up the other budget.
      if (daily) {
        const peek = daily.day === utcDay(t) ? daily.count : 0;
        if (config.dailyCap > 0 && peek >= config.dailyCap) {
          const today = utcDay(t);
          const tomorrow = Date.parse(`${today}T00:00:00Z`) + 86_400_000;
          return { ok: false, reason: "daily", retryAfterSec: Math.max(1, Math.ceil((tomorrow - t) / 1000)) };
        }
      }
      const w = takeWindow(hits, ip, config.perIp, config.windowMs, t, maxIps);
      if (!w.ok) return w;
      if (daily) takeDaily(daily, config.dailyCap, t);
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

// One daily counter for every route that spends model calls.
const sharedDaily: DailyCounter = createDailyCounter();

let checkLimiter: RateLimiter | null = null;
let shareLimiter: RateLimiter | null = null;
let listenLimiter: RateLimiter | null = null;

/** Limiter for /api/check (per IP + the shared daily cap). Created from env on first use. */
export function getCheckLimiter(): RateLimiter {
  checkLimiter ??= createRateLimiter(rateLimitConfigFromEnv(), Date.now, { daily: sharedDaily });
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

/** Live AI during a call: LISTEN_PER_10S (1), LISTEN_PER_HOUR (60), same daily cap. */
export type ListenLimitConfig = {
  per10s: number;
  perHour: number;
  dailyCap: number;
  maxTrackedIps?: number;
};

export function listenLimitConfigFromEnv(
  env: Record<string, string | undefined> = process.env,
): ListenLimitConfig {
  return {
    per10s: intFromEnv(env.LISTEN_PER_10S, 1),
    perHour: intFromEnv(env.LISTEN_PER_HOUR, 60),
    dailyCap: intFromEnv(env.RATE_LIMIT_DAILY, 500),
  };
}

/**
 * /api/listen limiter: at most 1 request per 10 s and 60 per hour per IP, and
 * it counts toward the SAME daily cap as /api/check (one shared counter).
 * In-memory and best-effort, like the other limiters.
 */
export function createListenLimiter(
  config: ListenLimitConfig,
  now: () => number = Date.now,
  options: { daily?: DailyCounter; useDailyCap?: boolean } = {},
): RateLimiter {
  const useDaily = options.useDailyCap ?? true;
  const maxIps = config.maxTrackedIps ?? 10_000;
  const shortHits = new Map<string, number[]>();
  const hourHits = new Map<string, number[]>();
  const daily = useDaily ? (options.daily ?? createDailyCounter()) : null;

  return {
    take(ip) {
      const t = now();
      if (daily) {
        const peek = daily.day === utcDay(t) ? daily.count : 0;
        if (config.dailyCap > 0 && peek >= config.dailyCap) {
          const today = utcDay(t);
          const tomorrow = Date.parse(`${today}T00:00:00Z`) + 86_400_000;
          return { ok: false, reason: "daily", retryAfterSec: Math.max(1, Math.ceil((tomorrow - t) / 1000)) };
        }
      }
      const short = takeWindow(shortHits, ip, config.per10s, 10_000, t, maxIps);
      if (!short.ok) return short;
      const hour = takeWindow(hourHits, ip, config.perHour, 3_600_000, t, maxIps);
      if (!hour.ok) {
        // The 10 s window already recorded this attempt; that's fine — it was refused.
        return hour;
      }
      if (daily) takeDaily(daily, config.dailyCap, t);
      return { ok: true };
    },
  };
}

/** Limiter for /api/listen. Created from env on first use. */
export function getListenLimiter(): RateLimiter {
  listenLimiter ??= createListenLimiter(listenLimitConfigFromEnv(), Date.now, { daily: sharedDaily });
  return listenLimiter;
}

/** /api/agent: AGENT_PER_IP (30) turns per AGENT_WINDOW_MINUTES (10), same daily cap. */
export function agentLimitConfigFromEnv(env: Record<string, string | undefined> = process.env): RateLimitConfig {
  return {
    perIp: intFromEnv(env.AGENT_PER_IP, 30),
    windowMs: Math.max(1, intFromEnv(env.AGENT_WINDOW_MINUTES, 10)) * 60_000,
    dailyCap: intFromEnv(env.RATE_LIMIT_DAILY, 500),
  };
}

let agentLimiter: RateLimiter | null = null;

/** Limiter for /api/agent (per IP + the shared daily cap). */
export function getAgentLimiter(): RateLimiter {
  agentLimiter ??= createRateLimiter(agentLimitConfigFromEnv(), Date.now, { daily: sharedDaily });
  return agentLimiter;
}

/** LIVE_MODEL=off: skip every model call (code checks only). */
export function liveModelOff(env: Record<string, string | undefined> = process.env): boolean {
  return (env.LIVE_MODEL ?? "").trim().toLowerCase() === "off";
}
