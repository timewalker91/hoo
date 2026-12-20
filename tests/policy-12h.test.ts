import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getDict, LANGS } from "../src/lib/i18n.ts";
import { isMicDenied, liveCallAnnouncement, LIVE_CALL_ANNOUNCEMENTS } from "../src/lib/call-entry.ts";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("12h interaction policy: Hoo never speaks on its own", () => {
  it("no speechSynthesis in HomeClient (no auto-speak of the verdict) and none in the agent loop", () => {
    const home = read("components/HomeClient.tsx");
    expect(home).not.toContain("speechSynthesis");
    expect(home).not.toContain("speakLine");
    const loop = read("src/lib/agent-loop.ts");
    expect(loop).not.toContain("speechSynthesis");
    // speech only happens inside speakLines, which is reached from the two tap methods.
    expect(loop).toContain("acceptLiveCall()");
    expect(loop).toContain("readAloud(text: string)");
  });

  it("the result screen has one Read aloud button that speaks the verdict, sentence and step 1 on tap", () => {
    const rv = read("components/ResultView.tsx");
    const count = rv.match(/speakLine\(verdictSpeech\(result, lang\), lang\)/g) ?? [];
    expect(count).toHaveLength(1);
    expect(rv).toContain("ui.readAloud");
    expect(rv).toContain("<SpeakerIcon />");
  });

  it("every Hoo caption in the agent screen gets a Read aloud button", () => {
    const am = read("components/AgentMode.tsx");
    expect(am).toContain('t.role === "agent"');
    expect(am).toContain("loop.current?.readAloud(t.text)");
    expect(am).toContain("ui.readAloud");
  });

  it("the 'Sounds like you're on a call.' card appears only after live_call detection, never otherwise", () => {
    const am = read("components/AgentMode.tsx");
    expect(am).toContain('phase === "live_call" && liveSource === "detected"');
    expect(am).toContain("ui.agentCallCardTitle");
    expect(am).toContain("ui.agentCallCardButton");
    expect(am).toContain("ui.agentCallCardNote");
    expect(am).toContain("ui.agentCallCardTalk");
    // 12i: no "Tap screen instead" on the card and no "…" mode menu anywhere.
    expect(am).not.toContain("agentChipTap");
    expect(am).not.toContain("MoreIcon");
    expect(am).not.toContain("callbar-menu");
    expect(am).not.toContain("agentModes");
    // The old "say this line yourself" gate is gone.
    expect(am).not.toContain("consentSayFirst");
    expect(am).not.toContain("listenKeepListening");
    expect(read("components/ListenMode.tsx")).not.toContain("listenConsentLine");
  });

  it("the card copy is exact in English and present in all three languages", () => {
    const en = getDict("en").ui;
    expect(en.agentCallCardTitle).toBe("Sounds like you're on a call.");
    expect(en.agentCallCardButton).toBe("I'm on a call — let Hoo listen");
    expect(en.agentCallCardNote).toBe(
      "When you tap this, Hoo will say out loud: 'An AI assistant is listening and writing down this call.' Put your call on speaker so the other person hears it.",
    );
    expect(en.agentCallCardTalk).toBe("No, I'm talking to Hoo");
    expect(en.agentCallToldBadge).toBe("Hoo is listening · the call was told.");
    for (const lang of LANGS) {
      const ui = getDict(lang).ui;
      for (const k of [
        "agentCallCardTitle",
        "agentCallCardButton",
        "agentCallCardNote",
        "agentCallCardTalk",
        "agentCallToldBadge",
        "readAloud",
        "agentMicDenied",
      ] as const) {
        expect(ui[k].trim().length, `${lang}.${k}`).toBeGreaterThan(0);
      }
    }
    expect(getDict("en").ui.readAloud).toBe("Read aloud");
  });

  it("the notice: page language first, then English when the page isn't English", () => {
    expect(LIVE_CALL_ANNOUNCEMENTS.en).toBe("An AI assistant is listening and writing down this call.");
    expect(LIVE_CALL_ANNOUNCEMENTS.zh).toBe("AI 助手正在收听并记录这通电话。");
    expect(LIVE_CALL_ANNOUNCEMENTS.es).toBe("Un asistente de IA está escuchando y anotando esta llamada.");
    expect(liveCallAnnouncement("en")).toEqual([
      { text: "An AI assistant is listening and writing down this call.", lang: "en" },
    ]);
    expect(liveCallAnnouncement("zh")).toEqual([
      { text: "AI 助手正在收听并记录这通电话。", lang: "zh" },
      { text: "An AI assistant is listening and writing down this call.", lang: "en" },
    ]);
    expect(liveCallAnnouncement("es")).toEqual([
      { text: "Un asistente de IA está escuchando y anotando esta llamada.", lang: "es" },
      { text: "An AI assistant is listening and writing down this call.", lang: "en" },
    ]);
  });

  it("mic failures: permission denied is its own message (no call); other failures go to Call Guard", () => {
    expect(isMicDenied("not-allowed")).toBe(true);
    expect(isMicDenied("service-not-allowed")).toBe(true);
    for (const r of ["audio-capture", "aborted", "interrupted", "no_recognition", "start_failed", "tap"]) {
      expect(isMicDenied(r), r).toBe(false);
    }
    expect(getDict("en").ui.agentMicDenied).toMatch(/microphone/i);
    expect(getDict("en").ui.agentMicDenied).not.toMatch(/\bcall\b/i);
    expect(getDict("en").ui.agentMicFail).toMatch(/call/i);
  });

  it("Call Guard: the 'What are they asking for?' buttons come FIRST, then the only-us card", () => {
    const cg = read("components/CallGuard.tsx");
    const buttons = cg.indexOf('className="guard-buttons"');
    const onlyUs = cg.indexOf("<OnlyUsCard");
    expect(buttons).toBeGreaterThan(-1);
    expect(onlyUs).toBeGreaterThan(-1);
    expect(buttons).toBeLessThan(onlyUs);
  });
});

describe("12h direct copy (en / zh / es)", () => {
  it("headline, line and main button", () => {
    const en = getDict("en").ui;
    expect(`${en.homeHeadlineA} ${en.homeHeadlineB}${en.homeHeadlinePost}`).toBe("Scam or not?");
    expect(en.homeLine).toBe("Hoo tells you in seconds.");
    expect(en.homeTalk).toBe("Check with Hoo");
    const zh = getDict("zh").ui;
    expect(`${zh.homeHeadlineA}${zh.homeHeadlineB}${zh.homeHeadlinePost}`).toBe("是不是诈骗？");
    expect(zh.homeLine).toBe("Hoo 几秒钟告诉你。");
    expect(zh.homeTalk).toBe("问问 Hoo");
    const es = getDict("es").ui;
    expect(`${es.homeHeadlineA} ${es.homeHeadlineB}${es.homeHeadlinePost}`).toBe("¿Estafa o no?");
    expect(es.homeLine).toBe("Hoo te lo dice en segundos.");
    expect(es.homeTalk).toBe("Consulta a Hoo");
  });

  it("share text starts 'I checked it with Hoo: <level>'", () => {
    expect(getDict("en").share.checkedIt).toBe("I checked it with Hoo");
    expect(getDict("zh").share.checkedIt).toBe("我用 Hoo 查过了");
    expect(getDict("es").share.checkedIt).toBe("Lo revisé con Hoo");
  });

  it("no leftover 'Second Look' and no emoji anywhere in app, components or src", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(new URL(`../${dir}`, import.meta.url))) {
        const rel = `${dir}/${name}`;
        if (statSync(new URL(`../${rel}`, import.meta.url)).isDirectory()) walk(rel);
        else if (/\.(ts|tsx|css|json|html|webmanifest)$/.test(name)) files.push(rel);
      }
    };
    for (const d of ["app", "components", "src"]) walk(d);
    expect(files.length).toBeGreaterThan(20);
    const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
    for (const f of files) {
      const text = read(f);
      expect(text, f).not.toContain("Second Look");
      expect(emoji.test(text), f).toBe(false);
    }
    expect(readdirSync(new URL("../components", import.meta.url))).not.toContain("Eyes.tsx");
  });
});

describe("12i: fixed full-viewport call screen, no mode menu", () => {
  it("call screen, on-a-call mode and Call Guard are fixed 100dvh flex columns with safe-area padding", () => {
    const css = read("app/globals.css");
    for (const sel of [".callscreen {", ".listen {", ".guard {"]) {
      const at = css.lastIndexOf(sel);
      expect(at, sel).toBeGreaterThan(-1);
      const block = css.slice(at, css.indexOf("}", at));
      expect(block, sel).toContain("position: fixed");
      expect(block, sel).toContain("height: 100vh");
      expect(block, sel).toContain("height: 100dvh");
      expect(block, sel).toContain("flex-direction: column");
      expect(block, sel).toContain("overflow: hidden");
    }
    expect(css).toContain("env(safe-area-inset-bottom)");
    // The captions list itself scrolls; the page does not.
    const at = css.indexOf(".callscreen-captions {");
    const block = css.slice(at, css.indexOf("}", at));
    expect(block).toContain("overflow-y: auto");
    expect(css).toContain(".callscreen--compact .callscreen-top .owl");
    expect(css).toContain("transition: none");
    // The "…" menu styles are gone.
    expect(css).not.toContain(".callbar-menu");
  });

  it("the mode menu is gone; bottom controls are keyboard, red End, and an empty spacer", () => {
    const am = read("components/AgentMode.tsx");
    expect(am).toContain("callbar-spacer");
    expect(am).not.toContain("callbar-menu");
    expect(am).not.toContain("MoreIcon");
    expect(am).not.toContain("agentModes");
    expect(am).toContain("callscreen--compact");
    // No "Tap screen instead" link on the call card (only the talk link).
    const card = am.slice(am.indexOf('className="callcard"'), am.indexOf("</div>", am.indexOf('className="callcard-links"')));
    expect(card).toContain("agentCallCardButton");
    expect(card).toContain("agentCallCardTalk");
    expect(card).not.toContain("agentChipTap");
    // Call Guard is never reached from a menu: only mic failures and "Tap instead" on the denied screen.
    expect(am).not.toContain("forceGuard");
  });

  it("Call Guard offers a way back home and keeps its bottom action outside the scroll area", () => {
    const cg = read("components/CallGuard.tsx");
    expect(cg).toContain('className="guard-scroll"');
    expect(cg).toContain('className="guard-bottom"');
    expect(cg).toContain("onBack");
    expect(cg.indexOf("guard-scroll")).toBeLessThan(cg.indexOf("guard-bottom"));
  });

  it("vibrate is skipped before the person has tapped the page", () => {
    // (behaviour covered in tests/call-guard.test.ts; here: the guard exists)
    expect(read("src/lib/vibrate.ts")).toContain("hasBeenActive");
  });
});
