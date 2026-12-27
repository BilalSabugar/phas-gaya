import { check } from "./check";
import { MOVE_LABEL, movesOf, type Memory } from "./learn";
import type { Move } from "./types";

/** What a call looks like so far. "scam" sets off the alarm. */
export type Level = "calm" | "watch" | "scam";
export interface Trick { move: Move; line: string }
export interface Watch { danger: number; level: Level; type: string; why: string; tricks: Trick[]; blackmail: boolean; by: "rules" | "ai" }
export const CALM: Watch = { danger: 0, level: "calm", type: "", why: "", tricks: [], blackmail: false, by: "rules" };

const WEIGHT: Partial<Record<Move, number>> = { claim: 14, threat: 20, rush: 8, secret: 22, money: 14, payto: 16, code: 26, app: 22, reward: 12, link: 10 };
/** What we read each time. Long calls would otherwise add up harmless words. */
const recent = (lines: string[]) => lines.slice(-14).join(". ").slice(-1500);

/** Reads the call so far, on the device. Danger never drops during a call: scammers turn friendly again on purpose. */
export function watch(lines: string[], before: Watch = CALM, memory?: Memory): Watch {
  const tricks = [...before.tricks];
  for (const line of lines.slice(-14)) for (const move of movesOf(line)) if (WEIGHT[move] && !tricks.some((t) => t.move === move)) tricks.push({ move, line });
  const sum = tricks.reduce((n, t) => n + (WEIGHT[t.move] ?? 0), 0);
  const r = check(recent(lines), memory);
  // A threat to cut something off, followed by a demand, is the whole trick even when each line sounds mild.
  const demand = r.verdict === "careful" && r.signals.some((s) => s.weight >= 3) && tricks.some((t) => ["money", "payto", "code", "app"].includes(t.move));
  const scam = r.verdict === "scam" || demand;
  const danger = scam ? Math.min(99, 74 + Math.round(sum / 5)) : Math.min(58, r.verdict === "careful" ? Math.max(38, sum) : sum);
  const top = r.signals.find((s) => s.weight > 1);
  if (danger <= before.danger) return { ...before, tricks, blackmail: before.blackmail || r.blackmail };
  const level: Level = scam ? "scam" : danger >= 26 ? "watch" : "calm";
  if (before.level === "scam") return { ...before, danger, tricks, blackmail: before.blackmail || r.blackmail };
  return { danger, level, type: level === "calm" ? "" : r.verdict === "unclear" ? "" : r.type, why: top ? top.why : before.why, tricks, blackmail: before.blackmail || r.blackmail, by: "rules" };
}

/** The AI's reading of the same call. It can raise the alarm, never cancel it. */
export interface Opinion { verdict: "ordinary" | "unsure" | "scam"; type: string; why: string }
export function agree(w: Watch, o: Opinion): Watch {
  if (w.level === "scam" || o.verdict === "ordinary") return w;
  if (o.verdict === "unsure") return w.level === "calm" ? { ...w, level: "watch", danger: Math.max(w.danger, 35), why: o.why, by: "ai" } : w;
  return { ...w, level: "scam", danger: Math.max(w.danger, 82), type: o.type, why: o.why, by: "ai" };
}
export const trickLabel = (m: Move) => MOVE_LABEL[m];
