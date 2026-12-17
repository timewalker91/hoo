/** One decimal for times under 10 s; whole seconds at 10 s and above. */
export function formatSeconds(totalMs: number): string {
  if (!Number.isFinite(totalMs) || totalMs < 0) return "0.0";
  if (totalMs < 100) return "<0.1";
  const s = totalMs / 1000;
  return s < 10 ? s.toFixed(1) : String(Math.round(s));
}
