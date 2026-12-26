"use client";
import { useMemo } from "react";
import { MOVE_LABEL, memory, pool, profile, scores } from "@/lib/learn";
import { KIND_LABEL, type Case, type Move } from "@/lib/types";
import { dateTime } from "./format";

export default function Learned({ cases, onConfirm, onStart }: { cases: Case[]; onConfirm: (id: string, yes: boolean) => void; onStart: () => void }) {
  const real = useMemo(() => pool(cases, "real"), [cases]);
  const waiting = cases.filter((c) => c.mode === "real" && c.closed && c.confirmed === undefined);
  const practice = useMemo(() => pool(cases, "practice"), [cases]);
  const from = real.length ? real : practice;
  const mem = useMemo(() => memory(cases), [cases]);
  const ids = mem.ids.filter((x, i) => mem.ids.findIndex((y) => y.kind === x.kind && y.value === x.value) === i);
  const lines = useMemo(() => scores(from, "line").filter((s) => s.won > 0).slice(0, 5), [from]);
  const profiles = useMemo(() => from.map(profile), [from]);
  const moves = (Object.keys(MOVE_LABEL) as Move[]).map((m) => ({ m, n: profiles.filter((p) => p.counts[m]).length })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const asks = profiles.map((p) => p.firstAsk).filter((n): n is number => n !== null).sort((a, b) => a - b);
  const typical = asks.length ? asks[Math.floor((asks.length - 1) / 2)] : null;
  const chats = from.filter((c) => c.messages.some((m) => m.from === "kamla"));

  return (
    <main className="learn">
      <section className="learn-top"><h1>{from.length ? `Learned from ${from.length} ${real.length ? "confirmed scam" : "practice run"}${from.length > 1 ? "s" : ""}` : "Every scammer teaches her something"}</h1>
        <p>Kamla studies what each scammer says and how they react. The checker then spots repeats, and she reuses the replies that worked.{!real.length && practice.length > 0 && " Practice runs improve her practice replies only. They never affect the checker."}</p></section>

      {waiting.length > 0 && <section className="confirm"><h2>Were these really scams?</h2><p>She only learns from cases you confirm, so a mistake can&apos;t teach her the wrong thing.</p>
        <ul>{waiting.map((c) => <li key={c.id}><div><b>{c.title}</b><span>{c.messages[0]?.text.slice(0, 140)}</span></div><div className="row"><button className="btn red" onClick={() => onConfirm(c.id, true)}>Yes, a scam</button><button className="btn ghost" onClick={() => onConfirm(c.id, false)}>No</button></div></li>)}</ul></section>}

      {!from.length ? <section className="learn-empty"><p>Nothing learned yet. Practise with her, or check a real message and choose <b>Remember this scam</b>.</p><button className="btn red" onClick={onStart}>Try to scam her</button></section> : (
        <div className="learn-grid">
          <section><h2>How they behave</h2>
            {typical !== null && <p>They usually ask for money or a code by <b>message {typical}</b>.</p>}
            {!moves.length && <p>No clear pattern yet. This fills in as she meets more scammers.</p>}
            <ul className="bars">{moves.map(({ m, n }) => <li key={m}><span>{MOVE_LABEL[m]}</span><b>{n} of {from.length}</b><i style={{ width: `${(n / from.length) * 100}%` }} /></li>)}</ul></section>
          <section><h2>What works on them</h2>
            {lines.length ? <ol className="wins">{lines.map((l) => <li key={l.key}><q>{l.key}</q><span>Won a new detail {l.won} of {l.tries} time{l.tries > 1 ? "s" : ""}</span></li>)}</ol>
              : <p>{chats.length ? "No reply has drawn out a payment detail or number yet." : "She learns this once she has chatted with a scammer."}</p>}
          </section>
          <section><h2>What the checker remembers</h2>
            {real.length ? <><p><b>{ids.length}</b> number{ids.length === 1 ? "" : "s"}, account{ids.length === 1 ? "" : "s"} and links, and <b>{mem.scripts.length}</b> message script{mem.scripts.length === 1 ? "" : "s"}. If one comes back, it is flagged at once.</p>
              <ul className="mem">{ids.slice(0, 12).map((i) => <li key={i.kind + i.value}><span>{KIND_LABEL[i.kind]}</span><b>{i.value}</b></li>)}</ul></>
              : <p>Nothing yet. Only real scams you confirm are added here.</p>}</section>
        </div>)}
      {real.length > 0 && <section className="learn-foot"><h2>Taught by</h2><ul>{real.map((c) => <li key={c.id}><span><b>{c.title}</b>, {dateTime(c.startedAt)}</span><button className="link" onClick={() => onConfirm(c.id, false)}>Forget this one</button></li>)}</ul></section>}
      <p className="learn-note">Everything learned is stored in this browser and comes only from your own cases. Delete a case and its lessons go too.</p>
    </main>
  );
}
