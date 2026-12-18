import type { MetadataRoute } from "next";

/**
 * Web app manifest: installable from the browser ("Add to Home Screen").
 * No service worker and no offline caching: results are never cached.
 * Android share target: "Share → Second Look" from Messages or Gmail POSTs
 * the text (or a screenshot) to /share, which hands it to the page.
 * iPhone/iPad don't support share targets.
 */
export const THEME_COLOR = "#0F1B2D";
export const BACKGROUND_COLOR = "#EEF3F6";
export const SHARE_ACTION = "/share";

export function buildManifest(): MetadataRoute.Manifest {
  return {
    name: "Second Look — check a message before money moves",
    short_name: "Second Look",
    description:
      "Paste or share a suspicious text, email, screenshot or call recap and get a clear second opinion.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: BACKGROUND_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    share_target: {
      action: SHARE_ACTION,
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "image", accept: ["image/png", "image/jpeg", ".png", ".jpg", ".jpeg"] }],
      },
    },
  };
}
