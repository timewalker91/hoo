import { describe, expect, it } from "vitest";
import { z } from "zod";

describe("scaffold", () => {
  it("runs vitest and imports zod", () => {
    const schema = z.object({ message: z.string() });
    expect(schema.parse({ message: "hello" })).toEqual({ message: "hello" });
  });
});
