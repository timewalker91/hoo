/**
 * Vibrate on a red alarm where the browser supports it (Android Chrome;
 * iPhone Safari has no vibration API, so this is a silent no-op there).
 * Short pattern, once per alarm — never a continuous buzz.
 */
export const ALARM_VIBRATION = [220, 120, 220];

type VibrateNav = {
  vibrate?: (pattern: number[]) => boolean;
  userActivation?: { hasBeenActive?: boolean };
};

export function alarmVibrate(nav: VibrateNav | undefined =
  typeof navigator !== "undefined" ? (navigator as VibrateNav) : undefined): boolean {
  if (!nav || typeof nav.vibrate !== "function") return false;
  // Chrome blocks (and logs an error for) vibrate before the person has
  // tapped the page; skip it instead of calling into a blocked API.
  if (nav.userActivation && nav.userActivation.hasBeenActive === false) return false;
  try {
    return nav.vibrate(ALARM_VIBRATION);
  } catch {
    return false;
  }
}
