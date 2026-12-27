import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "../lib/check";
import { extract } from "../lib/evidence";
import { CALM, agree, watch, type Watch } from "../lib/guard";
import { movesOf } from "../lib/learn";
import { roman, tidy } from "../lib/speech";

const hear = (...lines: string[]) => { let w: Watch = CALM; lines.forEach((_, i) => { w = watch(lines.slice(0, i + 1), w); }); return w; };
const SCAMS: Record<string, string[]> = {
  "arrest, Hindi script": ["हेलो मैं इंस्पेक्टर राकेश वर्मा बोल रहा हूं", "साइबर क्राइम ब्रांच से आपके नाम एक पार्सल में ड्रग्स मिले हैं"],
  "code, Hindi script": ["मैं बैंक से बोल रहा हूं", "आपका अकाउंट ब्लॉक हो जाएगा तुरंत ओटीपी बताइए"],
  "bijli, Hindi script": ["आज रात आपकी बिजली कट जाएगी", "तुरंत ऑफिसर को पैसे भेजिए"],
  "arrest, English": ["this is inspector verma from the cbi", "a parcel in your name had drugs in it"],
  "remote": ["i am calling from bank customer care", "please install any desk and tell me the code"],
  "arrest, Hinglish": ["main cyber crime branch se bol raha hoon", "aapke khilaf arrest warrant nikla hai"],
};
const FINE: Record<string, string[]> = {
  "friend": ["hi how are you", "are you coming for dinner tonight", "mummy ne bola hai jaldi aana"],
  "clinic": ["hello this is meera from the dental clinic", "your appointment is tomorrow at eleven", "please come ten minutes early"],
  "delivery": ["hello sir delivery boy bol raha hoon", "aapka parcel hai gate pe aa jaiye"],
  "family, Hindi script": ["हेलो बेटा कैसे हो", "खाना खा लिया क्या", "पापा घर आ गए हैं कल मिलते हैं"],
  "cab": ["hello sir i am outside gate number two", "white dzire", "please tell the ride pin when you sit"],
  "school": ["good morning this is the class teacher", "the parent meeting is on saturday at ten"],
};
for (const [n, l] of Object.entries(SCAMS)) test(`alarm: ${n}`, () => assert.equal(hear(...l).level, "scam", JSON.stringify([l.map(roman), hear(...l)])));
for (const [n, l] of Object.entries(FINE)) test(`no alarm: ${n}`, () => assert.notEqual(hear(...l).level, "scam", JSON.stringify([l.map(roman), hear(...l)])));

test("danger climbs and never falls", () => {
  const a = hear("I am calling from head office"), b = watch(["I am calling from head office", "police will arrest you, there is a warrant"], a), c = watch(["ok ok", "how is the weather"], b);
  assert.ok(a.danger < b.danger); assert.equal(c.danger, b.danger); assert.equal(c.level, "scam");
});
test("the AI can raise the alarm but not cancel it", () => {
  assert.equal(agree(CALM, { verdict: "scam", type: "X", why: "Y" }).level, "scam");
  const w = hear("police will arrest you, there is a warrant"); assert.equal(agree(w, { verdict: "ordinary", type: "", why: "" }).level, "scam");
});
test("blackmail is noticed so Kamla is not offered", () => assert.ok(hear("I have your private video and I will send it to your family").blackmail));
test("spoken payment details become usable evidence", () => {
  const got = (t: string) => extract({ id: "a", from: "scammer", at: 0, text: tidy(t) }).map((e) => `${e.kind}:${e.value}`);
  assert.deepEqual(got("send to clearance dot desk at the rate samplepay"), ["upi:clearance.desk@samplepay"]);
  assert.deepEqual(got("my upi is ravi kumar at okaxis"), ["upi:kumar@okaxis"]);
  assert.deepEqual(got("call me on double five five zero one four two two one zero"), ["phone:5550142210"]);
  assert.deepEqual(got("अकाउंट नंबर 000123450077"), ["bank_account:000123450077"]);
  assert.deepEqual(got("राहुल एट द रेट पेटीएम"), ["upi:rahul@paytm"]);
});
test("ordinary words are left as they were heard", () => {
  assert.equal(tidy("two or three people are at the gate"), "two or three people are at the gate");
  assert.equal(roman("Hello beta"), "Hello beta");
  assert.ok(movesOf("किसी को बताना मत").includes("secret")); assert.equal(check("आपका बैंक खाता बंद हो जाएगा, तुरंत ओटीपी बताइए").verdict, "scam");
});
