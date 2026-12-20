/**
 * Vibrate on a red alarm where the browser supports it (Android Chrome;
 * iPhone Safari has no vibration API, so this is a silent no-op there).
 * Short pattern, once per alarm — never a continuous buzz.
 */
export const ALARM_VIBRATION = [220, 120, 220];

export function alarmVibrate(nav: { vibrate?: (pattern: number[]) => boolean } | undefined =
  typeof navigator !== "undefined" ? (navigator as { vibrate?: (pattern: number[]) => boolean }) : undefined): boolean {
  if (!nav || typeof nav.vibrate !== "function") return false;
  try {
    return nav.vibrate(ALARM_VIBRATION);
  } catch {
    return false;
  }
}
