"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { check } from "@/lib/check";
import { extract, merge } from "@/lib/evidence";
import { lessons, memory } from "@/lib/learn";
import { SAMPLE_CASES, comparable, toNet } from "@/lib/network";
import { SCENARIOS, type Scenario } from "@/lib/scenarios";
import type { Case, Lang, Mode, TurnEvent } from "@/lib/types";
import CaseFile from "./CaseFile";
import Home from "./Home";
import Learned from "./Learned";
import Live from "./Live";
import NetworkMap from "./NetworkMap";
import Rescue, { type Prefill } from "./Rescue";
import { canSpeak, listen, silence, speak } from "./voice";

export type CallState = "off" | "listening" | "thinking" | "speaking";
type Tab = "trap" | "help" | "file" | "network" | "learned";
const STORE = "phas-gaya.cases.v1";
const uid = () => Math.random().toString(36).slice(2, 10);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function App() {
  const [tab, setTab] = useState<Tab>("trap");
  const [cases, setCases] = useState<Case[]>([]);
  const [current, setCurrent] = useState<Case | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ai, setAi] = useState<boolean | null>(null);
  const [lang, setLang] = useState<Lang>("hinglish");
  const [sound, setSound] = useState(false);
  const [call, setCall] = useState<CallState>("off");
  const [reveal, setReveal] = useState(false);
  const [demo, setDemo] = useState(false);
  const [shared, setShared] = useState("");
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const ref = useRef<Case | null>(null);
  const casesRef = useRef<Case[]>([]);
  const run = useRef(0); // bumped to stop a running demo or call
  const soundRef = useRef(false);
  const busyRef = useRef(false);

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(STORE) ?? "[]"); if (Array.isArray(saved)) { casesRef.current = saved; setCases(saved); } } catch { /* start fresh */ }
    fetch("/api/status").then((r) => r.json()).then((d) => setAi(Boolean(d.ai))).catch(() => setAi(false));
    // Text shared from another app is left in a cache by the service worker, so it never reaches the server.
    void (async () => {
      if (!("serviceWorker" in navigator)) return;
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
      if (!new URLSearchParams(location.search).has("shared") || !("caches" in window)) return;
      history.replaceState(null, "", "/");
      const box = await caches.open("shared"), hit = await box.match("/shared-text");
      if (hit) { setShared(await hit.text()); await box.delete("/shared-text"); }
    })();
    return () => { run.current++; silence(); };
  }, []);

  const save = useCallback((c: Case) => {
    ref.current = c; setCurrent(c);
    casesRef.current = [c, ...casesRef.current.filter((x) => x.id !== c.id)].slice(0, 100);
    setCases(casesRef.current);
    try { localStorage.setItem(STORE, JSON.stringify(casesRef.current)); } catch { /* storage full or blocked */ }
  }, []);

  const keep = (list: Case[]) => {
    casesRef.current = list.slice(0, 100); setCases(casesRef.current);
    try { localStorage.setItem(STORE, JSON.stringify(casesRef.current)); } catch { /* storage full or blocked */ }
  };

  const finish = useCallback((reason: string) => {
    const c = ref.current;
    if (!c || c.closed) return;
    run.current++; silence(); setCall("off"); setDemo(false);
    save({ ...c, closed: true, closeReason: reason, endedAt: Date.now() });
    setReveal(true);
  }, [save]);

  /** Sends one caller message and applies what the agent does. Returns Kamla's reply. */
  const send = useCallback(async (text: string): Promise<string | null> => {
    const base = ref.current;
    if (!base || base.closed || busyRef.current || !text.trim()) return null;
    busyRef.current = true; setBusy(true); setError("");
    const caseId = base.id;
    save({ ...base, messages: [...base.messages, { id: uid(), from: "scammer", text: text.trim().slice(0, 1000), at: Date.now() }] });
    const live = () => ref.current?.id === caseId && !ref.current.closed;
    let reply: string | null = null, closing = "";
    try {
      const c = ref.current!;
      const res = await fetch("/api/turn", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: c.id, lang: c.lang, messages: c.messages.slice(-60), evidence: c.evidence, strategy: c.strategy,
          cases: comparable(c, casesRef.current).slice(0, 40), lessons: lessons(casesRef.current, c),
        }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "Kamla couldn't be reached.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      const apply = async (e: TurnEvent) => {
        if (!live()) return;
        const now = ref.current!;
        if (e.type === "engine") { save({ ...now, engine: e.engine }); if (e.note) setError(e.note); }
        else if (e.type === "log") save({ ...now, log: [...now.log, e.item] });
        else if (e.type === "evidence") save({ ...now, evidence: [...now.evidence, ...merge(now.evidence, [e.item])] });
        else if (e.type === "strategy") save({ ...now, strategy: e.strategy, title: e.strategy.scamType, log: [...now.log, { at: Date.now(), tool: "Plan", text: e.strategy.tactic }] });
        else if (e.type === "close") closing = e.reason;
        else {
          if (now.engine === "scripted") await wait(1100); // reads as typing, not an instant answer
          if (!live()) return;
          reply = e.text;
          save({ ...ref.current!, messages: [...ref.current!.messages, { id: uid(), from: "kamla", text: e.text, at: Date.now(), phase: ref.current!.strategy?.phase }] });
        }
      };
      for (;;) {
        const { value, done } = await reader.read();
        buf += value ?? "";
        const lines = buf.split("\n"); buf = lines.pop()!;
        for (const l of lines) if (l) await apply(JSON.parse(l));
        if (done) break;
      }
    } catch (e) {
      if (live()) setError(`${(e as Error).message} Your message is kept, so you can send another.`);
    }
    busyRef.current = false; setBusy(false);
    if (reply && soundRef.current && live()) await speak(reply);
    if (closing && live()) { await wait(1400); if (live()) finish(closing); }
    return reply;
  }, [finish, save]);

  const start = useCallback((mode: Mode) => {
    run.current++; silence();
    save({ id: uid(), mode, title: "New caller", startedAt: Date.now(), lang, messages: [], evidence: [], strategy: null, log: [], closed: false });
    setReveal(false); setError(""); setCall("off"); setDemo(false); setTab("trap"); window.scrollTo(0, 0);
  }, [lang, save]);

  const handOver = async (text: string) => { await idle(); start("real"); await send(text); };
  const remember = (text: string) => {
    const at = Date.now(), m = { id: uid(), from: "scammer" as const, text: text.slice(0, 1000), at }, type = check(text).type;
    const c: Case = { id: uid(), mode: "real", confirmed: true, title: type === "Not clear yet" ? "Scam you reported" : type, startedAt: at, endedAt: at, lang, messages: [m], evidence: extract(m), strategy: null, log: [], closed: true, closeReason: "Remembered from the checker" };
    keep([c, ...casesRef.current]);
  };
  const confirmCase = (id: string, yes: boolean) => {
    const mark = (c: Case): Case => ({ ...c, confirmed: yes, title: yes && c.title === "Not clear yet" ? "Scam you reported" : c.title });
    keep(casesRef.current.map((c) => (c.id === id ? mark(c) : c)));
    if (ref.current?.id === id) { ref.current = mark(ref.current); setCurrent(ref.current); }
  };
  const help = (p: Prefill | null) => { hangUp(); setReveal(false); setPrefill(p); setTab("help"); window.scrollTo(0, 0); };
  const idle = async () => { while (busyRef.current) await wait(100); };

  const play = useCallback(async (s: Scenario) => {
    await idle(); start("demo"); setDemo(true);
    const mine = run.current;
    for (const line of s.lines) {
      if (run.current !== mine) return;
      await send(line);
      if (run.current !== mine) return;
      await wait(2200);
    }
    if (run.current === mine) finish("The caller gave up and left");
  }, [start, send, finish]);

  const hangUp = useCallback(() => { run.current++; silence(); setCall("off"); setDemo(false); }, []);
  const setSpeaking = (on: boolean) => { soundRef.current = on; setSound(on); if (!on && canSpeak()) window.speechSynthesis.cancel(); };

  const startCall = useCallback(async () => {
    hangUp();
    const mine = run.current;
    soundRef.current = false; // the loop below does the speaking
    let quiet = 0;
    while (run.current === mine) {
      setCall("listening");
      const heard = await listen(ref.current?.lang ?? "hinglish");
      if (run.current !== mine) return;
      if ("error" in heard) {
        if (heard.error === "silence" && ++quiet < 4) continue;
        setError(heard.error === "denied" ? "The microphone is blocked. Allow it in your browser, or type instead."
          : heard.error === "silence" ? "Nothing was heard, so the call ended." : "Voice input isn't working in this browser. Try Chrome, or type instead.");
        break;
      }
      quiet = 0; setCall("thinking");
      const reply = await send(heard.text);
      if (run.current !== mine) return;
      if (reply) { setCall("speaking"); await speak(reply); }
    }
    setCall("off");
  }, [hangUp, send]);

  const open = (c: Case, to: Tab) => { hangUp(); ref.current = c; setCurrent(c); setReveal(false); setTab(to); window.scrollTo(0, 0); };
  const removeAll = () => {
    if (!window.confirm("Delete every saved case from this browser? This can't be undone.")) return;
    hangUp(); casesRef.current = []; ref.current = null; setCases([]); setCurrent(null); localStorage.removeItem(STORE);
  };

  const real = cases.filter((c) => c.messages.length);
  const mem = useMemo(() => memory(cases), [cases]);
  const genuine = real.filter((c) => c.mode === "real");
  return (
    <>
      <header className="top">
        <button className="brand" onClick={() => { hangUp(); ref.current = null; setCurrent(null); setReveal(false); setTab("trap"); }}>Phas Gaya</button>
        <nav aria-label="Main">
          {([["trap", "Check"], ["help", "Money lost"], ["file", "Cases"], ["network", "Network"], ["learned", "Learned"]] as [Tab, string][]).map(([k, label]) => (
            <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => (k === "help" ? help(null) : setTab(k))}>{label}</button>
          ))}
        </nav>
      </header>
      {tab === "trap" && (current
        ? <Live c={current} lessons={lessons(cases, current)} onConfirm={(yes) => confirmCase(current.id, yes)} busy={busy} error={error} sound={sound} call={call} demo={demo} reveal={reveal}
            onSend={send} onSound={setSpeaking} onCall={startCall} onHangUp={hangUp} onEnd={() => finish("Ended by you")}
            onAgain={() => start(current.mode === "real" ? "real" : "practice")} onFile={() => { setReveal(false); setTab("file"); }} onNetwork={() => { setReveal(false); setTab("network"); }} onCloseReveal={() => setReveal(false)} />
        : <Home ai={ai} lang={lang} onLang={setLang} shared={shared} memory={mem} onRemember={remember} onStart={() => start("practice")} onPlay={play} onHandOver={handOver} onLost={help} scenarios={SCENARIOS} />)}
      {tab === "help" && <Rescue key={prefill?.key ?? "blank"} prefill={prefill} />}
      {tab === "file" && <CaseFile c={current?.messages.length ? current : null} cases={real} onOpen={(c) => open(c, "file")} onStart={() => start("practice")} onLost={help} onClear={removeAll} />}
      {tab === "learned" && <Learned cases={real} onConfirm={confirmCase} onStart={() => start("practice")} />}
      {tab === "network" && <NetworkMap genuine={genuine.length > 0} cases={genuine.length ? genuine.map(toNet) : [...real.map(toNet), ...SAMPLE_CASES]} currentId={current?.id} />}
    </>
  );
}
