"use client";
import type { Lang } from "@/lib/types";

interface Recognition extends EventTarget {
  lang: string; interimResults: boolean; maxAlternatives: number;
  start(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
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
export function listen(lang: Lang): Promise<Heard> {
  return new Promise((resolve) => {
    const Cls = recognitionClass();
    if (!Cls) return resolve({ error: "failed" });
    active?.abort();
    const r = new Cls();
    active = r;
    let result: Heard = { error: "silence" };
    r.lang = lang === "english" ? "en-IN" : "hi-IN";
    r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e) => { result = { text: e.results[0][0].transcript }; };
    r.onerror = (e) => { result = { error: e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" || e.error === "aborted" ? "silence" : "failed" }; };
    r.onend = () => { if (active === r) active = null; resolve(result); };
    try { r.start(); } catch { resolve({ error: "failed" }); }
  });
}

export function speak(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!canSpeak()) return resolve();
    const s = window.speechSynthesis;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = s.getVoices();
    // Roman-letter Hinglish is read best by an Indian English voice.
    const indian = voices.filter((v) => /^(en|hi)[-_]IN/i.test(v.lang));
    const voice = indian.find((v) => /^en/i.test(v.lang) && /female|heera|neerja|veena/i.test(v.name)) ?? indian.find((v) => /^en/i.test(v.lang)) ?? voices.find((v) => /^en/i.test(v.lang) && /female|zira|samantha|hazel/i.test(v.name));
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-IN"; u.rate = 0.88; u.pitch = 1.15;
    // Some browsers never fire onend, so don't let a call hang on it.
    const timer = setTimeout(done, 4000 + text.length * 120);
    function done() { clearTimeout(timer); resolve(); }
    u.onend = done; u.onerror = done;
    s.speak(u);
  });
}
export function silence() { active?.abort(); if (canSpeak()) window.speechSynthesis.cancel(); }
