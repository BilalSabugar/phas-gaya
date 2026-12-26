import assert from "node:assert/strict";
import { test } from "node:test";
import { check, judge } from "../lib/check";
import more from "./messages.json";
import { EMPTY_LOSS, complaint, missing } from "../lib/complaint";
import { SCENARIOS } from "../lib/scenarios";

const SCAMS = [
  "Dear customer your SBI YONO account will be blocked today. Update PAN here http://yono-kyc-update.xyz",
  "Dear consumer your electricity will be disconnected tonight at 9.30 pm. Contact officer 5550166021 immediately",
  "Main CBI officer bol raha hoon. Aapke parcel mein drugs mile hain. Aap digital arrest mein hain",
  "Hi mom this is my new number, phone broken. I need urgent money, please send 15000",
  "Congratulations! You have won Rs 25 lakh in KBC lottery. Pay registration fee to claim",
  "Part time job: like YouTube videos and earn Rs 3000 daily. Message on Telegram",
  "Join our VIP stock trading group, guaranteed returns of 30% every week",
  "Sir main OLX se army officer hoon. QR code scan karein, refund receive ho jayega",
  "Your parcel is held at customs. Pay clearance charge Rs 1200 to parcel.release@samplepay",
  "Please share the OTP you received to cancel the transaction",
  "Aapke phone par OTP aaya hoga, jaldi bataiye",
  "Install AnyDesk so our engineer can fix your refund",
  "Get instant loan of 5 lakh with no documents, only processing fee 2500",
  "I have your private video. Pay 20000 or I will send to your family and make it viral",
  "Traffic challan pending. Download challan.apk to pay",
  "Beta kisi ko batana mat, turant 98000 transfer karo is account number 000123450077 par",
  "आपका बिजली कनेक्शन आज रात कट जाएगा, तुरंत संपर्क करें 5550166021",
  ...SCENARIOS.map((s) => s.opener),
];
const GENUINE = [
  "482913 is your OTP for login to HDFC Bank NetBanking. Do not share this OTP with anyone. Bank never calls for OTP.",
  "OTP is 5521 for txn of Rs 899 at AMAZON on card ending 1234. Never share your OTP or CVV with anyone.",
  "Rs 500.00 debited from A/c XX1234 on 24-12-26 to VPA grocer@samplepay. Not you? Call the number on your card.",
  "Hi, this is Meera from the dental clinic. Confirming your appointment tomorrow at 11 am. Reply YES to confirm.",
  "Your order has been shipped and will arrive by Tuesday. Track it in the app.",
  "Mummy I'll be late today, traffic is bad. Eat dinner without me",
  "Your electricity bill of Rs 1240 is due on 5 Jan. Pay using the official app.",
  "Bhai kal cricket khelne aa raha hai? 7 baje ground pe",
  "Reminder: your gym membership expires on 31 December.",
  "PNR 1234567 confirmed. Train departs 06:15 from platform 4.",
  "Dear parent, school will remain closed on Monday.",
  "Please send me the photos from the wedding when you get time",
  "Your SIP of Rs 2000 in the index fund was processed. Units will be allotted in 2 days.",
  "Meeting moved to 4 pm. Here is the link https://meet.google.com/abc-defg-hij",
];
for (const m of SCAMS) test(`flags: ${m.slice(0, 50)}`, () => { const r = check(m); assert.notEqual(r.verdict, "unclear"); });
test("most scams get the strong verdict", () => {
  const soft = SCAMS.filter((m) => check(m).verdict !== "scam");
  assert.ok(soft.length <= 2, `only 'careful': ${soft.join(" | ")}`);
});
for (const m of GENUINE) test(`not called a scam: ${m.slice(0, 50)}`, () => {
  const r = check(m); assert.equal(r.verdict, "unclear", r.signals.map((s) => `${s.id}:${s.quote}`).join(", "));
});
test("a warning in the message does not hide a real request", () => {
  assert.equal(check("Do not share OTP with anyone. Now tell me the OTP to verify.").verdict, "scam");
});
test("blackmail is marked, so nobody is sent to bait them", () => assert.ok(check(SCAMS[13]).blackmail));
test("complaint keeps gaps visible and never invents", () => {
  const c = complaint({ ...EMPTY_LOSS, amount: "₹5000", to: "x@samplepay" });
  assert.match(c, /Rs 5000 on \[date and time\]/); assert.match(c, /\[transaction ID\]/); assert.match(c, /x@samplepay/);
  assert.deepEqual(missing(EMPTY_LOSS).length, 6);
});
test("long hostile input stays fast", () => { const t = Date.now(); check("pay police account otp loan ".repeat(400)); assert.ok(Date.now() - t < 500); });
test("wider genuine set raises no alarm", () => assert.deepEqual(more.genuine.filter((m) => check(m).verdict !== "unclear"), []));
test("wider scam set stays flagged", () => assert.deepEqual(more.scams.filter((m) => check(m).verdict === "unclear"), []));
test("questions decide when the wording is new", () => {
  assert.equal(judge({ asks: true, unknown: true, pressure: null }), "scam");
  assert.equal(judge({ asks: true, unknown: null, pressure: null }), null);
  assert.equal(judge({ asks: false, unknown: true, pressure: true }), "careful");
  assert.equal(judge({ asks: false, unknown: false, pressure: false }), "unclear");
});
