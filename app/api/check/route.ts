import { NextResponse } from "next/server";
import { runCheck } from "../../../src/lib/check-flow.ts";

export const runtime = "nodejs";

/**
 * POST /api/check  { text: string, lang?: "en" | "zh" | "es" }
 * Reads the message with Fireworks, verifies quotes, gathers evidence, and
 * returns the verdict from fixed rules. Nothing is logged or stored.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const outcome = await runCheck(body);
  return NextResponse.json(outcome.body, { status: outcome.status });
}
