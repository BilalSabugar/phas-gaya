"use client";
import { useEffect, useRef, useState } from "react";
import { VERDICT_TEXT, check, judge, shareText, type Answers, type CheckResult } from "@/lib/check";
import type { Memory } from "@/lib/learn";
import type { Prefill } from "./Rescue";

const EXAMPLES = [
  ["Electricity cut", "Dear consumer, your electricity will be disconnected tonight at 9.30 pm because last month's bill was not updated. Contact our officer immediately on 5550166021"],
  ["Easy job", "Part time job! Like YouTube videos and earn Rs 3000 daily. No experience needed. Message us on Telegram now."],
  ["A real bank OTP", "482913 is your OTP for login to NetBanking. Do not share this OTP with anyone. The bank never calls for OTP."],
];

const QUESTIONS: [keyof Answers, string][] = [
  ["asks", "Does it want money, a code, your details, or for you to open a link or app?"],
  ["unknown", "Is it from a stranger, a new number, or someone you haven't confirmed?"],
  ["pressure", "Are you being rushed, scared, or told to keep quiet?"],
];
const NONE: Answers = { asks: null, unknown: null, pressure: null };

export default function Checker({ ai, shared, memory, onRemember, onHandOver, onLost }: { ai: boolean | null; shared: string; memory: Memory; onRemember: (t: string) => void; onHandOver: (t: string) => void; onLost: (p: Prefill | null) => void }) {
  const [text, setText] = useState("");
  const [done, setDone] = useState<{ text: string; r: CheckResult } | null>(null);
  const [ans, setAns] = useState<Answers>(NONE);
  const [kept, setKept] = useState(false);
  const [note, setNote] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const run = (t: string) => { if (!t.trim()) return; const c = check(t, memory); setText(t); setKept(false); setDone({ text: t, r: c }); setAns({ ...NONE, asks: c.asks ? true : null }); setNote(""); };
  useEffect(() => { if (shared) run(shared); }, [shared]);
  useEffect(() => { if (done) { result.current?.focus({ preventScroll: true }); result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, [done]);

  const paste = async () => { try { const t = await navigator.clipboard.readText(); if (t.trim()) run(t); else setNote("There is no text to paste. Copy the message first."); } catch { setNote("Your browser didn't allow pasting. Hold the box and choose Paste."); } };
  const warn = async (r: CheckResult) => {
    const t = shareText(r);
    try { if ("share" in navigator) await navigator.share({ text: t }); else { await (navigator as Navigator).clipboard.writeText(t); setNote("Warning copied. Paste it in your family group."); } } catch { /* cancelled */ }
  };
  const r = done?.r;
  const own = r?.verdict === "unclear" ? judge(ans) : null;
  const v = own ?? r?.verdict;
  const pay = r?.details.filter((d) => ["upi", "bank_account", "phone"].includes(d.kind)).map((d) => d.value).join(", ") ?? "";

  return (
    <div className="checker">
      <form onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <label htmlFor="msg">Paste the message, or type what the caller said</label>
        <textarea id="msg" rows={4} maxLength={5000} value={text} onChange={(e) => { setText(e.target.value); if (done) setDone(null); }} placeholder="Your account will be blocked today..." />
        <div className="row"><button className="btn red" disabled={!text.trim()}>Check it</button><button type="button" className="btn ghost" onClick={paste}>Paste and check</button></div>
      </form>
      {!done && <div className="egs"><span>Try one:</span>{EXAMPLES.map(([k, v]) => <button key={k} className="link" onClick={() => run(v)}>{k}</button>)}</div>}
      <p className="small">Checked on your device. The message isn&apos;t sent anywhere.</p>
      {note && <p role="status" className="note">{note}</p>}
      {r && (
        <div className={`verdict ${v}`} ref={result} tabIndex={-1} role="region" aria-label="Result">
          {v === "scam" && <span className="stamp" aria-hidden="true">Scam</span>}
          <h2 aria-live="polite">{own === "scam" ? "Treat this as a scam" : own === "unclear" ? "This looks ordinary" : VERDICT_TEXT[v!].title}</h2>
          <p className="lead">{r.blackmail ? "Don't pay and don't reply. Save the messages, block them, and tell someone you trust." : own === "scam" ? "Someone you can't confirm wants something from you. Don't do it. Contact the person or company yourself, using a number you already have." : own === "unclear" ? "It isn't asking you for anything. If that changes, check again." : VERDICT_TEXT[v!].lead}</p>
          {r.verdict === "unclear" && <div className="qs">{QUESTIONS.map(([k, q]) => <fieldset key={k}><legend>{q}</legend>{([["Yes", true], ["No", false]] as [string, boolean][]).map(([l, b]) => <label key={l}><input type="radio" name={`q-${k}`} checked={ans[k] === b} onChange={() => setAns({ ...ans, [k]: b })} /><span>{l}</span></label>)}</fieldset>)}</div>}
          {r.signals.length > 0 && <ul>{r.signals.slice(0, 5).map((s) => <li key={s.id}><b>{s.title}</b><span>{s.why}</span>{s.quote && <q>{s.quote}</q>}</li>)}</ul>}
          <div className="row">
            {v !== "unclear" && !r.blackmail && <button className="btn yellow" onClick={() => onHandOver(done.text.slice(0, 1000))}>Let Kamla deal with them</button>}
            {r.verdict !== "unclear" && <button className="btn ghost" onClick={() => warn(r)}>Warn my family</button>}
            <button className="btn ghost" disabled={kept} onClick={() => { onRemember(done.text); setKept(true); }}>{kept ? "Remembered" : "Remember this scam"}</button>
            <button className="btn ghost" onClick={() => onLost({ key: String(Date.now()), story: `I received this message: "${done.text.slice(0, 600)}"`, to: pay })}>I already paid</button>
          </div>
          {kept && <p role="status"><b>Learned.</b> If this script, number or link comes back, it will be flagged straight away. You can undo this under Learned.</p>}
          {ai && v !== "unclear" && !r.blackmail && <p className="small">If you hand this to Kamla, the conversation goes to Google Gemini, which writes her replies. Google may use it to improve its products, so take out your own name, number and account details first.</p>}
          <p className="small">{r.verdict === "unclear" ? "The word check only knows common scams and misses many new ones, so trust the questions more." : <>Nothing lost? Report the sender on <a href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noreferrer">Sanchar Saathi</a>. </>}{pay && <> You can look up the number or UPI ID under Check Suspect on <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>. A clean result there isn&apos;t proof either.</>}</p>
        </div>
      )}
    </div>
  );
}
