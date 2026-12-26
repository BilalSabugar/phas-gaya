import assert from "node:assert/strict";
import { test } from "node:test";
import { geminiKey, keyProblem } from "../lib/key";
test("finds the key despite common slips", () => {
  for (const env of [{ GEMINI_API_KEY: "abc" }, { gemini_api_key: " abc \n" }, { "GEMINI API KEY": '"abc"' }, { GOOGLE_API_KEY: "abc" }, { GEMINI_API_KEY: "GEMINI_API_KEY=abc" }, { GEMINI_API_KEY: "", GEMINI_KEY: "abc" }] as Record<string, string>[]) assert.equal(geminiKey(env), "abc");
});
test("explains a missing key without leaking anything", () => {
  assert.match(keyProblem({})!, /No Gemini key/); assert.match(keyProblem({ GEMINI_API_KEY: " " })!, /empty/);
  const p = keyProblem({ "AQ.secret": "x" })!; assert.match(p, /as the name/); assert.doesNotMatch(p, /secret/);
  assert.equal(keyProblem({ GEMINI_API_KEY: "abc" }), undefined);
});
