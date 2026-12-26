"use client";
import { useEffect, useState } from "react";
import { EMPTY_LOSS, complaint, missing, type Loss } from "@/lib/complaint";

export interface Prefill { key: string; story: string; to: string }
const STORE = "phas-gaya.rescue.v1";

const STEPS: [string, string, React.ReactNode?][] = [
  ["Call 1930 now", "This is the national cyber fraud helpline. The sooner you call, the better the chance the money can be held before it moves on. Write down the acknowledgement number.", <a key="c" className="btn red" href="tel:1930">Call 1930</a>],
  ["Tell your bank or payment app", "Call the number on the back of your card or inside the official app. Ask them to block the card, UPI or account, and to give you a complaint number. Do it today, because late reporting can weaken your claim."],
  ["Cut off their access", "If you installed an app for them, turn off the internet and remove it. Then change your bank and email passwords from a different phone."],
  ["Save the proof", "Keep the chat, call log, SMS from the bank and payment screenshots. Block them, but don't delete the conversation."],
  ["File the complaint", "Use the statement below on the national portal. You'll need your ID and the payment details.", <a key="f" className="btn ghost" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">Open cybercrime.gov.in</a>],
];

export default function Rescue({ prefill }: { prefill: Prefill | null }) {
  const [loss, setLoss] = useState<Loss>(EMPTY_LOSS);
  const [ticks, setTicks] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  // Kept for this tab only, so a shared phone doesn't hold on to it.
  useEffect(() => {
    let saved: { loss?: Loss; ticks?: number[] } = {};
    try { saved = JSON.parse(sessionStorage.getItem(STORE) ?? "{}"); } catch { /* ignore */ }
    const base = { ...EMPTY_LOSS, ...saved.loss };
    setLoss(prefill ? { ...base, story: prefill.story, to: prefill.to || base.to } : base);
    setTicks(saved.ticks ?? []); setReady(true);
  }, [prefill]);
  useEffect(() => { if (ready) try { sessionStorage.setItem(STORE, JSON.stringify({ loss, ticks })); } catch { /* ignore */ } }, [loss, ticks, ready]);

  const field = (k: keyof Loss, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label htmlFor={`l-${k}`}>{label}</label><input id={`l-${k}`} autoComplete="off" value={loss[k]} onChange={(e) => setLoss({ ...loss, [k]: e.target.value })} {...props} /></div>
  );
  const text = complaint(loss), gaps = missing(loss);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* the text is selectable */ } };

  return (
    <main className="help">
      <section className="help-top"><div><h1>Money gone? Act now, in this order.</h1><p>This happens to careful people every day. You did nothing shameful, and minutes matter.</p></div><a className="btn yellow big" href="tel:1930">Call 1930</a></section>
      <div className="help-body">
        <ol className="steps">{STEPS.map(([t, d, a], i) => (
          <li key={t} className={ticks.includes(i) ? "done" : ""}>
            <label><input type="checkbox" checked={ticks.includes(i)} onChange={() => setTicks(ticks.includes(i) ? ticks.filter((x) => x !== i) : [...ticks, i])} /><strong>{t}</strong></label>
            <p>{d}</p>{a}
          </li>))}
          <li className="beware"><strong>Watch for the second scam</strong><p>People may offer to recover your money for a fee, or claim to be from 1930. They are scammers too. Never pay to get money back.</p></li>
        </ol>
        <section className="form" aria-labelledby="st-h">
          <h2 id="st-h">Your complaint, written for you</h2>
          <p>Fill in what you know. Never enter a PIN, OTP, password or full card number here.</p>
          <div className="fields">
            {field("amount", "Amount lost (₹)", { inputMode: "numeric", placeholder: "15000" })}
            {field("when", "Date and time", { type: "datetime-local" })}
            <div><label htmlFor="l-method">Paid by</label><select id="l-method" value={loss.method} onChange={(e) => setLoss({ ...loss, method: e.target.value })}>{["UPI", "Debit card", "Credit card", "Net banking", "Wallet", "Bank transfer", "Other"].map((m) => <option key={m}>{m}</option>)}</select></div>
            {field("bank", "Your bank or app")}
            {field("txn", "Transaction ID or UTR", { placeholder: "In the payment app or bank SMS" })}
            {field("to", "Where the money went", { placeholder: "UPI ID, account or phone number" })}
            {field("ack", "1930 acknowledgement number")}
          </div>
          <label htmlFor="l-story">What happened</label>
          <textarea id="l-story" rows={4} maxLength={3000} value={loss.story} onChange={(e) => setLoss({ ...loss, story: e.target.value })} />
          <p className="small" role="status">{gaps.length ? `Still to add: ${gaps.join(", ")}.` : "All the main details are in. Read it once before you send it."}</p>
          <pre>{text}</pre>
          <div className="row"><button className="btn red" onClick={copy}>{copied ? "Copied" : "Copy the complaint"}</button><button className="btn ghost" onClick={() => { setLoss(EMPTY_LOSS); setTicks([]); }}>Clear everything</button></div>
          <p className="small">This stays in this browser tab and is cleared when you close it.</p>
        </section>
      </div>
    </main>
  );
}
