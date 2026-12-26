export interface Loss { story: string; amount: string; when: string; method: string; bank: string; txn: string; to: string; ack: string }
export const EMPTY_LOSS: Loss = { story: "", amount: "", when: "", method: "UPI", bank: "", txn: "", to: "", ack: "" };

export const missing = (l: Loss): string[] =>
  ([["amount", "amount"], ["when", "date and time"], ["bank", "your bank"], ["txn", "transaction ID"], ["to", "where the money went"], ["story", "what happened"]] as [keyof Loss, string][])
    .filter(([k]) => !l[k].trim()).map(([, label]) => label);

const when = (v: string) => { const d = new Date(v); return v && !Number.isNaN(+d) ? d.toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" }) : "[date and time]"; };

/** A plain statement the person can paste into the portal or an email to the bank. */
export function complaint(l: Loss): string {
  const or = (v: string, gap: string) => v.trim() || `[${gap}]`;
  return [
    "Subject: Online financial fraud, request to stop the transfer and investigate", "",
    `I was cheated of Rs ${or(l.amount.replace(/^(?:rs\.?|₹)\s*/i, ""), "amount")} on ${when(l.when)}.`, "",
    `Paid by: ${l.method}`, `My bank or payment app: ${or(l.bank, "bank or app")}`, `Transaction ID or UTR: ${or(l.txn, "transaction ID")}`, `Money went to: ${or(l.to, "UPI ID, account or phone number")}`,
    ...(l.ack.trim() ? [`1930 acknowledgement number: ${l.ack.trim()}`] : []), "",
    "What happened:", or(l.story, "describe the call or message, what they said, and what you did"), "",
    "I request that the money be held where possible, the receiving account be examined, and a complaint be registered. I have kept the messages, call records and payment screenshots.",
  ].join("\n");
}
