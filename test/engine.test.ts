import assert from "node:assert/strict";
import { test } from "node:test";
import { extract, groundedIn, inspectLink, merge } from "../lib/evidence";
import { SAMPLE_CASES, comparable, matches, rings } from "../lib/network";
import { SCENARIOS } from "../lib/scenarios";
import { runScripted } from "../lib/scripted";
import type { Evidence, Message, TurnEvent } from "../lib/types";

const msg = (text: string, id = "m"): Message => ({ id, from: "scammer", text, at: 0 });
const got = (t: string) => extract(msg(t)).map((e) => `${e.kind}:${e.value}`);

test("payment IDs, accounts and IFSC", () => {
  assert.deepEqual(got("UPI kyc.update@samplepay."), ["upi:kyc.update@samplepay"]);
  assert.deepEqual(got("send to raju at the rate samplepay"), ["upi:raju@samplepay"]);
  assert.deepEqual(got("account number likhiye 000123450077, IFSC SMPL0001234"), ["ifsc:SMPL0001234", "bank_account:000123450077"]);
  assert.deepEqual(got("a/c 5550142210"), ["bank_account:5550142210"]);
});
test("phone numbers in the ways people write them", () => {
  for (const t of ["5550142210", "+91 55501 42210", "+915550142210", "call 555 014 2210 now"]) assert.deepEqual(got(t), ["phone:5550142210"], t);
});
test("amount next to a phone number does not merge", () => {
  assert.deepEqual(got("pay Rs 50000 and call 5550142210"), ["amount:Rs 50000", "phone:5550142210"]);
});
test("email is not mistaken for UPI, links use the host", () => {
  assert.deepEqual(got("mail help@fake-desk.example"), ["email:help@fake-desk.example"]);
  assert.deepEqual(got("open http://bharat-bank-kyc.example/update?x=1"), ["link:bharat-bank-kyc.example"]);
});
test("ordinary talk yields nothing", () => assert.deepEqual(got("Hello madam, aap kaise hain? 2 minute chahiye."), []));
test("invented evidence is rejected, real evidence accepted", () => {
  const ms = [msg("My name is Amit"), { ...msg("my number is 5550000000"), from: "kamla" as const }];
  assert.ok(groundedIn("name", "Amit", ms));
  assert.equal(groundedIn("name", "Rohit", ms), null);
  assert.equal(groundedIn("phone", "5550000000", ms), null);
});
test("duplicates collapse", () => {
  const a = extract(msg("pay x1@samplepay"));
  assert.equal(merge(a, extract(msg("PAY X1@samplepay"))).length, 0);
});
test("suspicious links are flagged", () => {
  assert.ok(inspectLink("http://bharat-bank-kyc.example").warnings.length >= 2);
  assert.equal(inspectLink("https://cybercrime.gov.in").warnings.length, 0);
});
test("rings join cases that share identifiers", () => {
  const r = rings(SAMPLE_CASES);
  assert.deepEqual(r.map((x) => x.cases.length), [3, 3, 2]);
  assert.equal(matches("phone", "5550142210", SAMPLE_CASES).length, 2);
});
for (const lang of ["hinglish", "english"] as const) for (const s of SCENARIOS) test(`scripted run: ${s.id} ${lang}`, () => {
  const messages: Message[] = []; const evidence: Evidence[] = []; let closed = false; const replies: string[] = [];
  s.lines.forEach((text, i) => {
    messages.push(msg(text, `s${i}`));
    const fresh = merge(evidence, extract(messages.at(-1)!)); evidence.push(...fresh);
    runScripted({ id: "x", lang, messages, evidence, strategy: null, cases: SAMPLE_CASES }, fresh, (e: TurnEvent) => {
      if (e.type === "reply") { replies.push(e.text); messages.push({ id: `k${i}`, from: "kamla", text: e.text, at: 0 }); }
      if (e.type === "close") closed = true;
    });
  });
  assert.equal(replies.length, s.lines.length);
  assert.equal(new Set(replies).size, replies.length, "no repeated line");
  assert.ok(closed);
  assert.ok(evidence.some((e) => e.kind === "upi") && evidence.some((e) => e.kind === "phone"));
  assert.ok(!replies.some((r) => /\d{4,}/.test(r.replace("4000", ""))), "never gives out a number");
});
test("real cases are never matched against samples or practice", () => {
  const mk = (id: string, mode: "real" | "practice") => ({ id, mode, title: id, startedAt: 0, lang: "english" as const, messages: [], evidence: [], strategy: null, log: [], closed: true });
  const all = [mk("r1", "real"), mk("r2", "real"), mk("p1", "practice")];
  assert.deepEqual(comparable(all[0], all).map((c) => c.id), ["r2"]);
  assert.ok(comparable(all[2], all).every((c) => c.id === "p1" || c.sample));
});
test("blackmail is never baited", () => {
  const ev: TurnEvent[] = [];
  runScripted({ id: "x", lang: "english", messages: [msg("I have your private video. Pay 20000 or I will send it to your family")], evidence: [], strategy: null, cases: [] }, [], (e) => ev.push(e));
  assert.ok(ev.some((e) => e.type === "close")); assert.ok(!ev.some((e) => e.type === "reply"));
});
