"use client";
import { useEffect, useMemo, useState } from "react";
import { inspectLink } from "@/lib/evidence";
import { comparable, matches } from "@/lib/network";
import { MOVE_LABEL, profile } from "@/lib/learn";
import { KIND_LABEL, LINKING, type Case } from "@/lib/types";
import { clock, dateTime, time } from "./format";
import type { Prefill } from "./Rescue";

const transcript = (c: Case) => c.messages.map((m) => `[${new Date(m.at).toISOString()}] ${m.heard ? "HEARD ON THE CALL" : m.from === "scammer" ? "CALLER" : "KAMLA (DECOY)"}: ${m.text}`).join("\n");

export default function CaseFile({ c, cases, onOpen, onStart, onLost, onClear }: { c: Case | null; cases: Case[]; onOpen: (c: Case) => void; onStart: () => void; onLost: (p: Prefill) => void; onClear: () => void }) {
  const [hash, setHash] = useState("");
  const text = useMemo(() => (c ? transcript(c) : ""), [c]);
  useEffect(() => {
    let stale = false; setHash("");
    if (text && crypto.subtle) crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then((d) => { if (!stale) setHash([...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("")); });
    return () => { stale = true; };
  }, [text]);

  if (!c) return (
    <main className="file"><div className="blank"><h1>No case open</h1><p>{cases.length ? "Pick a saved case below, or start a new one." : "Talk to Kamla first. Her case file is written as the conversation happens."}</p><button className="btn red" onClick={onStart}>Start a case</button></div>
      <Saved cases={cases} onOpen={onOpen} onClear={onClear} /></main>
  );

  const others = comparable(c, cases);
  const linked = c.evidence.filter((e) => LINKING.includes(e.kind)).flatMap((e) => matches(e.kind, e.value, others, c.id).map((m) => ({ e, m })));
  const start = c.messages[0].at, end = c.endedAt ?? c.messages.at(-1)!.at;
  const real = c.mode === "real";
  const act = profile(c);
  const payTo = c.evidence.filter((e) => ["upi", "bank_account", "phone"].includes(e.kind)).map((e) => `${KIND_LABEL[e.kind]} ${e.value}`).join(", ");
  const ref = `PG-${c.id.toUpperCase()}`;

  const download = () => {
    const body = [
      ...(real ? [] : ["PRACTICE CASE. NOT EVIDENCE. DO NOT SUBMIT.", ""]), `PHAS GAYA CASE FILE ${ref}`, `Suspected scam: ${c.title}`, `Started: ${new Date(start).toISOString()}`, `Duration: ${clock(end - start)}`,
      `Kamla is an invented character run by software${c.engine === "ai" ? " (AI)" : " (scripted rules)"}. The caller did not speak to a real person.`, "",
      "DETAILS GIVEN BY THE CALLER", ...(c.evidence.length ? c.evidence.map((e) => `- ${KIND_LABEL[e.kind]}: ${e.value}\n  Said: "${e.quote}"`) : ["- None"]), "",
      "LINKS TO OTHER CASES", ...(linked.length ? linked.map(({ e, m }) => `- ${KIND_LABEL[e.kind]} ${e.value} also in ${m.id} ${m.title}${m.sample ? " (SAMPLE DATA)" : ""}`) : ["- None"]), "",
      "TRANSCRIPT", text, "", `SHA-256 of transcript: ${hash || "not available"}`,
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/plain;charset=utf-8" }));
    a.download = `${ref}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <main className="file">
      <article className="paper">
        {!real && <p className="practice">Practice case. No real scammer was involved, so don&apos;t submit it as evidence.</p>}
        <header>
          <div><h1>{c.title}</h1><p>Case {ref}, {dateTime(start)}{c.closed ? "" : ", still open"}</p></div>
          <div className="row noprint"><button className="btn red" onClick={() => window.print()}>Print or save as PDF</button><button className="btn ghost" onClick={download}>Download text</button></div>
        </header>
        <div className="figures"><div><b>{clock(end - start)}</b><span>caller&apos;s time used</span></div><div><b>{c.evidence.length}</b><span>details captured</span></div><div><b>{new Set(linked.map((l) => l.m.id)).size}</b><span>linked cases</span></div></div>
        <h2>What the caller gave away</h2>
        {c.evidence.length ? <div className="scroll"><table><thead><tr><th>Detail</th><th>Value</th><th>Their exact words</th></tr></thead><tbody>
          {c.evidence.map((e) => { const w = e.kind === "link" ? inspectLink(e.value).warnings : []; return (
            <tr key={e.kind + e.value}><td>{KIND_LABEL[e.kind]}</td><td><b>{e.value}</b>{w.length > 0 && <small>{w.join(", ")}</small>}</td><td>&ldquo;{e.quote}&rdquo;</td></tr>); })}
        </tbody></table></div> : <p>The caller did not reveal any details.</p>}
        {act.path.length > 0 && <><h2>How the caller behaved</h2>
          <ol className="path">{act.path.map((s, i) => <li key={i}><b>{MOVE_LABEL[s.move]}</b><span>message {s.n}</span></li>)}</ol>
          {act.wonAfter.map((w, i) => <p key={i}>Gave up {w.kinds.map((k) => KIND_LABEL[k].replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())).join(" and ")} after Kamla said: &ldquo;{w.reply}&rdquo;</p>)}</>}
        <h2>Links to other cases</h2>
        {linked.length ? <ul>{linked.map(({ e, m }) => <li key={e.value + m.id}><b>{e.value}</b> also appears in {m.title}{m.sample ? " (sample data)" : ""}</li>)}</ul> : <p>None of these details appear in another saved case.</p>}
        <h2>Report it</h2>
        {real ? <><p>Phas Gaya does not file reports for you. If you lost money, call <a href="tel:1930">1930</a> first, then attach this file to a complaint at <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>. If they tried but got nothing, report the number on <a href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noreferrer">Sanchar Saathi</a>.</p>
          <button className="btn yellow noprint" onClick={() => onLost({ key: c.id, story: `I was contacted by someone running a suspected scam (${c.title}). Their first message was: "${c.messages[0].text}"`, to: payTo })}>I lost money, help me report it</button></> : <p>With a real case, this section explains where to report it.</p>}
        <h2>Full conversation</h2>
        <ol className="script">{c.messages.map((m) => <li key={m.id}><time>{time(m.at)}</time><b>{m.heard ? "Heard on call" : m.from === "scammer" ? "Caller" : "Kamla (decoy)"}</b><span>{m.text}</span></li>)}</ol>
        <p className="small">Kamla is an invented character run by software, using {c.engine === "ai" ? "live AI" : "scripted replies"} in this case. Details were pulled from the caller&apos;s own messages and may be false or belong to someone else, so treat them as leads and not proof.</p>
        {hash && <p className="small hash">Transcript fingerprint (SHA-256): {hash}. Any later change to the transcript changes this value.</p>}
      </article>
      <Saved cases={cases} current={c.id} onOpen={onOpen} onClear={onClear} />
    </main>
  );
}

function Saved({ cases, current, onOpen, onClear }: { cases: Case[]; current?: string; onOpen: (c: Case) => void; onClear: () => void }) {
  if (!cases.length) return null;
  return (
    <aside className="saved noprint"><h2>Your cases</h2>
      <ul>{cases.map((x) => <li key={x.id}><button aria-current={x.id === current || undefined} onClick={() => onOpen(x)}><b>{x.title}</b><span>{x.mode === "real" ? "Real" : "Practice"}, {dateTime(x.startedAt)}, {x.evidence.length} details</span></button></li>)}</ul>
      <p className="small">Saved only in this browser.</p><button className="link" onClick={onClear}>Delete all my cases</button>
    </aside>
  );
}
