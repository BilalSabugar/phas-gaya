export type Lang = "hinglish" | "english";
export type EvidenceKind =
  | "upi" | "phone" | "bank_account" | "ifsc" | "link" | "email"
  | "amount" | "name" | "organisation" | "reference" | "app";

/** Kinds that point at one specific operator, so they can link two cases. */
export const LINKING: EvidenceKind[] = ["upi", "phone", "bank_account", "link", "email"];

export const KIND_LABEL: Record<EvidenceKind, string> = {
  upi: "UPI ID", phone: "Phone number", bank_account: "Bank account", ifsc: "IFSC code",
  link: "Link", email: "Email", amount: "Amount demanded", name: "Name used",
  organisation: "Claimed organisation", reference: "Reference or ID", app: "App pushed",
};

export interface Message { id: string; from: "scammer" | "kamla"; text: string; at: number; /** Kamla's approach when she wrote this. */ phase?: Phase; /** Heard before Kamla took the call, so it may include the user's own words. */ heard?: boolean }
export interface Evidence {
  kind: EvidenceKind; value: string; quote: string; messageId: string; by: "pattern" | "agent";
}
export type Phase = "hook" | "stall" | "bait" | "extract" | "wind_down" | "stand_down";
export const PHASE_LABEL: Record<Phase, string> = {
  hook: "Play along", stall: "Waste time", bait: "Bait", extract: "Extract details",
  wind_down: "Wrap up", stand_down: "Stand down",
};
/** A ploy she weighed for this reply. */
export interface Option { label: string; score: number; why: string; picked: boolean }
export interface Strategy {
  phase: Phase; scamType: string; tactic: string; reason: string;
  /** How suspicious the scammer seems of Kamla, 0 to 100. */
  suspicion: number;
  options?: Option[];
}
export interface LogItem { at: number; tool: string; text: string }
export type Move = "claim" | "reward" | "threat" | "rush" | "secret" | "money" | "payto" | "code" | "app" | "link" | "doubt" | "leave";
/** What earlier cases taught, sent with each turn. Counts and Kamla's own lines only. */
export interface Lessons {
  cases: number; next: Move | null;
  lines: { text: string; tries: number; won: number; kept: number }[];
  phases: { phase: Phase; tries: number; won: number; kept: number }[];
}
/** Only 'real' cases came from an actual scammer. */
export type Mode = "real" | "practice" | "demo";
export interface Case {
  mode?: Mode;
  /** The person has said this really was a scam (true) or not (false). */
  confirmed?: boolean;
  id: string; title: string; startedAt: number; endedAt?: number; lang: Lang;
  messages: Message[]; evidence: Evidence[]; strategy: Strategy | null; log: LogItem[];
  closed: boolean; closeReason?: string; engine?: "ai" | "scripted"; /** Kamla spoke on a live call. */ call?: boolean; sample?: boolean;
}
export interface NetCase { id: string; title: string; sample?: boolean; ids: { kind: EvidenceKind; value: string }[] }

export type TurnEvent =
  | { type: "engine"; engine: "ai" | "scripted"; note?: string }
  | { type: "log"; item: LogItem }
  | { type: "evidence"; item: Evidence }
  | { type: "strategy"; strategy: Strategy }
  | { type: "reply"; text: string }
  | { type: "close"; reason: string };
