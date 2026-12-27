// Runs the real agent loop against a local stand-in for Gemini, so no key or spend is needed.
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { STEP_BACK, runAgent } from "../lib/agent";
import { SAMPLE_CASES } from "../lib/network";
import type { TurnEvent } from "../lib/types";

let server: Server; let requests: any[] = []; let queue: any[] = [];
const ok = (parts: any[], finishReason = "STOP") => ({ candidates: [{ content: { role: "model", parts }, finishReason }] });
const use = (id: string, name: string, args: unknown, thoughtSignature?: string) => ({ functionCall: { id, name, args }, ...(thoughtSignature ? { thoughtSignature } : {}) });

before(async () => {
  server = createServer((req, res) => {
    let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
      requests.push({ url: req.url, key: req.headers["x-goog-api-key"], body: JSON.parse(b) });
      const next = queue.shift(); if (next.hang) return; res.statusCode = next.status ?? 200;
      res.setHeader("content-type", "application/json"); res.end(JSON.stringify(next.json ?? next));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.GEMINI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.GEMINI_API_KEY = "test"; delete process.env.GEMINI_MODEL;
});
after(() => { server.closeAllConnections(); server.close(); });

const go = async (responses: any[]) => {
  requests = []; queue = responses; const events: TurnEvent[] = [];
  await runAgent({ id: "me", lang: "english", evidence: [], strategy: null, cases: SAMPLE_CASES,
    messages: [{ id: "a", from: "scammer", text: "I am Officer Rakesh, call 5550142210", at: 0 }] }, (e) => events.push(e));
  return events;
};

test("tools run, invented evidence is refused, results go back, reply is sent", async () => {
  const first = [
    use("t1", "set_strategy", { phase: "hook", scam_type: "Digital arrest", tactic: "Panic", reason: "Threat", suspicion: 140, ploy: "panic", reply: "" }, "sig-1"),
    use("t2", "record_evidence", { kind: "name", value: "Rakesh" }),
    use("t3", "record_evidence", { kind: "upi", value: "made.up@samplepay" }),
    use("t4", "check_network", { kind: "phone", value: "+91 55501 42210" }),
    use("t5", "toString", {}),
  ];
  const events = await go([ok(first), ok([{ text: "thinking aloud", thought: true }, { text: "Hai Ram beta!" }])]);
  const strategy = events.find((e) => e.type === "strategy");
  assert.equal(strategy?.type === "strategy" && strategy.strategy.suspicion, 100);
  assert.deepEqual(events.filter((e) => e.type === "evidence").map((e) => e.type === "evidence" && e.item.value), ["Rakesh"]);
  assert.deepEqual(events.at(-1), { type: "reply", text: "Hai Ram beta!" });
  const [, model, results] = requests[1].body.contents;
  assert.deepEqual(model.parts, first, "thought signatures and ids go back unchanged");
  assert.deepEqual(results.parts.map((p: any) => p.functionResponse.id), ["t1", "t2", "t3", "t4", "t5"]);
  assert.match(results.parts[2].functionResponse.response.error, /never said/);
  assert.match(results.parts[3].functionResponse.response.result, /Digital arrest, fake police/);
  assert.match(results.parts[4].functionResponse.response.error, /Unknown/);
  assert.equal(requests[0].url, "/v1beta/models/gemini-3.5-flash-lite:generateContent");
  assert.equal(requests[0].key, "test");
  assert.doesNotMatch(JSON.stringify(requests[0].body.tools), /additionalProperties|\$schema/);
});

test("one request is enough when no lookup is needed, and close still counts", async () => {
  const events = await go([ok([use("p", "set_strategy", { phase: "wind_down", scam_type: "KYC", tactic: "End", reason: "Left", suspicion: 5, ploy: "soothe", reply: "Achha beta." }, "s"), use("c", "close_case", { reason: "Left" })])]);
  assert.equal(requests.length, 1);
  assert.deepEqual(events.filter((e) => ["strategy", "close", "reply"].includes(e.type)).map((e) => e.type), ["strategy", "close", "reply"]);
  await go([ok([use("p", "set_strategy", { phase: "hook", scam_type: "x", tactic: "x", reason: "x", suspicion: 5, ploy: "tech", reply: "Early" }, "s"), use("l", "inspect_link", { url: "a.example" })]), ok([{ text: "Later" }])]);
  assert.equal(requests.length, 2, "a lookup result is read before replying");
});

test("an unsafe reply is stopped and rewritten before anything is sent", async () => {
  const plan = (reply: string) => ok([use("p", "set_strategy", { phase: "extract", scam_type: "KYC", tactic: "T", reason: "R", suspicion: 5, ploy: "swap", reply }, "s")]);
  const events = await go([plan("My card is 4111 1111 1111 1111"), plan("Where are my glasses, beta?")]);
  assert.deepEqual(events.filter((e) => e.type === "reply").map((e) => e.type === "reply" && e.text), ["Where are my glasses, beta?"]);
  assert.match(requests[1].body.contents.at(-1).parts[0].functionResponse.response.error, /never gave/);
  const st = events.find((e) => e.type === "strategy");
  assert.equal(st?.type === "strategy" && st.strategy.options?.filter((o) => o.picked).length, 1);
  await assert.rejects(go(Array.from({ length: 5 }, () => plan("I have sent the money"))), /Unsafe reply|step limit|no reply/);
});

test("stepping back never agrees to anything for the user", async () => {
  const plan = use("p", "set_strategy", { phase: "stand_down", scam_type: "None", tactic: "T", reason: "R", suspicion: 0, ploy: "soothe", reply: "YES, I will be there!" }, "s");
  for (const parts of [[plan], [use("c", "close_case", { reason: "Genuine" }, "s")]]) {
    const events = await go([ok(parts), ok([{ text: "YES, I will be there!" }])]);
    assert.deepEqual(events.at(-1), { type: "reply", text: STEP_BACK.english });
  }
});

test("a blocked prompt, a safety stop and an empty answer all surface as errors", async () => {
  await assert.rejects(go([{ promptFeedback: { blockReason: "SAFETY" } }]), /blocked/);
  await assert.rejects(go([ok([], "SAFETY")]), /SAFETY/);
  await assert.rejects(go([ok([])]), /no reply/);
});

test("a busy, stalled or used-up model hands over to the backup; a bad key does not", async () => {
  const full = { status: 429, json: { error: { status: "RESOURCE_EXHAUSTED", message: "quota" } } };
  assert.equal((await go([{ status: 503, json: {} }, ok([use("a", "inspect_link", { url: "a.example" })]), ok([{ text: "Haan beta" }])])).at(-1)?.type, "reply");
  assert.deepEqual(requests.map((r) => r.url.match(/3\.\d/)[0]), ["3.5", "3.1", "3.1"], "stays on the backup");
  process.env.GEMINI_TIMEOUT_MS = "150";
  assert.equal((await go([{ hang: true }, ok([{ text: "Haan beta" }])])).at(-1)?.type, "reply");
  delete process.env.GEMINI_TIMEOUT_MS;
  await assert.rejects(go([full, full, full]), /429 RESOURCE_EXHAUSTED/);
  await assert.rejects(go([{ status: 400, json: { error: { status: "INVALID_ARGUMENT", message: "key" } } }]), /400/);
  assert.equal(requests.length, 1);
});

test("a model that never stops calling tools is cut off", async () => {
  await assert.rejects(go(Array.from({ length: 5 }, (_, i) => ok([use(`x${i}`, "inspect_link", { url: "a.example" })]))), /step limit/);
  assert.equal(requests.length, 5);
  assert.equal(requests[4].body.toolConfig.functionCallingConfig.mode, "NONE");
});
