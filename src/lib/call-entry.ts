import type { Lang } from "./i18n.ts";

/**
 * On-a-call policy (12h, Jack's final rule).
 *
 * Hoo NEVER speaks on its own. When detection hears a two-person call, the
 * agent stops sending anything, clears the pre-detection captions, pauses
 * the microphone and shows a card. Only when the person taps
 * "I'm on a call — let Hoo listen" does Hoo say the notice out loud, once:
 * in the page language, and then in English when the page isn't English.
 * Recognition stays paused while the notice plays, then listening resumes in
 * silent on-a-call mode (warnings on screen only).
 */
export type AnnouncementLine = { text: string; lang: Lang };

export const LIVE_CALL_ANNOUNCEMENTS: Record<Lang, string> = {
  en: "An AI assistant is listening and writing down this call.",
  zh: "AI 助手正在收听并记录这通电话。",
  es: "Un asistente de IA está escuchando y anotando esta llamada.",
};

/** The notice: the page language first, then English if the page isn't English. */
export function liveCallAnnouncement(lang: Lang): AnnouncementLine[] {
  const lines: AnnouncementLine[] = [{ text: LIVE_CALL_ANNOUNCEMENTS[lang], lang }];
  if (lang !== "en") lines.push({ text: LIVE_CALL_ANNOUNCEMENTS.en, lang: "en" });
  return lines;
}

/**
 * Mic permission denied is not "this phone is on a call": it gets its own
 * message ("Hoo needs your microphone…") with tap / type instead. Every
 * other failure keeps the on-a-call message and goes to Call Guard.
 */
export function isMicDenied(reason: string): boolean {
  return reason === "not-allowed" || reason === "service-not-allowed";
}
