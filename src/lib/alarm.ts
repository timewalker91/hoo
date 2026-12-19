import type { VerdictLevel } from "./verdict.ts";

/**
 * Which arrival effect a verdict gets (9d):
 * - "alarm": reported / high risk — red full-screen "!" alarm that shrinks
 *   into a badge beside the verdict word;
 * - "warn": be careful — the same "!" alarm in amber, with a softer pulse;
 * - null: no scam signs found — no alarm (the plain stamp stays).
 * All motion is CSS, inside prefers-reduced-motion: no-preference only, so a
 * reduced-motion setting gets a static badge and verdict word.
 */
export type AlarmKind = "alarm" | "warn";

export function alarmKindFor(level: VerdictLevel): AlarmKind | null {
  if (level === "reported" || level === "high_risk") return "alarm";
  if (level === "careful") return "warn";
  return null;
}

/**
 * Safety numbers, checked against globals.css in tests:
 * - ALARM_PULSE_COUNT: 3 pulses, then the splash settles (shrinks to badge).
 * - ALARM_PULSE_PERIOD_MS: 1400 ms between peaks = 0.71 pulses per second,
 *   well under 1 per second (WCAG 2.3.1 allows at most 3 flashes per second;
 *   saturated red is the riskiest, so we stay far below).
 * - The pulse is a soft opacity/scale rise and fall (never to zero, never a
 *   hard on/off), and prefers-reduced-motion removes all animation.
 */
export const ALARM_PULSE_COUNT = 3;
export const ALARM_PULSE_PERIOD_MS = 1400;
export const ALARM_PULSE_HZ = 1000 / ALARM_PULSE_PERIOD_MS;
