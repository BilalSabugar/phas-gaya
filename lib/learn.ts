import { extract } from "./evidence";
import { roman } from "./speech";
import { SCENARIOS } from "./scenarios";
import { LINKING, type Case, type EvidenceKind, type Lessons, type Move, type Phase } from "./types";

/** Everything here is worked out from saved cases, so deleting a case also deletes what it taught. */

export const MOVE_LABEL: Record<Move, string> = {
  claim: "Claims to be official", reward: "Dangles a reward", threat: "Makes a threat", rush: "Rushes the victim", secret: "Demands secrecy",
  money: "Asks for money", payto: "Gives a place to pay", code: "Asks for a code", app: "Pushes an app", link: "Sends a link", doubt: "Gets suspicious or angry", leave: "Gives up",
};
const MOVES: [Move, RegExp][] = [
  ["leave", /\b(?:bye|goodbye|ending the call|hang(?:ing)? up|rakh raha|rakh rahi)\b/i],
  ["doubt", /\b(?:record(?:ing)?|mazaak|wast(?:e|ing)|kaun ho|who are you|robot|jaan ?boojh|taking so long|itna time|stupid|pagal|are you (?:a )?(?:bot|ai|real))\b/i],
  ["code", /\b(?:otp|pin|cvv|password|digit code)\b|ओटीपी/i],
  ["app", /\b(?:any ?desk|team ?viewer|quick ?support|rust ?desk|\.apk|install|download)\b/i],
  ["money", /₹|\b(?:rs|rupees?|rupaye|pay|payment|paisa|paise|deposit|transfer|fee|charge|bhejo|bhejiye|bhej do)\b/i],
  ["threat", /\b(?:arrest|warrant|police|court|jail|block(?:ed)?|suspend(?:ed)?|disconnect(?:ed)?|(?:will be|be) (?:cut|closed|deleted|deducted)|unpaid|overdue|kaat|legal action|drugs?|fir)\b|गिरफ्तार/i],
  ["secret", /\b(?:don'?t|do not) tell\b|\bkisi ko (?:mat |na )?bata|\bphone mat kaat/i],
  ["reward", /\b(?:won|prize|lottery|reward|cashback|refund|bonus|profit|earn|returns?|loan approved|gift)\b/i],
  ["rush", /\b(?:turant|jaldi|abhi|immediately|urgent(?:ly)?|quickly|tonight|today only|right now|do it now|within \d+|only \d+ minutes?|\d+ ghante?)\b/i],
  ["claim", /\b(?:officer|inspector|head office|branch|department|customer care|manager|engineer|bank se|calling from|bol raha hoon)\b/i],
];

/** One message can do several things. */
export function movesOf(raw: string): Move[] {
  const text = roman(raw);
  const found = extract({ id: "", from: "scammer", text, at: 0 });
  const out: Move[] = [];
  if (found.some((e) => ["upi", "bank_account"].includes(e.kind))) out.push("payto");
  if (found.some((e) => e.kind === "link")) out.push("link");
  for (const [m, re] of MOVES) if (re.test(text)) out.push(m);
  return out;
}
/** The move that says most about where the script has got to. */
const ORDER: Move[] = ["leave", "payto", "code", "app", "doubt", "link", "money", "threat", "reward", "secret", "claim", "rush"];
const main = (text: string): Move | null => { const m = movesOf(text); return ORDER.find((o) => m.includes(o)) ?? null; };

export interface Profile { path: { move: Move; n: number }[]; counts: Partial<Record<Move, number>>; firstAsk: number | null; wonAfter: { reply: string; kinds: EvidenceKind[] }[]; messages: number }
export function profile(c: Pick<Case, "messages" | "evidence">): Profile {
  const p: Profile = { path: [], counts: {}, firstAsk: null, wonAfter: [], messages: 0 };
  c.messages.forEach((m, i) => {
    if (m.from !== "scammer") return;
    p.messages++;
    const moves = movesOf(m.text), top = main(m.text);
    for (const x of moves) p.counts[x] = (p.counts[x] ?? 0) + 1;
    if (top && p.path.at(-1)?.move !== top) p.path.push({ move: top, n: p.messages });
    if (p.firstAsk === null && moves.some((x) => ["money", "payto", "code"].includes(x))) p.firstAsk = p.messages;
    const before = c.messages[i - 1];
    const kinds = c.evidence.filter((e) => e.messageId === m.id && LINKING.includes(e.kind)).map((e) => e.kind);
    if (before?.from === "kamla" && kinds.length) p.wonAfter.push({ reply: before.text, kinds });
  });
  return p;
}

/** Real cases teach only once the person confirms them. Practice only ever teaches practice. */
export const pool = (cases: Case[], mode: Case["mode"]): Case[] =>
  mode === "real" ? cases.filter((c) => c.mode === "real" && c.confirmed) : cases.filter((c) => c.mode !== "real" && c.closed);

export interface Score { key: string; tries: number; won: number; kept: number }
/** Counts how the scammer reacted to each of Kamla's replies. */
export function scores(cases: Case[], by: "line" | "phase"): Score[] {
  const map = new Map<string, Score>();
  for (const c of cases) c.messages.forEach((m, i) => {
    if (m.from !== "kamla") return;
    const key = by === "line" ? m.text : m.phase;
    if (!key) return;
    const s = map.get(key) ?? { key, tries: 0, won: 0, kept: 0 };
    const next = c.messages[i + 1];
    s.tries++;
    if (next?.from === "scammer") {
      if (c.evidence.some((e) => e.messageId === next.id && LINKING.includes(e.kind))) s.won++;
      if (!movesOf(next.text).includes("leave")) s.kept++;
    }
    map.set(key, s);
  });
  return [...map.values()].sort((a, b) => value(b) - value(a));
}
/** Winning a detail matters most, staying on the line a little. One lucky result can't dominate. */
export const value = (s: { tries: number; won: number; kept: number }) => (s.won + 0.2 * s.kept + 0.6) / (s.tries + 2);

const recorded = SCENARIOS.map((s) => s.lines);
/** What usually comes after the scammer's latest move. */
export function expect(lines: string[], cases: Case[]): { move: Move; share: number; seen: number } | null {
  const now = [...lines].reverse().map(main).find(Boolean);
  if (!now || now === "leave") return null;
  const count = new Map<Move, number>(); let seen = 0;
  const walk = (ls: string[]) => {
    const seq = ls.map(main).filter((m): m is Move => Boolean(m));
    seq.forEach((m, i) => { const next = seq.slice(i + 1).find((x) => x !== m); if (m === now && next && seq[i + 1] === next) { count.set(next, (count.get(next) ?? 0) + 1); seen++; } });
  };
  recorded.forEach(walk);
  cases.forEach((c) => walk(c.messages.filter((m) => m.from === "scammer").map((m) => m.text)));
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? { move: top[0], share: top[1] / seen, seen } : null;
}

export function lessons(cases: Case[], self: Pick<Case, "id" | "mode" | "messages">): Lessons {
  const from = pool(cases.filter((c) => c.id !== self.id), self.mode);
  return {
    cases: from.length,
    lines: scores(from, "line").slice(0, 40).map((s) => ({ text: s.key, tries: s.tries, won: s.won, kept: s.kept })),
    phases: scores(from, "phase").map((s) => ({ phase: s.key as Phase, tries: s.tries, won: s.won, kept: s.kept })),
    next: expect(self.messages.filter((m) => m.from === "scammer").map((m) => m.text), from)?.move ?? null,
  };
}

/** A scammer may quote a genuine helpline or website, so those are never remembered as bad. */
const trusted = (kind: EvidenceKind, v: string) =>
  (kind === "phone" && /^(?:1800|1860|800\d{7}$)/.test(v)) || (kind === "link" && /(?:^|\.)(?:gov\.in|nic\.in|bank\.in|google\.com|whatsapp\.com|wa\.me|youtube\.com|t\.me|telegram\.org|amazon\.in|flipkart\.com)$/.test(v));

const shingles = (text: string): Set<string> => {
  const w = text.toLowerCase().replace(/https?:\/\/\S+|\S+@\S+|\b\S+\.[a-z]{2,}\b/g, " ").replace(/[\d₹][\d,.]*/g, "#").replace(/[^\p{L}\p{M}#\s]/gu, " ").split(/\s+/).filter(Boolean);
  const out = new Set<string>(); for (let i = 0; i + 1 < w.length; i++) out.add(`${w[i]} ${w[i + 1]}`);
  return out;
};
const overlap = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };

export interface Memory { ids: { kind: EvidenceKind; value: string; title: string; at: number }[]; scripts: { marks: Set<string>; title: string; at: number }[] }
export function memory(cases: Case[]): Memory {
  const m: Memory = { ids: [], scripts: [] };
  for (const c of pool(cases, "real")) {
    for (const e of c.evidence) if (LINKING.includes(e.kind) && !trusted(e.kind, e.value)) m.ids.push({ kind: e.kind, value: e.value, title: c.title, at: c.startedAt });
    for (const x of c.messages) if (x.from === "scammer") { const marks = shingles(x.text); if (marks.size >= 7) m.scripts.push({ marks, title: c.title, at: c.startedAt }); }
  }
  return m;
}
export function recall(text: string, m: Memory): { id?: Memory["ids"][number]; script?: { title: string; at: number; match: number } } {
  const found = extract({ id: "", from: "scammer", text, at: 0 });
  const id = m.ids.find((i) => found.some((e) => e.kind === i.kind && e.value === i.value));
  const marks = shingles(text);
  if (marks.size < 7) return { id };
  const best = m.scripts.map((s) => ({ title: s.title, at: s.at, match: overlap(marks, s.marks) })).sort((a, b) => b.match - a.match)[0];
  return { id, script: best && best.match >= 0.5 ? best : undefined };
}
