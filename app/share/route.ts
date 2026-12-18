import { NextResponse } from "next/server";
import { buildHandoffHtml, parseSharedForm, type SharedPayload } from "../../src/lib/share-target.ts";
import { clientIp, getShareLimiter } from "../../src/lib/rate-limit.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Android share target (see src/lib/manifest.ts). Never logs or stores what was shared. */
export async function POST(req: Request) {
  if (!getShareLimiter().take(clientIp(req.headers)).ok) {
    // Still a 200 page: the handoff script must run to show the message.
    const limited: SharedPayload = { kind: "error", error: "errorRateLimited" };
    return handoff(limited, 200);
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.redirect(new URL("/", req.url), 303);
  }
  return handoff(await parseSharedForm(form), 200);
}

function handoff(payload: SharedPayload, status: number) {
  return new NextResponse(buildHandoffHtml(payload), {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export function GET(req: Request) {
  return NextResponse.redirect(new URL("/", req.url), 303);
}
