"use client";
import { useMemo, useState } from "react";
import { rings } from "@/lib/network";
import { KIND_LABEL, type NetCase } from "@/lib/types";

const W = 1000, H = 680;
interface Node { id: string; type: "case" | "id"; label: string; x: number; y: number; vx: number; vy: number; mine: boolean; degree: number; group: number }

/** A small force layout. Same input always gives the same picture. */
function layout(cases: NetCase[]) {
  const nodes = new Map<string, Node>(); const edges: [Node, Node][] = [];
  const groups = rings(cases);
  const groupOf = (id: string) => groups.findIndex((g) => g.cases.some((c) => c.id === id));
  const loners = cases.filter((c) => groupOf(c.id) < 0).map((c) => c.id);
  const slot = (c: NetCase) => { const g = groupOf(c.id); return g >= 0 ? g : groups.length + loners.indexOf(c.id); };
  const slots = Math.max(1, groups.length + loners.length);
  // The largest ring takes the left side; the rest share a grid on the right.
  const lead = slots === 1 ? W : W * 0.44, rest = Math.max(1, slots - 1);
  const cols = rest < 3 ? 1 : rest < 9 ? 2 : 3, rows = Math.ceil(rest / cols);
  const box = (s: number) => {
    if (s === 0) return { x: 0, y: 0, w: lead, h: H };
    const w = (W - lead) / cols, h = H / rows, i = s - 1;
    return { x: lead + (i % cols) * w, y: Math.floor(i / cols) * h, w, h };
  };
  const home = (s: number) => { const b = box(s); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
  const add = (id: string, type: Node["type"], label: string, s: number, mine: boolean) => {
    let n = nodes.get(id);
    if (!n) { const a = nodes.size * 2.4, h = home(s); n = { id, type, label, x: h.x + Math.cos(a) * 60, y: h.y + Math.sin(a) * 60, vx: 0, vy: 0, mine, degree: 0, group: s }; nodes.set(id, n); }
    return n;
  };
  for (const c of cases) {
    const s = slot(c), a = add(c.id, "case", c.title, s, !c.sample);
    for (const i of c.ids) { const b = add(`${i.kind}:${i.value}`, "id", i.value, s, !c.sample); a.degree++; b.degree++; if (!c.sample) b.mine = true; edges.push([a, b]); }
  }
  const all = [...nodes.values()];
  for (let t = 0; t < 320; t++) {
    const cool = 1 - t / 340;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; const dx = a.x - b.x || 0.1, dy = (a.y - b.y || 0.1) * 1.5; const d2 = Math.max(120, dx * dx + dy * dy);
      const f = 5200 / d2 / Math.sqrt(d2); a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const [a, b] of edges) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - 120) * 0.03 / d; a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f; }
    for (const n of all) { const h = home(n.group); n.vx += (h.x - n.x) * 0.006; n.vy += (h.y - n.y) * 0.008; n.x += n.vx * cool; n.y += n.vy * cool; n.vx *= 0.72; n.vy *= 0.72; }
    // Labels sit under each shape, so keep every pair a label's width or height apart.
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], big = a.group === 0 && b.group === 0, gx = big ? 165 : 150, gy = big ? 84 : 50;
      const ox = gx - Math.abs(a.x - b.x), oy = gy - Math.abs(a.y - b.y);
      if (ox <= 0 || oy <= 0) continue;
      if (ox / gx < oy / gy) { const m = (ox / 2) * (a.x < b.x ? -1 : 1); a.x += m; b.x -= m; } else { const m = (oy / 2) * (a.y < b.y ? -1 : 1); a.y += m; b.y -= m; }
    }
    for (const n of all) { const b = box(n.group); n.x = Math.min(b.x + b.w - 86, Math.max(b.x + 86, n.x)); n.y = Math.min(b.y + b.h - 40, Math.max(b.y + 24, n.y)); }
  }
  return { all, edges, groups };
}

export default function NetworkMap({ cases, genuine, currentId }: { cases: NetCase[]; genuine: boolean; currentId?: string }) {
  const shown = useMemo(() => cases.filter((c) => c.ids.length), [cases]);
  const { all, edges, groups } = useMemo(() => layout(shown), [shown]);
  const [pick, setPick] = useState<string | null>(null);
  const near = useMemo(() => {
    const s = new Set<string>(); if (!pick) return s; s.add(pick);
    for (const [a, b] of edges) { if (a.id === pick) s.add(b.id); if (b.id === pick) s.add(a.id); }
    return s;
  }, [pick, edges]);
  const chosen = all.find((n) => n.id === pick);
  const mineCount = shown.filter((c) => !c.sample).length;
  const mineLinked = groups.filter((g) => g.cases.some((c) => !c.sample));
  const headline = mineLinked.length ? `Your caller connects to ${mineLinked[0].cases.length - 1} other case${mineLinked[0].cases.length === 2 ? "" : "s"}`
    : genuine ? "Your cases don't share any details yet"
    : `${groups.length} groups share the same numbers and accounts`;

  return (
    <main className="net">
      <div className="net-head"><h1>{headline}</h1>
        <p>One scam looks like bad luck. The same payment ID in three scams looks like an operation. {genuine ? "Only your real cases are shown here, never samples or practice runs." : `${mineCount ? "Your practice cases are in red." : "Try to scam Kamla and your case will join this map in red."} The other cases are invented samples.`}</p></div>
      {genuine && !groups.length ? <p>When two of your cases share a phone number, payment ID, account or link, they will be joined here.</p> : <div className="net-body">
        <div className="scroll map">
          <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Map of cases joined by shared details">
            {edges.map(([a, b], i) => <line key={i} pathLength={1} style={{ animationDelay: `${Math.min(i, 30) * 40}ms` }} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={b.degree > 1 ? "hot" : ""} opacity={pick && !(near.has(a.id) && near.has(b.id)) ? 0.15 : 1} />)}
            {all.map((n) => {
              const r = n.type === "case" ? 17 : 6 + n.degree * 3;
              return (
                <g key={n.id} transform={`translate(${n.x} ${n.y})`} className={`${n.type} ${n.mine ? "mine" : ""} ${n.id === currentId ? "now" : ""}`} opacity={pick && !near.has(n.id) ? 0.2 : 1}
                  tabIndex={0} role="button" aria-pressed={pick === n.id} aria-label={`${n.type === "case" ? "Case" : "Detail"}: ${n.label}`}
                  onClick={() => setPick(pick === n.id ? null : n.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick(pick === n.id ? null : n.id); } }}>
                  {n.type === "id" && n.degree > 1 && <circle className="ripple" r={r} />}
                  <circle r={22} fill="transparent" stroke="none" />
                  {n.type === "case" ? <rect x={-r} y={-r * 0.75} width={r * 2} height={r * 1.5} rx={4} /> : <circle r={r} />}
                  <text y={r + 13}>{n.label}</text>
                </g>);
            })}
          </svg>
        </div>
        <aside>
          {chosen ? <><h2>{chosen.label}</h2><p>{chosen.type === "case" ? `Details in this case: ${chosen.degree}` : `Appears in ${chosen.degree} case${chosen.degree === 1 ? "" : "s"}`}</p>
            <ul>{all.filter((n) => near.has(n.id) && n.id !== chosen.id).map((n) => <li key={n.id}>{n.label}</li>)}</ul><button className="link" onClick={() => setPick(null)}>Show everything</button></>
            : <><h2>{groups.length ? "Most connected" : "Nothing linked yet"}</h2><ul className="rings">{groups.slice(0, 4).map((g) => <li key={g.cases[0].id}><b>{g.cases.length} cases</b>{g.shared.slice(0, 2).map((s) => <button key={s.value} onClick={() => setPick(`${s.kind}:${s.value}`)}>{KIND_LABEL[s.kind]} {s.value}</button>)}</li>)}</ul></>}
        </aside>
      </div>}
    </main>
  );
}
