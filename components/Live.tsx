"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MOVE_LABEL, profile } from "@/lib/learn";
import { KIND_LABEL, LINKING, PHASE_LABEL, type Case, type Lessons } from "@/lib/types";
import type { CallState } from "./App";
import { clock } from "./format";
import Kamla, { type Mood } from "./Kamla";
import { canListen, canSpeak } from "./voice";

const CALL_TEXT: Record<CallState, string> = { off: "", listening: "Listening to you", thinking: "Kamla is thinking", speaking: "Kamla is speaking" };

export default function Live(p: {
  c: Case; lessons: Lessons; onConfirm: (yes: boolean) => void; busy: boolean; error: string; sound: boolean; call: CallState; demo: boolean; reveal: boolean;
  onSend: (t: string) => Promise<string | null>; onSound: (on: boolean) => void; onCall: () => void; onHangUp: () => void;
  onEnd: () => void; onAgain: () => void; onFile: () => void; onNetwork: () => void; onCloseReveal: () => void;
}) {
  const { c } = p;
  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState("");
  const [voice, setVoice] = useState({ listen: false, speak: false, share: false });
  const chat = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => setVoice({ listen: canListen(), speak: canSpeak(), share: "share" in navigator }), []);
  useEffect(() => { if (c.closed) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [c.closed]);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight, behavior: "smooth" }); }, [c.messages.length, p.busy]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [c.log.length]);
  useEffect(() => { const d = dialog.current; if (!d) return; if (p.reveal && !d.open) d.showModal(); if (!p.reveal && d.open) d.close(); }, [p.reveal]);

  const first = c.messages[0]?.at;
  const wasted = first ? clock((c.endedAt ?? Math.max(now, first)) - first) : "0:00";
  const s = c.strategy;
  const real = c.mode === "real";
  const leads = c.evidence.filter((e) => LINKING.includes(e.kind)).length;
  const script = useMemo(() => profile(c).path.slice(-4), [c]);
  // Her face reacts: a sly look when a detail lands, then talking while her reply is new.
  const [flash, setFlash] = useState<Mood | null>(null);
  const seen = useRef({ id: c.id, ev: c.evidence.length, msg: c.messages.length });
  useEffect(() => {
    const was = seen.current, same = was.id === c.id;
    const got = same && c.evidence.length > was.ev, spoke = same && c.messages.length > was.msg && c.messages.at(-1)?.from === "kamla";
    seen.current = { id: c.id, ev: c.evidence.length, msg: c.messages.length };
    if (!same) setFlash(null); else if (spoke) setFlash("talking"); else if (got) setFlash("sly");
  }, [c.id, c.evidence.length, c.messages]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2800); return () => clearTimeout(t); }, [flash, c.messages.length]);
  const mood: Mood = c.closed ? (s?.phase === "stand_down" ? "calm" : "laughing") : p.call === "speaking" ? "talking" : flash ?? (p.busy || (s?.suspicion ?? 0) >= 45 ? "worried" : "calm");
  const thought = c.closed ? (s?.phase === "stand_down" ? "I have put the phone down." : "Phas gaya!") : p.busy && !flash ? "Hmm, let me think..." : s ? s.tactic : "Who is calling me now?";
  const submit = () => { if (!text.trim() || p.busy) return; void p.onSend(text); setText(""); };
  const copy = async (id: string, t: string) => { try { await navigator.clipboard.writeText(t); setCopied(id); setTimeout(() => setCopied(""), 1500); } catch { setCopied(""); } };

  return (
    <main className="live">
      <section className="phone" aria-label="Chat with Kamla">
        <div className="phone-top">
          <span className="avatar"><Kamla mood={mood} /></span>
          <div><strong>Kamla Aunty</strong><span>{p.busy ? "typing..." : c.closed ? "conversation over" : "online"}</span></div>
          {voice.speak && <button className="chip" aria-pressed={p.sound} onClick={() => p.onSound(!p.sound)}>{p.sound ? "Voice on" : "Voice off"}</button>}
        </div>
        <div className="chat" ref={chat} aria-live="polite">
          {real ? <p className="tip">Copy each reply below and send it to them. Paste what they answer. Stop whenever you like, and never send money, codes or your own details.</p>
            : !c.messages.length && <div className="empty"><p><strong>You are the scammer.</strong> Tell her the bank account is blocked. Say the police are coming. Ask for money.</p></div>}
          {c.messages.map((m) => (
            <div key={m.id} className={`msg ${m.from}`}>
              <p>{m.text}</p>
              {m.from === "kamla" && real && <div className="row"><button onClick={() => copy(m.id, m.text)}>{copied === m.id ? "Copied" : "Copy reply"}</button>{voice.share && <button onClick={() => navigator.share({ text: m.text }).catch(() => {})}>Send to app</button>}</div>}
            </div>
          ))}
          {p.busy && <div className="msg kamla dots" aria-label="Kamla is typing"><i /><i /><i /></div>}
        </div>
        {p.error && <p className="err" role="status">{p.error}</p>}
        {c.closed ? (
          <div className="bar"><button className="btn red" onClick={p.onAgain}>New caller</button><button className="btn ghost" onClick={p.onFile}>Open case file</button></div>
        ) : p.demo ? (
          <div className="bar"><span>Recorded caller, live Kamla</span><button className="btn ghost" onClick={p.onHangUp}>Take over as the scammer</button></div>
        ) : p.call !== "off" ? (
          <div className={`bar call ${p.call}`}><span className="pulse" /><span role="status">{CALL_TEXT[p.call]}</span><button className="btn red" onClick={p.onHangUp}>Hang up</button></div>
        ) : (
          <form className="bar" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <label htmlFor="say" className="sr">Message to Kamla</label>
            <textarea id="say" rows={1} maxLength={1000} placeholder={real ? "Paste what they said next" : "Say something a scammer would say"} value={text}
              onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
            <button className="btn red" disabled={p.busy || !text.trim()}>Send</button>
            {voice.listen && !real && <button type="button" className="btn ghost" onClick={p.onCall} disabled={p.busy}>Call her</button>}
          </form>
        )}
      </section>

      <section className="mind" aria-label="What the agent is doing">
        <div className="mind-head">
          <h2>Inside her head</h2>
          <span className="engine">{c.engine === "ai" ? "AI agent" : c.engine === "scripted" ? "Scripted mode" : "Waiting"}</span>
        </div>
        <div className={`stage ${p.busy ? "thinking" : ""}`}><Kamla mood={mood} /><div><p key={thought} className="thought">{thought}</p>
        <div className="figures">
          <div><b>{wasted}</b><span>of their time used</span></div>
          <div><b>{leads}</b><span>traceable detail{leads === 1 ? "" : "s"}</span></div>
        </div></div></div>
        <h3>Evidence captured</h3>
        {c.evidence.length ? <ul className="ev">{c.evidence.map((e) => <li key={e.kind + e.value} className={LINKING.includes(e.kind) ? "lead" : ""}><span>{KIND_LABEL[e.kind]}</span><b>{e.value}</b></li>)}</ul>
          : <p className="dim">Nothing yet. She is listening for payment IDs, numbers and links.</p>}
        <div className="plan">
          <p className="phase">{s ? PHASE_LABEL[s.phase] : "Waiting for the caller's first move"}</p>
          <p>{s ? s.reason : "She works out the scam, picks a tactic, and changes it as the caller reacts."}</p>
          {s?.options && <ol className="ploys" key={c.messages.length} aria-label="Ploys she weighed">{s.options.map((o) => <li key={o.label} className={o.picked ? "picked" : ""}><span><b>{o.label}</b>{o.picked && <em>chosen</em>}</span><i><u style={{ width: `${o.score}%` }} /></i><small>{o.why}</small></li>)}</ol>}
          <div className="meter"><span>Scammer&apos;s suspicion <b>{s?.suspicion ?? 0}%</b></span><div role="meter" aria-label="Scammer's suspicion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s?.suspicion ?? 0}><u className={(s?.suspicion ?? 0) >= 45 ? "hot" : ""} style={{ width: `${s?.suspicion ?? 0}%` }} /></div></div>
          {!c.closed && p.lessons.next && <p className="next">Likely next move: <b>{MOVE_LABEL[p.lessons.next].toLowerCase()}</b></p>}
        </div>
        {script.length > 0 && <><h3>The scammer&apos;s script so far</h3><ol className="script-path">{script.map((m) => <li key={`${m.n}${m.move}`}>{MOVE_LABEL[m.move]}</li>)}</ol></>}
        <h3>Actions</h3>
        {c.log.length ? <ol className="log" ref={log}>{c.log.map((l, i) => <li key={i}><b>{l.tool}</b> {l.text}</li>)}</ol> : <p className="dim">Each step she takes will be listed here.</p>}
        {!c.closed && c.messages.length > 0 && <button className="btn yellow" onClick={p.onEnd}>{real ? "Finish and close the case" : "Reveal and close the case"}</button>}
      </section>

      <dialog ref={dialog} className="reveal" onClose={p.onCloseReveal} aria-labelledby="rev-h">
        {p.reveal && c.strategy?.phase !== "stand_down" && <div className="petals" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 11) * 0.22}s`, animationDuration: `${2.6 + (i % 5) * 0.5}s` }} />)}</div>}
        <Kamla mood={c.strategy?.phase === "stand_down" ? "calm" : "laughing"} />
        <div>
          <h2 id="rev-h">{c.strategy?.phase === "stand_down" ? "Kamla has stopped here." : real ? "Phas gaya! Case closed." : c.engine === "ai" ? "Phas gaya! You were talking to an AI." : "Phas gaya! You were talking to a bot."}</h2>
          {c.strategy?.phase === "stand_down" ? <p>{c.closeReason}.</p> : <p>Kamla kept the caller busy for <b>{wasted}</b> and captured <b>{c.evidence.length} detail{c.evidence.length === 1 ? "" : "s"}</b>, {leads} of them traceable.{real ? " Block them now and report what you have." : " They got nothing."}</p>}
          {real && (c.confirmed === undefined ? <div className="ask"><b>Was this really a scam?</b><div className="row"><button className="btn yellow" onClick={() => p.onConfirm(true)}>Yes, learn from it</button><button className="btn ghost" onClick={() => p.onConfirm(false)}>No</button></div></div> : <p role="status">{c.confirmed ? "Learned. If they return, the checker will know them." : "Understood. Nothing was learned from this one."}</p>)}
          <div className="row"><button className="btn red" onClick={p.onFile}>See the case file</button><button className="btn ghost" onClick={p.onNetwork}>See the network</button></div>
          <button className="link" onClick={p.onAgain}>Start with a new caller</button>
        </div>
      </dialog>
    </main>
  );
}
