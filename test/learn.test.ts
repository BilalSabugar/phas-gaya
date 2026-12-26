import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "../lib/check";
import { extract, merge } from "../lib/evidence";
import { expect, lessons, memory, movesOf, pool, profile, scores } from "../lib/learn";
import { SCENARIOS } from "../lib/scenarios";
import { runScripted } from "../lib/scripted";
import type { Case, Evidence, Message, Mode, TurnEvent } from "../lib/types";
import more from "./messages.json";

const mk = (id: string, mode: Mode, texts: [Message["from"], string][], confirmed?: boolean): Case => {
  const messages = texts.map(([from, text], i) => ({ id: `${id}${i}`, from, text, at: i }));
  const evidence: Evidence[] = []; for (const m of messages) if (m.from === "scammer") evidence.push(...merge(evidence, extract(m)));
  return { id, mode, confirmed, title: "Test scam", startedAt: 0, lang: "english", messages, evidence, strategy: null, log: [], closed: true };
};
const taught = (t: string, ok: boolean | undefined = true) => memory([mk("a", "real", [["scammer", t]], ok)]);

test("moves and profile", () => {
  assert.deepEqual(movesOf("Pay to kyc.update@samplepay immediately").sort(), ["money", "payto", "rush"]);
  const p = profile(mk("a", "demo", SCENARIOS[0].lines.map((l) => ["scammer", l])));
  assert.equal(p.path.at(-1)?.move, "leave"); assert.ok(p.firstAsk && p.firstAsk <= 4);
});
test("only confirmed real scams teach the checker", () => {
  const m = "Namaste ji, aapke ghar ke water meter ka number badal gaya hai, engineer 5550177665 se baat karein";
  assert.equal(check(m).verdict, "unclear");
  assert.equal(check(m, taught(m)).verdict, "scam");
  assert.equal(check(m, memory([mk("u", "real", [["scammer", m]])])).verdict, "unclear");
  assert.equal(check(m, taught(m, false)).verdict, "unclear");
  assert.equal(check(m, memory([mk("p", "practice", [["scammer", m]])])).verdict, "unclear");
});
test("a genuine helpline or site quoted by a scammer is not blacklisted", () => {
  const mem = taught("We are from your bank, check on cybercrime.gov.in or call 1800 123 4567 and pay fee to bad.guy@samplepay");
  assert.deepEqual(mem.ids.map((i) => i.value), ["bad.guy@samplepay"]);
  assert.equal(check("Report fraud at cybercrime.gov.in or on toll free 1800 123 4567", mem).verdict, "unclear");
});
test("learning raises no alarm on genuine messages", () => {
  const mem = memory(more.scams.map((s, i) => mk(`s${i}`, "real", [["scammer", s]], true)));
  assert.deepEqual(more.genuine.filter((g) => check(g, mem).verdict !== "unclear"), []);
});
test("Kamla prefers the reply that won details before", () => {
  const ask = "Send the payment now";
  const first = (ls?: Case[]) => { let out = ""; const messages: Message[] = [{ id: "1", from: "scammer", text: ask, at: 0 }];
    runScripted({ id: "n", lang: "english", messages, evidence: [], strategy: null, cases: [], lessons: ls && lessons(ls, { id: "n", mode: "practice", messages }) }, [], (e: TurnEvent) => { if (e.type === "reply") out = e.text; }); return out; };
  const usual = first(), better = "Beta the UPI is showing something red. Do you have a bank account number also? The bank man will help me.";
  assert.notEqual(usual, better);
  const past = ["a", "b"].map((id) => mk(id, "practice", [["scammer", ask], ["kamla", usual], ["scammer", "Just do it"], ["kamla", better], ["scammer", "Account number 000123450077"]]));
  assert.equal(scores(past, "line")[0].key, better);
  assert.equal(first(past), better);
});
test("practice never teaches real cases", () => assert.equal(pool([mk("p", "practice", [["scammer", "x"]])], "real").length, 0));
test("predicts the next move, and says nothing once they leave", () => {
  assert.ok(expect(["Your account will be blocked"], [])); assert.equal(expect(["OK bye"], []), null);
});
