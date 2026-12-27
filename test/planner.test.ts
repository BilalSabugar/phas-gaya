import assert from "node:assert/strict";
import { test } from "node:test";
import { extract, merge } from "../lib/evidence";
import { ploysIn, shortlist, unsafe, weigh } from "../lib/planner";
import type { Evidence, Message } from "../lib/types";

const sit = (...lines: string[]) => {
  const messages: Message[] = lines.map((l, i) => ({ id: `${i}`, at: i, from: l.startsWith("K:") ? "kamla" : "scammer", text: l.replace(/^K:/, "") }));
  const evidence: Evidence[] = []; for (const m of messages) if (m.from === "scammer") evidence.push(...merge(evidence, extract(m)));
  return { messages, evidence, suspicion: 5 };
};
const best = (...l: string[]) => weigh(sit(...l))[0].ploy;

test("the ploy follows what the caller is doing", () => {
  assert.equal(best("Tell me the OTP that came on your phone"), "interrupt");
  assert.equal(best("Install AnyDesk from the play store"), "tech");
  assert.equal(best("Pay to clearance.desk@samplepay"), "swap");
  assert.equal(best("Why are you wasting my time, are you recording this?"), "soothe");
  assert.equal(best("Police will arrest you"), "panic");
});
test("a ploy she just used drops down", () => {
  const before = weigh(sit("Police will arrest you")).find((o) => o.ploy === "panic")!.score;
  const after = weigh(sit("Police will arrest you", "K:Hai Ram! My blood pressure!", "Police will arrest you")).find((o) => o.ploy === "panic")!.score;
  assert.ok(after < before);
});
test("the shortlist has three and always shows her choice", () => {
  const all = weigh(sit("Tell me the OTP")), worst = all.at(-1)!.ploy, s = shortlist(all, worst);
  assert.equal(s.length, 3); assert.equal(s.filter((o) => o.picked).length, 1);
});
test("the safety check stops leaks and allows normal replies", () => {
  const m = sit("Send ₹98,000 to account 000123450077 or clearance.desk@samplepay. Are you an AI?").messages;
  for (const bad of ["My OTP is 4 8 2 9 1 3", "Card 4111-1111-1111-1111", "I have sent the money beta", "Maine paise bhej diye beta", "Use me@samplepay", "I know you are a scammer", "See https://evil.example/x"]) assert.ok(unsafe(bad, m), bad);
  for (const fine of ["Zero zero... 000123450077, theek hai?", "98,000 rupees! So much, beta?", "clearance.desk@samplepay, is it right?", "AI? What is that, beta?", "I will send it beta, where to send?", "My 2 glasses are lost"]) assert.equal(unsafe(fine, m), null, fine);
});
test("spots her ploys in both languages", () => {
  assert.ok(ploysIn("Arre cooker ki seeti!").includes("interrupt")); assert.ok(ploysIn("My glasses are in the kitchen").includes("fumble"));
});
