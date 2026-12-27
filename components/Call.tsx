"use client";
import { useEffect, useRef, useState } from "react";
import { trickLabel, type Watch } from "@/lib/guard";
import { KIND_LABEL, LINKING, type Case } from "@/lib/types";
import type { CallState } from "./App";
import { clock } from "./format";
import Kamla, { type Mood } from "./Kamla";

export interface Guard { phase: "listen" | "kamla"; demo: boolean; startedAt: number; lines: string[]; interim: string; watch: Watch; trouble: "" | "denied" | "failed" }

const HEAD = { calm: "Listening to the call", watch: "Be careful with this caller", scam: "This is a scam. Say nothing." };
const LEAD = { calm: "Keep them on speaker. I'll warn you the moment it turns into a scam.", watch: "Don't share or pay anything yet.", scam: "" };
const TURN: Record<CallState, string> = { off: "Kamla has paused", listening: "Kamla is listening to them", thinking: "Kamla is thinking", speaking: "Kamla is talking to them" };

export default function Call({ g, c, call, error, onTakeOver, onLeave, onEnd, onResume, onRetry, onLost }: {
  g: Guard; c: Case | null; call: CallState; error: string;
  onTakeOver: () => void; onLeave: () => void; onEnd: () => void; onResume: () => void; onRetry: () => void; onLost: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const feed = useRef<HTMLOListElement>(null);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" }); }, [g.lines.length, g.interim, c?.messages.length]);
  // A phone lying beside the call must not go to sleep.
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined, gone = false;
    (navigator as unknown as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {});
    return () => { gone = true; void lock?.release().catch(() => {}); };
  }, []);
  const w = g.watch;

  if (g.phase === "kamla" && c) {
    const spoken = [...c.messages].reverse().find((m) => m.from === "kamla");
    const mood: Mood = call === "speaking" ? "talking" : call === "thinking" ? "worried" : "sly";
    const leads = c.evidence.filter((e) => LINKING.includes(e.kind)).length;
    return (
      <main className="oncall">
        <section className="oncall-stage">
          <p className={`oncall-turn ${call}`} role="status"><i />{TURN[call]}</p>
          <p className="oncall-say" key={spoken?.id} aria-live="polite">{spoken?.text}</p>
          <Kamla mood={mood} />
          <div className="oncall-bar">
            {call === "off" && <button className="btn yellow" onClick={onResume}>Let her keep going</button>}
            <button className="btn red" onClick={onEnd}>End the call</button>
          </div>
        </section>
        <section className="oncall-side" aria-label="What Kamla is getting">
          <div className="figures"><div><b>{clock(now - g.startedAt)}</b><span>on the call</span></div><div><b>{leads}</b><span>traceable detail{leads === 1 ? "" : "s"}</span></div></div>
          <h2>They gave away</h2>
          {c.evidence.length ? <ul className="ev">{c.evidence.map((e) => <li key={e.kind + e.value} className={LINKING.includes(e.kind) ? "lead" : ""}><span>{KIND_LABEL[e.kind]}</span><b>{e.value}</b></li>)}</ul> : <p>Nothing yet. She is working on it.</p>}
          {c.strategy && <p className="oncall-plan"><b>Her plan:</b> {c.strategy.tactic}</p>}
          <h2>The call</h2>
          <ol className="oncall-feed" ref={feed}>
            {c.messages.map((m) => <li key={m.id} className={m.from}><b>{m.heard ? "Heard" : m.from === "kamla" ? "Kamla" : "Caller"}</b><span>{m.text}</span></li>)}
            {g.interim && <li className="scammer now"><b>Caller</b><span>{g.interim}</span></li>}
          </ol>
          {error && <p className="err" role="status">{error}</p>}
          <p className="small">{g.demo ? "Sample call. The caller and the numbers are invented. " : ""}Kamla&apos;s replies come from {c.engine === "ai" ? "the AI agent" : c.engine === "scripted" ? "scripted rules, not AI" : "the agent"}.</p>
        </section>
      </main>
    );
  }

  return (
    <main className={`guard ${w.level}`}>
      <section className="guard-main">
        <div className="gauge">
          <svg viewBox="0 0 200 200" aria-hidden="true"><path className="track" d="M46 170A88 88 0 1 1 154 170" pathLength={100} /><path className="fill" d="M46 170A88 88 0 1 1 154 170" pathLength={100} style={{ strokeDashoffset: 100 - w.danger }} /></svg>
          <div className="gauge-face"><Kamla mood={w.level === "scam" ? "sly" : w.level === "watch" ? "worried" : "calm"} /></div>
          <span className="sr" role="meter" aria-label="Danger" aria-valuemin={0} aria-valuemax={100} aria-valuenow={w.danger} />
        </div>
        <div className="guard-text" role={w.level === "scam" ? "alert" : "status"} key={w.level}>
          <h1>{HEAD[w.level]}</h1>
          <p>{w.level === "calm" ? LEAD.calm : w.why || LEAD[w.level]}</p>
        </div>
        {w.level === "scam" && <p className="guard-kind">{w.type}<span>{w.by === "ai" ? "Spotted by the AI" : "Spotted on your device"}</span></p>}
        <div className="guard-bar">
          {w.blackmail ? <p><b>Hang up now.</b> Don&apos;t pay and don&apos;t reply. Save any messages, tell someone you trust, and call 1930.</p>
            : <button className={`btn big ${w.level === "scam" ? "yellow" : "ghost"}`} onClick={onTakeOver}>Kamla, take the call</button>}
          <button className="btn ghost" onClick={onLeave}>{w.level === "scam" ? "I've hung up" : "Stop listening"}</button>
          {w.level === "scam" && <button className="btn ghost" onClick={onLost}>I already paid</button>}
        </div>
      </section>
      <section className="guard-heard" aria-label="What was heard">
        {g.trouble ? <div className="guard-trouble" role="alert"><b>{g.trouble === "denied" ? "The microphone is blocked." : "I can't hear the call."}</b><p>{g.trouble === "denied" ? "Allow the microphone for this page in your browser, then try again." : "Listening works best in Chrome on a computer, with a microphone and an internet connection."}</p><button className="btn yellow" onClick={onRetry}>Try again</button></div> : <>
          {w.tricks.length > 0 && <ul className="tricks">{w.tricks.map((t) => <li key={t.move}>{trickLabel(t.move)}</li>)}</ul>}
          <ol className="heard" ref={feed}>
            {g.lines.map((l, i) => <li key={i} className={w.tricks.some((t) => t.line === l) ? "hit" : ""}>{l}</li>)}
            {g.interim ? <li className="now">{g.interim}</li> : !g.lines.length && <li className="now">Waiting for them to speak...</li>}
          </ol></>}
        <p className="small">{g.demo ? "Sample call. The caller is invented and your microphone is off." : "Sound is never recorded. Only these words are kept, and only if Kamla takes the call."}</p>
      </section>
    </main>
  );
}
