import type { Metadata, Viewport } from "next";
import { THEME_COLOR } from "../src/lib/manifest.ts";
import localFont from "next/font/local";
import "./globals.css";

// The three Google Fonts families are self-hosted in app/fonts/ (downloaded
// from Google Fonts) so builds work offline and don't depend on a font fetch.

// Body and UI: Atkinson Hyperlegible Next, made by the Braille Institute for
// low-vision readers (SIL Open Font License). Variable font, weights 200–800,
// downloaded from Google Fonts' CSS API (latin subset) — the 700/800 heavy
// weights carry the headlines and verdicts.
const bodyFont = localFont({
  src: [{ path: "./fonts/atkinson-next-var.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-body",
  display: "swap",
  fallback: ["Atkinson Hyperlegible", "PingFang SC", "Noto Sans SC", "sans-serif"],
});

// Data: dates, domains, timings.
const monoFont = localFont({
  src: [
    { path: "./fonts/mono-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/mono-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
  fallback: ["Atkinson Hyperlegible Mono", "ui-monospace", "Menlo", "monospace"],
});


export const metadata: Metadata = {
  title: "Hoo — ask before you pay",
  description: "Scam or not? Hoo tells you in seconds. Ask Hoo about a suspicious call, text or email before you pay.",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Hoo", statusBarStyle: "default" },
};

// Pinch-zoom stays allowed (no maximumScale): older eyes need it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: THEME_COLOR,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${monoFont.variable}`}>
        {children}
      </body>
    </html>
  );
}
