"use client";
import type { Lang } from "@/lib/types";

interface Recognition extends EventTarget {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  start(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
}
type RecognitionClass = new () => Recognition;
const recognitionClass = (): RecognitionClass | undefined => {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
export const canListen = () => typeof window !== "undefined" && Boolean(recognitionClass());
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

let active: Recognition | null = null;

export type Heard = { text: string } | { error: "denied" | "silence" | "failed" };
export function listen(lang: Lang, onInterim?: (t: string) => void): Promise<Heard> {
  return new Promise((resolve) => {
    const Cls = recognitionClass();
    if (!Cls) return resolve({ error: "failed" });
    active?.abort();
    const r = new Cls();
    active = r;
    let result: Heard = { error: "silence" };
    r.lang = lang === "english" ? "en-IN" : "hi-IN";
    r.interimResults = Boolean(onInterim); r.maxAlternatives = 1;
    r.onresult = (e) => { const t = e.results[0][0].transcript; if (t.trim()) result = { text: t }; onInterim?.(t); };
    r.onerror = (e) => { result = { error: e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" || e.error === "aborted" ? "silence" : "failed" }; };
    r.onend = () => { if (active === r) active = null; resolve(result); };
    try { r.start(); } catch { resolve({ error: "failed" }); }
  });
}

/** Keeps listening until stopped. Browsers end a session after a pause, so it starts again each time. */
export function listenLive(lang: Lang, on: { interim: (t: string) => void; final: (t: string) => void; trouble: (e: "denied" | "failed") => void }): () => void {
  const Cls = recognitionClass();
  if (!Cls) { on.trouble("failed"); return () => {}; }
  let stopped = false, fails = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => { stopped = true; clearTimeout(timer); if (active === r) active = null; r?.abort(); };
  let r: Recognition | null = null;
  const begin = () => {
    if (stopped) return;
    const me = (r = new Cls()); active?.abort(); active = me;
    let last = "";
    me.lang = lang === "english" ? "en-IN" : "hi-IN"; me.continuous = true; me.interimResults = true; me.maxAlternatives = 1;
    me.onresult = (e) => {
      if (stopped) return;
      let soon = ""; fails = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (!e.results[i].isFinal) soon += ` ${t}`;
        else if (t && t !== last) { last = t; on.final(t); }
      }
      on.interim(soon.trim());
    };
    me.onerror = (e) => {
      if (stopped || e.error === "no-speech" || e.error === "aborted") return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { stop(); on.trouble("denied"); }
      else if (++fails > 2 || e.error === "audio-capture") { stop(); on.trouble("failed"); }
    };
    me.onend = () => { if (!stopped) { on.interim(""); timer = setTimeout(begin, 250); } };
    try { me.start(); } catch { if (++fails > 2) { stop(); on.trouble("failed"); } else timer = setTimeout(begin, 400); }
  };
  begin();
  return stop;
}

export function speak(text: string, as: "kamla" | "caller" = "kamla"): Promise<void> {
  return new Promise((resolve) => {
    if (!canSpeak()) return resolve();
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = s.getVoices();
    // Roman-letter Hinglish is read best by an Indian English voice.
    const indian = voices.filter((v) => /^(en|hi)[-_]IN/i.test(v.lang));
    const voice = indian.find((v) => /^en/i.test(v.lang) && /female|heera|neerja|veena/i.test(v.name)) ?? indian.find((v) => /^en/i.test(v.lang)) ?? voices.find((v) => /^en/i.test(v.lang) && /female|zira|samantha|hazel/i.test(v.name));
    const man = voices.find((v) => /^en[-_]IN/i.test(v.lang) && /ravi|prabhat|\bmale/i.test(v.name)) ?? voices.find((v) => /^en/i.test(v.lang) && /david|mark|daniel|\bmale/i.test(v.name));
    const chosen = as === "caller" ? man ?? voice : voice;
    if (chosen) u.voice = chosen;
    u.lang = chosen?.lang ?? "en-IN"; u.rate = as === "caller" ? 1.02 : 0.88; u.pitch = as === "caller" ? 0.75 : 1.15;
    // Some browsers never fire onend, so don't let a call hang on it.
    const timer = setTimeout(done, 4000 + text.length * 120);
    function done() { clearTimeout(timer); resolve(); }
    u.onend = done; u.onerror = done;
    s.speak(u);
  });
}
export function silence() { active?.abort(); if (canSpeak()) window.speechSynthesis.cancel(); }
