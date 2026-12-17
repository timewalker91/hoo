import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// The three Google Fonts families are self-hosted in app/fonts/ (downloaded
// from Google Fonts) so builds work offline and don't depend on a font fetch.

// Body and UI: Atkinson Hyperlegible Next, made by the Braille Institute for
// low-vision readers. Variable font covering 400–700.
const bodyFont = localFont({
  src: [{ path: "./fonts/body-400.woff2", weight: "400 700", style: "normal" }],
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

// Stamp only: Big Shoulders Stencil, condensed stencil caps.
const stampFont = localFont({
  src: [{ path: "./fonts/stamp-800.woff2", weight: "800", style: "normal" }],
  variable: "--font-stamp",
  display: "swap",
  fallback: ["Big Shoulders Stencil", "Arial Narrow", "Impact", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Second Look",
  description:
    "Got a message that feels off? Paste it and get a clear second opinion before money moves.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${monoFont.variable} ${stampFont.variable}`}>
        {children}
      </body>
    </html>
  );
}
