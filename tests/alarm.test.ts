import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALARM_PULSE_COUNT,
  ALARM_PULSE_HZ,
  ALARM_PULSE_PERIOD_MS,
  alarmKindFor,
} from "../src/lib/alarm.ts";

describe("alarm by verdict level", () => {
  it("red alarm for reported and high risk, amber for be careful, nothing for no signs", () => {
    expect(alarmKindFor("reported")).toBe("alarm");
    expect(alarmKindFor("high_risk")).toBe("alarm");
    expect(alarmKindFor("careful")).toBe("warn");
    expect(alarmKindFor("no_signs")).toBeNull();
  });
});

describe("alarm safety limits (checked against the CSS)", () => {
  const css = readFileSync(path.resolve(process.cwd(), "app/globals.css"), "utf-8");

  it("pulses at most once per second, three times, then settles", () => {
    expect(ALARM_PULSE_COUNT).toBe(3);
    expect(ALARM_PULSE_HZ).toBeLessThanOrEqual(1);
    expect(ALARM_PULSE_PERIOD_MS).toBeGreaterThanOrEqual(1000);
    // The CSS uses the same numbers: 3 pulses of 1.4 s, then the splash ends.
    expect(css).toContain("animation: alarm-pulse 1.4s ease-in-out 0.2s 3 both;");
    expect(css).toMatch(/\.alarm-splash \{[\s\S]*?animation: alarm-splash 4\.9s/);
    expect(css).toMatch(/\.alarm-badge \{\s*animation: badge-in 0\.45s ease-out 4\.4s both;/);
  });

  it("is a soft glow, not an on/off strobe (opacity and scale never hit zero mid-pulse)", () => {
    const pulse = css.match(/@keyframes alarm-pulse \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(pulse).toContain("opacity: 0.62");
    expect(pulse).toContain("scale(0.94)");
    expect(pulse).not.toMatch(/opacity: 0;/);
    const soft = css.match(/@keyframes alarm-pulse-soft \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(soft).toContain("opacity: 0.74");
    // The amber "be careful" alarm uses the softer pulse.
    expect(css).toContain("animation-name: alarm-pulse-soft;");
  });

  it("no animation at all under prefers-reduced-motion", () => {
    // The splash is display:none by default; every alarm animation lives inside
    // a prefers-reduced-motion: no-preference block.
    expect(css).toMatch(/\.alarm-splash,\s*\.alarm-wash \{\s*display: none;\s*\}/);
    // Collect every prefers-reduced-motion: no-preference block (brace-matched).
    const blocks: string[] = [];
    const marker = "@media (prefers-reduced-motion: no-preference) {";
    let from = 0;
    while (true) {
      const start = css.indexOf(marker, from);
      if (start < 0) break;
      let depth = 0;
      let i = start + marker.length - 1;
      for (; i < css.length; i++) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") {
          depth--;
          if (depth === 0) break;
        }
      }
      blocks.push(css.slice(start, i + 1));
      from = i + 1;
    }
    const noPref = blocks.find((b) => b.includes("alarm-splash")) ?? "";
    expect(noPref).toContain("animation: alarm-splash");
    expect(noPref).toContain("animation: alarm-pulse");
    expect(noPref).toContain("animation: badge-in");
    expect(noPref).toContain("animation: alarm-wash-fade");
    expect(noPref).toContain("animation-name: alarm-pulse-soft");
    // No alarm animation rules outside those blocks.
    const outside = blocks.reduce((acc, b) => acc.replace(b, ""), css);
    expect(outside).not.toMatch(/animation[^;]*alarm-/);
    expect(outside).not.toMatch(/animation[^;]*badge-in/);
    expect(outside).not.toMatch(/animation[^;]*alarm-wash/);
  });

  it("the wash covers the whole viewport behind the mark, pulsing with the same timing", () => {
    expect(css).toMatch(/\.alarm-wash \{\s*display: block;\s*position: fixed;\s*inset: 0;\s*z-index: 55;/);
    expect(css).toMatch(/\.alarm-wash-glow \{[\s\S]*?inset: 0;[\s\S]*?animation: alarm-pulse 1\.4s ease-in-out|alarm-pulse 1\.4s ease-in-out 0\.2s 3 both/);
    // A tint over the page plus a glow from the edges, red for alarm, yellow for warn.
    expect(css).toContain("background: rgba(211, 32, 58, 0.12);");
    expect(css).toContain("inset 0 0 160px 40px rgba(211, 32, 58, 0.6)");
    expect(css).toContain("background: rgba(245, 183, 0, 0.16);");
    expect(css).toContain("inset 0 0 160px 40px rgba(245, 183, 0, 0.7)");
  });

  it("the '!' is about 70-80% of the shorter screen side", () => {
    expect(css).toMatch(/\.alarm-splash-mark \{[\s\S]*?width: 76vmin;\s*height: 76vmin;/);
  });

  it("be careful is bright yellow with an ink mark and an ink word on a yellow band", () => {
    expect(css).toMatch(/--alarm-yellow: #f5b700;/);
    const warnMark = css.match(/\.alarm-head--warn \.alarm-splash-mark \{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(warnMark).toContain("background: var(--alarm-yellow);");
    expect(warnMark).toContain("color: var(--ink);");
    const warnBadge = css.match(/\.alarm-head--warn \.alarm-badge \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(warnBadge).toContain("background: var(--alarm-yellow);");
    expect(warnBadge).toContain("color: var(--ink);");
    const warnWord = css.match(/\.alarm-head--warn \.verdict-word \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(warnWord).toContain("color: var(--ink);");
    expect(warnWord).toContain("var(--highlighter)");
    expect(warnWord).not.toContain("var(--amber)");
  });
});

describe("alarm contrast (WCAG AA, at least 4.5:1 for normal text)", () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a: string, b: string) => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const INK = "#0b1220";
  const PAPER = "#f3f5f8";
  const SHEET = "#ffffff";
  const RED = "#d3203a";
  const YELLOW = "#f5b700";
  const HIGHLIGHTER = "#ffe14d";

  it.each([
    ["white ! on the red splash and badge", SHEET, RED],
    ["red verdict word on paper", RED, PAPER],
    ["ink ! on the bright yellow splash and badge", INK, YELLOW],
    ["ink BE CAREFUL on the highlighter band", INK, HIGHLIGHTER],
    ["ink body text on paper", INK, PAPER],
    ["red pen notes on the sheet", RED, SHEET],
  ])("%s >= 4.5", (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
