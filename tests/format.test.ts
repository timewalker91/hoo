import { describe, expect, it } from "vitest";
import { formatSeconds } from "../src/lib/format.ts";

describe("formatSeconds", () => {
  it("shows one decimal for times under 10 s", () => {
    expect(formatSeconds(1400)).toBe("1.4");
    expect(formatSeconds(920)).toBe("0.9");
    expect(formatSeconds(9990)).toBe("10.0"); // still under 10 s, one decimal
    expect(formatSeconds(9400)).toBe("9.4");
  });

  it("shows whole seconds at 10 s and above", () => {
    expect(formatSeconds(12400)).toBe("12");
    expect(formatSeconds(15000)).toBe("15");
  });

  it("never shows 0.0 for a fast but real time", () => {
    expect(formatSeconds(30)).toBe("<0.1");
    expect(formatSeconds(0)).toBe("<0.1");
  });
});
