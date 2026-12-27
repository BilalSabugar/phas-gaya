"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { check } from "@/lib/check";
import { extract, merge } from "@/lib/evidence";
import { CALM, agree, watch, type Opinion } from "@/lib/guard";
import { lessons, memory } from "@/lib/learn";
import { SAMPLE_CASES, comparable, toNet } from "@/lib/network";
import { SCENARIOS, type Scenario } from "@/lib/scenarios";
import { PICK_UP, SAMPLE_CALL } from "@/lib/samplecall";
import { tidy } from "@/lib/speech";
import type { Case, Evidence, Lang, Message, Mode, TurnEvent } from "@/lib/types";
import CaseFile from "./CaseFile";
import Home from "./Home";
import Learned from "./Learned";
import Live from "./Live";
import NetworkMap from "./NetworkMap";
import Rescue, { type Prefill } from "./Rescue";
import Call, { type Guard } from "./Call";
import { canSpeak, listen, listenLive, silence, speak } from "./voice";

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
  const [guard, setGuardState] = useState<Guard | null>(null);
  const guardRef = useRef<Guard | null>(null);
  const stopMic = useRef<() => void>(() => {});
  const onCall = useRef(false); // Kamla is speaking for herself on a live call
  const setGuard = useCallback((g: Guard | null) => { guardRef.current = g; setGuardState(g); }, []);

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
    return () => { run.current++; stopMic.current(); silence(); };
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
    run.current++; onCall.current = false; silence(); setCall("off"); setDemo(false); setGuard(null);
    save({ ...c, closed: true, closeReason: reason, endedAt: Date.now() });
    setReveal(true);
  }, [save, setGuard]);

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
          id: c.id, lang: c.lang, call: c.call, messages: c.messages.slice(-60), evidence: c.evidence, strategy: c.strategy,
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
    if (reply && onCall.current && live()) { setCall("speaking"); await speak(reply); }
    else if (reply && soundRef.current && live()) await speak(reply);
    if (closing && live()) { await wait(1400); if (live()) finish(closing); }
    return reply;
  }, [finish, save]);

  const start = useCallback((mode: Mode) => {
    run.current++; onCall.current = false; stopMic.current(); silence(); setGuard(null);
    save({ id: uid(), mode, title: "New caller", startedAt: Date.now(), lang, messages: [], evidence: [], strategy: null, log: [], closed: false });
    setReveal(false); setError(""); setCall("off"); setDemo(false); setTab("trap"); window.scrollTo(0, 0);
  }, [lang, save, setGuard]);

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
  const help = (p: Prefill | null) => { hangUp(); setGuard(null); setReveal(false); setPrefill(p); setTab("help"); window.scrollTo(0, 0); };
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

  const hangUp = useCallback(() => { run.current++; onCall.current = false; stopMic.current(); silence(); setCall("off"); setDemo(false); }, []);
  const setSpeaking = (on: boolean) => { soundRef.current = on; setSound(on); if (!on && canSpeak()) window.speechSynthesis.cancel(); };

  const startCall = useCallback(async () => {
    hangUp();
    const mine = run.current;
    onCall.current = true; // send() reads her replies aloud
    let quiet = 0;
    while (run.current === mine) {
      setCall("listening");
      const hearing = (t: string) => { if (guardRef.current && run.current === mine) setGuard({ ...guardRef.current, interim: t }); };
      const heard = await listen(ref.current?.lang ?? "hinglish", hearing);
      hearing("");
      if (run.current !== mine) return;
      if ("error" in heard) {
        if (heard.error === "silence" && ++quiet < (guardRef.current ? 8 : 4)) continue;
        setError(heard.error === "denied" ? "The microphone is blocked. Allow it in your browser, or type instead."
          : heard.error === "silence" ? "Nothing was heard, so the call ended." : "Voice input isn't working in this browser. Try Chrome, or type instead.");
        break;
      }
      quiet = 0; setCall("thinking");
      await send(tidy(heard.text));
      if (run.current !== mine) return;
    }
    onCall.current = false; setCall("off");
  }, [hangUp, send, setGuard]);

  /** Listens beside a real call, or plays an invented one, and raises the alarm when it turns into a scam. */
  const openGuard = async (sample: boolean) => {
    hangUp(); setReveal(false); setError(""); setTab("trap"); window.scrollTo(0, 0);
    ref.current = null; setCurrent(null);
    const mine = run.current, known = memory(casesRef.current);
    setGuard({ phase: "listen", demo: sample, startedAt: Date.now(), lines: [], interim: "", watch: CALM, trouble: "" });
    const here = () => run.current === mine && guardRef.current?.phase === "listen";
    const raise = (g: Guard) => { if (g.watch.level === "scam" && guardRef.current?.watch.level !== "scam") navigator.vibrate?.([400, 150, 400, 150, 400]); setGuard(g); };
    let asking = false, askedAt = 0, asked = 0;
    // The AI looks at the call too, at most every five seconds. It stops once the alarm is on.
    const ask = async () => {
      const g = guardRef.current;
      if (sample || !ai || asking || !here() || !g || g.watch.level === "scam" || g.lines.length === asked) return;
      const rest = askedAt + 5000 - Date.now();
      if (rest > 0) { setTimeout(ask, rest); return; }
      asking = true; askedAt = Date.now(); asked = g.lines.length;
      try {
        const res = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: g.lines.slice(-14).map((l) => l.slice(0, 600)) }) });
        if (res.ok && here()) { const o = (await res.json()) as Opinion, latest = guardRef.current!; raise({ ...latest, watch: agree(latest.watch, o) }); }
      } catch { /* the rules on the device carry on */ }
      asking = false; void ask();
    };
    const hear = (raw: string) => {
      const g = guardRef.current; if (!here() || !g) return;
      const lines = [...g.lines, tidy(raw)].slice(-60);
      raise({ ...g, lines, interim: "", watch: watch(lines, g.watch, known) });
      void ask();
    };
    if (!sample) {
      stopMic.current = listenLive(lang, { final: hear, interim: (t) => { if (here()) setGuard({ ...guardRef.current!, interim: t }); }, trouble: (t) => { if (here()) setGuard({ ...guardRef.current!, trouble: t }); } });
      return;
    }
    await wait(900);
    for (const line of SAMPLE_CALL[lang].before) {
      if (!here()) return;
      await play1(line, here); if (!here()) return;
      hear(line); await wait(900);
    }
  };
  /** Shows an invented caller's line word by word while it is spoken. */
  const play1 = async (line: string, on: () => boolean) => {
    const words = line.split(" ");
    const show = async () => { for (let i = 1; i <= words.length && on(); i++) { setGuard({ ...guardRef.current!, interim: words.slice(0, i).join(" ") }); await wait(170); } };
    await Promise.all([show(), speak(line, "caller")]);
  };

  const takeOver = async () => {
    const g = guardRef.current; if (!g || g.phase !== "listen") return;
    hangUp(); await idle();
    const mine = run.current, at = Date.now(), hello = PICK_UP[lang];
    const heard: Message[] = g.lines.slice(-20).map((t, i) => ({ id: uid(), from: "scammer", text: t.slice(0, 1000), at: at - (g.lines.length - i) * 10, heard: true }));
    const evidence = heard.reduce<Evidence[]>((all, m) => [...all, ...merge(all, extract(m))], []);
    save({ id: uid(), mode: g.demo ? "demo" : "real", call: true, title: g.watch.type || "Call Kamla took", startedAt: at, lang, messages: [...heard, { id: uid(), from: "kamla", text: hello, at }], evidence, strategy: null, log: [{ at, tool: "Call", text: "Kamla was handed the phone" }], closed: false });
    setGuard({ ...g, phase: "kamla", interim: "", startedAt: at });
    setCall("speaking"); await speak(hello);
    if (run.current !== mine) return;
    if (!g.demo) { void startCall(); return; }
    onCall.current = true;
    for (const line of SAMPLE_CALL[lang].after) {
      const on = () => run.current === mine;
      setCall("listening"); await wait(500); if (!on()) return;
      await play1(line, on); if (!on()) return;
      setGuard({ ...guardRef.current!, interim: "" }); setCall("thinking");
      await send(line); if (!on()) return;
      await wait(600);
    }
    if (run.current === mine) finish("The caller gave up and left");
  };
  const leaveGuard = () => { hangUp(); setGuard(null); };

  const open = (c: Case, to: Tab) => { hangUp(); setGuard(null); ref.current = c; setCurrent(c); setReveal(false); setTab(to); window.scrollTo(0, 0); };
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
        <button className="brand" onClick={() => { hangUp(); setGuard(null); ref.current = null; setCurrent(null); setReveal(false); setTab("trap"); }}>Phas Gaya</button>
        <nav aria-label="Main">
          {([["trap", "Home"], ["help", "Money lost"], ["file", "Cases"], ["network", "Network"], ["learned", "Learned"]] as [Tab, string][]).map(([k, label]) => (
            <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => { if (k === "help") return help(null); if (guard && k !== "trap") leaveGuard(); setTab(k); }}>{label}</button>
          ))}
        </nav>
      </header>
      {tab === "trap" && (guard
        ? <Call g={guard} c={current} call={call} error={error} onTakeOver={takeOver} onLeave={leaveGuard} onEnd={() => finish("Ended by you")} onResume={() => void startCall()} onRetry={() => void openGuard(false)}
            onLost={() => help({ key: String(Date.now()), story: `On a phone call I heard: "${guard.lines.join(" ").slice(0, 600)}"`, to: "" })} />
        : current
        ? <Live c={current} lessons={lessons(cases, current)} onConfirm={(yes) => confirmCase(current.id, yes)} busy={busy} error={error} sound={sound} call={call} demo={demo} reveal={reveal}
            onSend={send} onSound={setSpeaking} onCall={startCall} onHangUp={hangUp} onEnd={() => finish("Ended by you")}
            onAgain={() => start(current.mode === "real" ? "real" : "practice")} onFile={() => { setReveal(false); setTab("file"); }} onNetwork={() => { setReveal(false); setTab("network"); }} onCloseReveal={() => setReveal(false)} />
        : <Home onListen={() => void openGuard(false)} onSample={() => void openGuard(true)} ai={ai} lang={lang} onLang={setLang} shared={shared} memory={mem} onRemember={remember} onStart={() => start("practice")} onPlay={play} onHandOver={handOver} onLost={help} scenarios={SCENARIOS} />)}
      {tab === "help" && <Rescue key={prefill?.key ?? "blank"} prefill={prefill} />}
      {tab === "file" && <CaseFile c={current?.messages.length ? current : null} cases={real} onOpen={(c) => open(c, "file")} onStart={() => start("practice")} onLost={help} onClear={removeAll} />}
      {tab === "learned" && <Learned cases={real} onConfirm={confirmCase} onStart={() => start("practice")} />}
      {tab === "network" && <NetworkMap genuine={genuine.length > 0} cases={genuine.length ? genuine.map(toNet) : [...real.map(toNet), ...SAMPLE_CASES]} currentId={current?.id} />}
    </>
  );
}
