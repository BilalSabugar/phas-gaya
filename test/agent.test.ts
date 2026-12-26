// Runs the real agent loop against a local stand-in for the API, so no key or spend is needed.
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { runAgent } from "../lib/agent";
import { SAMPLE_CASES } from "../lib/network";
import type { TurnEvent } from "../lib/types";

let server: Server; let requests: any[] = []; let queue: any[] = [];
const reply = (stop_reason: string, content: any[]) => ({ id: "msg_x", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason, stop_sequence: null, content, usage: { input_tokens: 1, output_tokens: 1 } });
const use = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input });

before(async () => {
  server = createServer((req, res) => {
    let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
      requests.push({ body: JSON.parse(b), beta: req.headers["anthropic-beta"] });
      res.setHeader("content-type", "application/json"); res.end(JSON.stringify(queue.shift()));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.ANTHROPIC_API_KEY = "test";
});
after(() => { server.close(); });

const go = async (responses: any[]) => {
  requests = []; queue = responses; const events: TurnEvent[] = [];
  await runAgent({ id: "me", lang: "english", evidence: [], strategy: null, cases: SAMPLE_CASES,
    messages: [{ id: "a", from: "scammer", text: "I am Officer Rakesh, call 5550142210", at: 0 }] }, (e) => events.push(e));
  return events;
};

test("tools run, invented evidence is refused, results go back, reply is sent", async () => {
  const events = await go([
    reply("tool_use", [
      use("t1", "set_strategy", { phase: "hook", scam_type: "Digital arrest", tactic: "Panic", reason: "Threat", suspicion: 140 }),
      use("t2", "record_evidence", { kind: "name", value: "Rakesh" }),
      use("t3", "record_evidence", { kind: "upi", value: "made.up@samplepay" }),
      use("t4", "check_network", { kind: "phone", value: "+91 55501 42210" }),
    ]),
    reply("end_turn", [{ type: "text", text: "Hai Ram beta!" }]),
  ]);
  const strategy = events.find((e) => e.type === "strategy");
  assert.equal(strategy?.type === "strategy" && strategy.strategy.suspicion, 100);
  assert.deepEqual(events.filter((e) => e.type === "evidence").map((e) => e.type === "evidence" && e.item.value), ["Rakesh"]);
  assert.deepEqual(events.at(-1), { type: "reply", text: "Hai Ram beta!" });
  const results = requests[1].body.messages.at(-1).content;
  assert.equal(results.length, 4);
  assert.equal(results[2].is_error, true);
  assert.match(results[3].content, /Digital arrest, fake police/);
  assert.match(requests[0].beta, /server-side-fallback/);
  for (const t of requests[0].body.tools) assert.equal(t.input_schema.additionalProperties, false, t.name);
});

test("a refusal surfaces as an error so the route can fall back", async () => {
  await assert.rejects(go([reply("refusal", [])]), /refusal/);
});

test("a model that never stops calling tools is cut off", async () => {
  await assert.rejects(go(Array.from({ length: 5 }, (_, i) => reply("tool_use", [use(`x${i}`, "inspect_link", { url: "a.example" })]))), /step limit/);
  assert.equal(requests.length, 5);
  assert.equal(requests[4].body.tool_choice.type, "none");
});
