import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildManifest, SHARE_ACTION } from "../src/lib/manifest.ts";
import {
  buildHandoffHtml,
  jsonForScript,
  parseSharedForm,
  SHARED_STORAGE_KEY,
} from "../src/lib/share-target.ts";
import { isHeicFile } from "../src/lib/client-check.ts";
import { POST as sharePOST } from "../app/share/route.ts";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe("web app manifest", () => {
  const m = buildManifest();

  it("has what browsers need to install it", () => {
    expect(m.name).toBeTruthy();
    expect(m.short_name).toBe("Second Look");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(m.background_color).toMatch(/^#[0-9A-F]{6}$/i);
    const sizes = (m.icons ?? []).map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect((m.icons ?? []).some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("points at icon files that exist and are PNGs", () => {
    for (const icon of m.icons ?? []) {
      const file = path.resolve(process.cwd(), "public", icon.src.replace(/^\//, ""));
      expect(existsSync(file), icon.src).toBe(true);
      const bytes = readFileSync(file);
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
  });

  it("declares an Android share target for text and screenshots", () => {
    const st = m.share_target!;
    expect(st.action).toBe(SHARE_ACTION);
    expect(st.method).toBe("POST");
    expect(st.enctype).toBe("multipart/form-data");
    expect(st.params.text).toBe("text");
    expect(st.params.title).toBe("title");
    const files = Array.isArray(st.params.files) ? st.params.files : [st.params.files];
    expect(files[0]?.name).toBe("image");
  });

  it("is valid JSON when serialized, with no service worker or offline cache", () => {
    const json = JSON.parse(JSON.stringify(m));
    expect(json.serviceworker).toBeUndefined();
    expect(existsSync(path.resolve(process.cwd(), "public/sw.js"))).toBe(false);
  });
});

describe("parseSharedForm", () => {
  it("combines title, text and url once each (Gmail shares subject + body)", async () => {
    const f = new FormData();
    f.set("title", "Your account is on hold");
    f.set("text", "Dear customer, pay the $4.50 fee at pay-hold.example");
    f.set("url", "");
    expect(await parseSharedForm(f)).toEqual({
      kind: "text",
      text: "Your account is on hold\nDear customer, pay the $4.50 fee at pay-hold.example",
    });
  });

  it("does not repeat text that the app sent twice", async () => {
    const f = new FormData();
    f.set("title", "hi");
    f.set("text", "hi");
    expect(await parseSharedForm(f)).toEqual({ kind: "text", text: "hi" });
  });

  it("turns a shared PNG screenshot into a data URL", async () => {
    const f = new FormData();
    f.set("image", new File([PNG_BYTES], "shot.png", { type: "image/png" }));
    const out = await parseSharedForm(f);
    expect(out.kind).toBe("image");
    if (out.kind === "image") expect(out.dataUrl.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("asks for a screenshot when an iPhone HEIC photo is shared", async () => {
    const f = new FormData();
    f.set("image", new File([new Uint8Array([1, 2, 3])], "IMG_0001.HEIC", { type: "image/heic" }));
    expect(await parseSharedForm(f)).toEqual({ kind: "error", error: "errorHeic" });
  });

  it("rejects other image types and empty shares", async () => {
    const f = new FormData();
    f.set("image", new File([new Uint8Array([0x47, 0x49, 0x46, 0x38])], "a.gif", { type: "image/gif" }));
    expect(await parseSharedForm(f)).toEqual({ kind: "error", error: "errorImageType" });
    expect(await parseSharedForm(new FormData())).toEqual({ kind: "error", error: "errorEmpty" });
  });
});

describe("share handoff page", () => {
  it("puts the payload in sessionStorage and never in the URL", () => {
    const html = buildHandoffHtml({ kind: "text", text: "secret message 123" });
    expect(html).toContain(`sessionStorage.setItem(${jsonForScript(SHARED_STORAGE_KEY)}`);
    expect(html).toContain('location.replace("/?shared=1")');
    expect(html).not.toMatch(/\?[^"]*secret/);
  });

  it("cannot be broken out of with </script> in the shared text", () => {
    const html = buildHandoffHtml({ kind: "text", text: "</script><script>alert(1)</script>" });
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).not.toContain("<script>alert");
  });

  it("the /share route answers a POST with the handoff page, not cached", async () => {
    const f = new FormData();
    f.set("text", "Pay the toll at toll-pay.example");
    const res = await sharePOST(new Request("http://localhost/share", { method: "POST", body: f }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("sessionStorage.setItem");
    expect(body).toContain("toll-pay.example");
  });
});

describe("HEIC detection for the file picker", () => {
  it("spots HEIC/HEIF by type or name", () => {
    expect(isHeicFile({ type: "image/heic", name: "x" })).toBe(true);
    expect(isHeicFile({ type: "", name: "IMG_1.HEIF" })).toBe(true);
    expect(isHeicFile({ type: "image/png", name: "shot.png" })).toBe(false);
  });
});
