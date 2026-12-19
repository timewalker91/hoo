import type { NextConfig } from "next";

/**
 * Basic security headers. Kept deliberately small so nothing breaks:
 * - no full Content-Security-Policy (Next's inline scripts and the /share
 *   handoff script would need nonces); only frame-ancestors, so no other
 *   site can frame the page;
 * - Permissions-Policy allows the microphone for this site itself, which
 *   "Speak instead" and "Listen to a call" need; camera and location are off
 *   (the screenshot picker uses the OS file chooser, not the camera API).
 * The Android share target is a plain same-origin POST, unaffected.
 */
export const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // No dev-tools badge over the page (it would show up in screenshots).
  devIndicators: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
