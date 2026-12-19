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
    expect(css).toMatch(/\.alarm-splash \{\s*display: none;\s*\}/);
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
    // No alarm animation rules outside those blocks.
    const outside = blocks.reduce((acc, b) => acc.replace(b, ""), css);
    expect(outside).not.toMatch(/animation[^;]*alarm-/);
    expect(outside).not.toMatch(/animation[^;]*badge-in/);
  });
});
