import { roman } from "./speech";
import type { Evidence, EvidenceKind, Message } from "./types";

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, "");

export function hostOf(raw: string): string {
  const withScheme = /^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`;
  try { return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
}

/** One spelling per identifier, so the same number typed two ways still links. */
export function canonical(kind: EvidenceKind, value: string): string {
  const v = value.trim();
  switch (kind) {
    case "phone": return v.replace(/\D/g, "").slice(-10);
    case "bank_account": return v.replace(/\D/g, "");
    case "upi": case "email": return v.toLowerCase().replace(/[.,;]+$/, "");
    case "ifsc": return v.toUpperCase();
    case "link": return hostOf(v.replace(/[.,;)]+$/, ""));
    default: return v.slice(0, 80);
  }
}

export function validFormat(kind: EvidenceKind, value: string): boolean {
  switch (kind) {
    case "phone": return /^\d{10}$/.test(value);
    case "bank_account": return /^\d{9,18}$/.test(value);
    case "upi": return /^[a-z0-9._-]{2,}@[a-z][a-z0-9]+$/.test(value);
    case "email": return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(value);
    case "ifsc": return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value);
    case "link": return /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(value);
    default: return value.length > 0;
  }
}

/** The scammer must really have said it. This stops the model inventing evidence. */
export function groundedIn(kind: EvidenceKind, value: string, messages: Message[]): Message | null {
  const needle = squash(canonical(kind, value));
  if (!needle) return null;
  return messages.find((m) => m.from === "scammer" && (squash(spoken(m.text)).includes(needle) || squash(roman(m.text)).includes(needle))) ?? null;
}

/** Speech-to-text writes "@" as words. */
const spoken = (t: string) => t.replace(/\s+at the rate(?: of)?\s+/gi, "@");

export function extract(message: Message): Evidence[] {
  let text = roman(spoken(message.text));
  const out: Evidence[] = [];
  const add = (kind: EvidenceKind, raw: string) => {
    const value = canonical(kind, raw);
    if (validFormat(kind, value) && !out.some((e) => e.kind === kind && e.value === value))
      out.push({ kind, value, quote: message.text.slice(0, 280), messageId: message.id, by: "pattern" });
  };
  const take = (re: RegExp, kind: EvidenceKind) => {
    text = text.replace(re, (m) => { add(kind, m); return " | "; });
  };
  take(/\bhttps?:\/\/[^\s|]+/gi, "link");
  take(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi, "email");
  take(/[a-z0-9._-]{2,}@[a-z][a-z0-9]+/gi, "upi");
  take(/\b(?:[a-z0-9-]+\.)+(?:com|in|net|org|info|xyz|top|online|site|club|shop|link|app|io|co|cc|live|vip|example)\b(?:\/[^\s|]*)?/gi, "link");
  take(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, "ifsc");
  take(/(?:₹|\brs\.?|\binr)\s?\d[\d,]*(?:\s?(?:lakhs?|crores?|thousand|k)\b)?|\b\d[\d,]*\s?(?:rupees|rupaye|rupaiye|lakhs?|crores?)\b/gi, "amount");

  const digits = (run: string, offset: number, whole: string) => {
    const d = run.replace(/\D/g, "");
    const before = whole.slice(Math.max(0, offset - 28), offset);
    const accountTalk = /(account|a\/c|\bac\b|khata|acc)[^|]*$/i.test(before);
    if (/^(?:1800|1860)\d{6,7}$/.test(d)) return " | "; // toll-free helpline, not a private number
    if (accountTalk && d.length >= 9 && d.length <= 18) add("bank_account", d);
    else if (d.length === 10 || (d.length === 12 && d.startsWith("91")) || (d.length === 11 && d.startsWith("0"))) add("phone", d);
    else if (d.length >= 11 && d.length <= 18) add("bank_account", d);
    else return run;
    return " | ";
  };
  // Unbroken numbers first, then numbers spaced out by people or speech-to-text.
  text = text.replace(/\+?\d{9,18}/g, (m, o: number, w: string) => digits(m, o, w));
  text = text.replace(/\+?\d(?:[\s-]?\d){8,19}/g, (m, o: number, w: string) => digits(m, o, w));

  for (const m of text.matchAll(/\b(any\s?desk|team\s?viewer|quick\s?support|rust\s?desk|screen\s?share)\b/gi)) add("app", m[1]);
  return out;
}

export function merge(existing: Evidence[], incoming: Evidence[]): Evidence[] {
  return incoming.filter((e, i) =>
    !existing.some((x) => x.kind === e.kind && squash(x.value) === squash(e.value)) &&
    incoming.findIndex((x) => x.kind === e.kind && squash(x.value) === squash(e.value)) === i);
}

/** Reads the address only. The link is never opened. */
export function inspectLink(raw: string): { host: string; warnings: string[] } {
  const host = hostOf(raw);
  const w: string[] = [];
  if (!host) return { host: raw, warnings: ["not a readable web address"] };
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) w.push("uses a bare IP address");
  if (/^http:\/\//i.test(raw)) w.push("not encrypted (http)");
  if (host.includes("xn--")) w.push("uses look-alike characters");
  if (/\.(xyz|top|online|site|club|shop|live|vip|cc|info)$/.test(host)) w.push("ending often seen in throwaway sites");
  if (/(kyc|bank|refund|reward|verify|update|police|cbi|customs|bijli|courier|parcel|lottery)/.test(host) && !/\.(gov|bank)\.in$|\.bank$|\.gov$/.test(host))
    w.push("uses official-sounding words on an unofficial address");
  if ((host.match(/-/g) ?? []).length >= 2) w.push("several hyphens, typical of imitation sites");
  if (/^(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd)$/.test(host)) w.push("shortened link hides the real address");
  return { host, warnings: w };
}
