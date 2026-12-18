import { detectImageKind, MAX_IMAGE_BYTES } from "./vision.ts";

/**
 * Android Web Share Target: "Share → Second Look" POSTs multipart form data
 * (title, text, url, image) to /share. We turn it into one check request and
 * hand it to the page through sessionStorage (never through the URL, so the
 * message doesn't land in history or server logs). Nothing is stored server-side.
 */

export const SHARED_STORAGE_KEY = "second-look-shared";

export type SharedPayload =
  | { kind: "text"; text: string }
  | { kind: "image"; dataUrl: string }
  | {
      kind: "error";
      error: "errorHeic" | "errorImageType" | "errorImageTooBig" | "errorEmpty" | "errorRateLimited";
    };

function isHeic(file: { type?: string; name?: string }): boolean {
  return /^image\/hei[cf]/i.test(file.type ?? "") || /\.hei[cf]$/i.test(file.name ?? "");
}

type FormLike = { get(name: string): FormDataEntryValue | null };

/** Combine what the sharing app sent into one check request. */
export async function parseSharedForm(form: FormLike): Promise<SharedPayload> {
  const file = form.get("image");
  if (file && typeof file !== "string" && file.size > 0) {
    if (isHeic(file)) return { kind: "error", error: "errorHeic" };
    if (file.size > MAX_IMAGE_BYTES) return { kind: "error", error: "errorImageTooBig" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectImageKind(bytes);
    if (!kind) return { kind: "error", error: "errorImageType" };
    return { kind: "image", dataUrl: `data:image/${kind};base64,${Buffer.from(bytes).toString("base64")}` };
  }

  // Gmail shares the subject as "title" and the body as "text"; Messages
  // shares "text"; browsers may add "url". Keep each distinct part once.
  const parts: string[] = [];
  for (const name of ["title", "text", "url"]) {
    const v = form.get(name);
    if (typeof v !== "string") continue;
    const t = v.trim();
    if (!t) continue;
    if (parts.some((p) => p.includes(t))) continue;
    parts.push(t);
  }
  const text = parts.join("\n");
  if (!text) return { kind: "error", error: "errorEmpty" };
  return { kind: "text", text };
}

/** Make a value safe to embed inside an inline <script> as a JS literal. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Tiny page that puts the shared payload in sessionStorage and opens the app. */
export function buildHandoffHtml(payload: SharedPayload): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Second Look</title></head><body><script>try{sessionStorage.setItem(${jsonForScript(SHARED_STORAGE_KEY)},${jsonForScript(JSON.stringify(payload))})}catch(e){}location.replace("/?shared=1");</script><noscript>Open Second Look and paste the message.</noscript></body></html>`;
}
