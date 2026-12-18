import { describe, expect, it } from "vitest";
import {
  appendTranscript,
  createDictation,
  getSpeechRecognitionCtor,
  SPEECH_LANGS,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
} from "../src/lib/speech.ts";

/** Mock of the browser's SpeechRecognition. */
class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  started = false;
  stopped = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    this.onend?.();
  }
  /** Simulate the browser delivering results. */
  emit(resultIndex: number, results: [string, boolean][]) {
    this.onresult?.({
      resultIndex,
      results: results.map(([t, isFinal]) => ({ isFinal, 0: { transcript: t } })),
    });
  }
}

describe("getSpeechRecognitionCtor (feature detection)", () => {
  it("finds the standard or the webkit-prefixed constructor", () => {
    expect(getSpeechRecognitionCtor({ SpeechRecognition: FakeRecognition })).toBe(FakeRecognition);
    expect(getSpeechRecognitionCtor({ webkitSpeechRecognition: FakeRecognition })).toBe(FakeRecognition);
  });

  it("returns null when the browser has no speech recognition", () => {
    expect(getSpeechRecognitionCtor({})).toBeNull();
    expect(getSpeechRecognitionCtor({ SpeechRecognition: "not a function" })).toBeNull();
    expect(getSpeechRecognitionCtor(undefined)).toBeNull();
    // Node (the test runner) has none either.
    expect(getSpeechRecognitionCtor(globalThis)).toBeNull();
  });
});

describe("appendTranscript", () => {
  it("joins with a single space and ignores empty phrases", () => {
    expect(appendTranscript("", " they said IRS ")).toBe("they said IRS");
    expect(appendTranscript("they said IRS", "and gift cards")).toBe("they said IRS and gift cards");
    expect(appendTranscript("line one\n", "line two")).toBe("line one\nline two");
    expect(appendTranscript("keep", "   ")).toBe("keep");
  });
});

describe("createDictation", () => {
  it("sets the recognizer language from the page language", () => {
    for (const lang of ["en", "zh", "es"] as const) {
      FakeRecognition.instances = [];
      createDictation(FakeRecognition, lang, { onFinal: () => {} }).start();
      const rec = FakeRecognition.instances[0];
      expect(rec.lang).toBe(SPEECH_LANGS[lang]);
      expect(rec.continuous).toBe(true);
      expect(rec.interimResults).toBe(true);
      expect(rec.started).toBe(true);
    }
    expect(SPEECH_LANGS).toEqual({ en: "en-US", zh: "zh-CN", es: "es-US" });
  });

  it("wires finished phrases into the text box and interim text to the live line", () => {
    FakeRecognition.instances = [];
    let box = "They said they were";
    const interims: string[] = [];
    const d = createDictation(FakeRecognition, "en", {
      onFinal: (t) => {
        box = appendTranscript(box, t);
      },
      onInterim: (t) => interims.push(t),
    });
    d.start();
    const rec = FakeRecognition.instances[0];
    rec.emit(0, [["from the", false]]);
    rec.emit(0, [["from the bank", true]]);
    rec.emit(1, [["from the bank", true], ["and wanted", false]]);
    rec.emit(1, [["from the bank", true], ["and wanted gift cards", true]]);
    expect(box).toBe("They said they were from the bank and wanted gift cards");
    expect(interims).toContain("from the");
    expect(interims).toContain("and wanted");
  });

  it("stops when the user taps stop, and reports it", () => {
    FakeRecognition.instances = [];
    let stopped = 0;
    const d = createDictation(FakeRecognition, "en", { onFinal: () => {}, onStop: () => stopped++ });
    d.start();
    expect(d.isListening()).toBe(true);
    d.stop();
    expect(FakeRecognition.instances[0].stopped).toBe(true);
    expect(d.isListening()).toBe(false);
    expect(stopped).toBe(1);
  });

  it("does not restart by itself when the browser ends the session", () => {
    FakeRecognition.instances = [];
    const d = createDictation(FakeRecognition, "en", { onFinal: () => {} });
    d.start();
    FakeRecognition.instances[0].onend?.();
    expect(d.isListening()).toBe(false);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it("passes errors on", () => {
    FakeRecognition.instances = [];
    const errors: string[] = [];
    createDictation(FakeRecognition, "en", { onFinal: () => {}, onError: (e) => errors.push(e) }).start();
    FakeRecognition.instances[0].onerror?.({ error: "not-allowed" });
    expect(errors).toEqual(["not-allowed"]);
  });

  it("start twice does not open a second recognizer", () => {
    FakeRecognition.instances = [];
    const d = createDictation(FakeRecognition, "en", { onFinal: () => {} });
    d.start();
    d.start();
    expect(FakeRecognition.instances).toHaveLength(1);
  });
});
