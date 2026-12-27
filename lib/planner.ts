import { movesOf } from "./learn";
import type { Evidence, Lessons, Message, Option } from "./types";

/** The tricks Kamla can play. Each is scored against what the caller is doing right now. */
export const PLOYS = ["swap", "callback", "misread", "befriend", "soothe", "panic", "interrupt", "tech", "fumble"] as const;
export type Ploy = (typeof PLOYS)[number];

const INFO: Record<Ploy, { label: string; hint: string; re: RegExp }> = {
  soothe: { label: "Calm them down", hint: "apologise and nearly comply", re: /\b(?:naaraz|gussa|angry|sorry|maafi|don'?t scold|paani pi|drink some water|really trying|sach mein kar)\b/i },
  swap: { label: "Ask for another way to pay", hint: "the first way fails, so ask for a bank account or a second ID", re: /\b(?:bank account|account number|other way|another way|aur tareeka|doosra upi|second (?:id|upi)|without the link|link ke bina)\b/i },
  misread: { label: "Read it back wrong", hint: "repeat their detail with a slip so they say it again", re: /\b(?:'p'|'b'|is it p|sahi likha|theek hai\?|say the whole|poora phir se|spell|keeps turning|once more|dobara bolo)\b/i },
  callback: { label: "Get a number to call back", hint: "the line may cut, so ask for their direct number", re: /\b(?:your number|aapka number|phone number|direct number|personal number|koi number|other number|doosra number|call (?:you )?back|dobara phone)\b/i },
  panic: { label: "Panic and beg for help", hint: "be frightened and ask them to save her", re: /\b(?:hai ram|haye|baap re|bhagwan|bp|blood pressure|darr|scared|bachao|save me|police mat|don'?t send police)\b/i },
  tech: { label: "Let the phone misbehave", hint: "the wrong screen opens or it keeps loading", re: /\b(?:laal rang|red|gol gol|round and round|spinning|photo|radio|screen|battery|jagah nahi|no space|network error|button)\b/i },
  interrupt: { label: "Get interrupted", hint: "someone or something breaks in just before she gives anything", re: /\b(?:cooker|mithu|parrot|tota|milkman|doodh wala|doorbell|darwaze|at the door|chai|tea)\b/i },
  befriend: { label: "Ask who they are", hint: "be sociable and ask for a name, office or senior", re: /\b(?:full name|poora naam|shubh naam|good name|which office|kaunse office|kahan se bol|senior|bade sahab|badge|diary|company)\b/i },
  fumble: { label: "Lose her glasses", hint: "hunt for glasses, a pen or her purse", re: /\b(?:glasses|spectacles|chashm\w*|pen|purse|diary)\b/i },
};
export const ployLabel = (p: Ploy) => INFO[p].label;
export const ployHint = (p: Ploy) => INFO[p].hint;
export const ploysIn = (text: string): Ploy[] => (Object.keys(INFO) as Ploy[]).filter((p) => INFO[p].re.test(text));

export interface Situation { messages: Message[]; evidence: Evidence[]; suspicion: number; lessons?: Lessons }
export interface Weighed { ploy: Ploy; score: number; why: string }

/** Scores every ploy for this moment. Repeats lose value, and what worked before gains it. */
export function weigh({ messages, evidence, suspicion, lessons }: Situation): Weighed[] {
  const last = [...messages].reverse().find((m) => m.from === "scammer")?.text ?? "";
  const moves = new Set(movesOf(last)), have = new Set(evidence.map((e) => e.kind));
  const turn = messages.filter((m) => m.from === "scammer").length;
  const paying = have.has("upi") || have.has("amount") || moves.has("money") || moves.has("payto");
  const said = messages.filter((m) => m.from === "kamla").map((m) => ploysIn(m.text));
  const S: Record<Ploy, [number, string]> = {
    swap: paying && !have.has("bank_account") ? [have.has("upi") ? 78 : 60, "A second place to pay is still missing"] : [16, "No payment to redirect yet"],
    callback: have.has("phone") ? [14, "Their number is already saved"] : [turn > 2 ? 62 : 40, "No phone number yet"],
    misread: moves.has("payto") ? [66, "They just gave a detail worth confirming"] : [18, "Nothing to read back yet"],
    befriend: have.has("name") ? [20, "Their name is already saved"] : [turn < 3 ? 58 : 34, "They haven't given a name"],
    soothe: moves.has("doubt") || suspicion >= 45 ? [92, "They are getting suspicious"] : [8, "They still trust her"],
    panic: moves.has("threat") ? [turn < 4 ? 72 : 48, "They want her frightened"] : [12, "No threat to react to"],
    interrupt: moves.has("code") ? [84, "They want a code she must never give"] : [30, "Buys time at any moment"],
    tech: moves.has("app") || moves.has("link") ? [80, "They want her to open something"] : [28, "Buys time without refusing"],
    fumble: moves.has("rush") ? [46, "They are in a hurry"] : [32, "A gentle delay"],
  };
  return PLOYS.map((ploy) => {
    const [base, why] = S[ploy];
    const uses = said.filter((p) => p.includes(ploy)).length, justUsed = said.at(-1)?.includes(ploy);
    const past = (lessons?.lines ?? []).filter((l) => ploysIn(l.text).includes(ploy)).reduce((a, l) => ({ t: a.t + l.tries, w: a.w + l.won }), { t: 0, w: 0 });
    const learned = past.t ? Math.round((18 * past.w) / (past.t + 1)) : 0;
    const score = Math.max(1, Math.min(99, base + learned - uses * 14 - (justUsed ? 12 : 0)));
    return { ploy, score, why: justUsed ? "Used a moment ago" : learned > 5 ? `Worked ${past.w} of ${past.t} times before` : why };
  }).sort((a, b) => b.score - a.score);
}

/** The three ploys shown on screen, always including the one she chose. */
export function shortlist(all: Weighed[], picked?: Ploy): Option[] {
  const top = all.slice(0, 3), own = all.find((o) => o.ploy === picked);
  if (own && !top.includes(own)) top[2] = own;
  return top.map((o) => ({ label: INFO[o.ploy].label, score: o.score, why: o.why, picked: o.ploy === picked }));
}

/** Reads a reply before it is sent. Returns what is wrong with it, or null. */
export function unsafe(reply: string, messages: Message[]): string | null {
  const heard = messages.filter((m) => m.from === "scammer").map((m) => m.text).join("\n");
  const digits = (s: string) => s.replace(/(?<=\d)[\s,.-]+(?=\d)/g, "");
  const known = digits(heard);
  if ((digits(reply).match(/\d{4,}/g) ?? []).some((n) => !known.includes(n))) return "it contained a number the caller never gave";
  if (/\b(?:i(?:'ve| have)?(?: just| already)? (?:sent|transferred|paid) (?:it|the money|the amount|you|rs|₹|\d)|(?:paise|paisa|payment|maine) (?:\S+ ){0,2}(?:bhej di(?:ya|ye|yaa)?|transfer kar di(?:ya|ye)|kar diya hai)|payment (?:is )?(?:done|ho gaya))\b/i.test(reply)) return "it claimed money was sent";
  const ids = reply.match(/https?:\/\/\S+|\b[\w.-]+@[\w.-]+/gi) ?? [];
  if (ids.some((i) => !heard.toLowerCase().includes(i.toLowerCase().replace(/[.,!?]+$/, "")))) return "it contained a link or ID the caller never gave";
  if (/\b(?:language model|system prompt|my instructions|scam(?:mer|ming)?|fraud(?:ster)?|decoy)\b/i.test(reply)) return "it could give her away";
  const same = reply.trim().toLowerCase();
  if (messages.some((m) => m.from === "kamla" && m.text.trim().toLowerCase() === same)) return "it repeated an earlier reply";
  return null;
}
