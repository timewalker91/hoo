import { looksLikeEmail } from "./email.ts";

/**
 * The kind of message in the one compose box (11a): Text or chat, Email, or
 * Phone call I had. Email is picked automatically when the paste looks like
 * an email; a manual choice from the "Checking as:" line sticks until the
 * box is cleared.
 */
export type ComposeKind = "text" | "email" | "call";
export type KindState = { kind: ComposeKind; pinned: boolean };

export const INITIAL_KIND: KindState = { kind: "text", pinned: false };

/** Typing or pasting text: auto-detect email unless the person chose a kind. */
export function kindOnTextChange(state: KindState, text: string): KindState {
  if (text.trim() === "") return INITIAL_KIND;
  if (state.pinned) return state;
  return { kind: looksLikeEmail(text) ? "email" : "text", pinned: false };
}

/** Picking a kind by hand on the "Checking as:" line pins it. */
export function kindOnManualPick(kind: ComposeKind): KindState {
  return { kind, pinned: true };
}

/** Filling the box from "Try an example": back to automatic. */
export function kindOnExample(): KindState {
  return INITIAL_KIND;
}
