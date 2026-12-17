import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Second Look",
  description:
    "Paste a suspicious message and get a clear second opinion before money moves.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
