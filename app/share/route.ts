import { NextResponse } from "next/server";
import { buildHandoffHtml, parseSharedForm } from "../../src/lib/share-target.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Android share target (see src/lib/manifest.ts). Never logs or stores what was shared. */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.redirect(new URL("/", req.url), 303);
  }
  const payload = await parseSharedForm(form);
  return new NextResponse(buildHandoffHtml(payload), {
    status: 200,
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
