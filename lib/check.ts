import { extract, inspectLink } from "./evidence";
import { recall, type Memory } from "./learn";
import { roman } from "./speech";
import type { Evidence } from "./types";

export type Verdict = "scam" | "careful" | "unclear";
export interface Signal { id: string; type: string; weight: number; title: string; why: string; quote?: string }
export interface CheckResult { verdict: Verdict; type: string; signals: Signal[]; details: Evidence[]; blackmail: boolean; /** It wants the reader to do something risky. */ asks: boolean }

interface Rule { id: string; type: string; weight: number; re: RegExp; title: string; why: string }

const CODE = "(?:otp|pin|cvv|passwords?|passcode|verification code|\\d[ -]?digit code|ओटीपी|पिन)";
const GIVE = "(?:share|tell|send|reply with|give|provide|forward|enter|confirm|batao|bataiye|bataye|bata do|bhejo|bhejiye|dijiye|do na|बताओ|बताइए|भेजो)";

const RULES: Rule[] = [
  { id: "blackmail", type: "Blackmail", weight: 6, title: "It threatens to expose private photos or videos", why: "Paying usually leads to more demands. Don't reply and don't pay.",
    re: /\b(?:your|aap(?:ka|ki)|tumh?ar[ai])\b.{0,30}\b(?:nude|private|video|photos?|recording)\b.{0,80}\b(?:viral|leak|upload|send to|share with|family|contacts|friends|post)\b/i },
  { id: "arrest", type: "Digital arrest", weight: 6, title: "It uses the police or courts to frighten you", why: "There is no such thing as a digital arrest in Indian law. Police don't settle cases or take money over a call.",
    re: /digital arrest|डिजिटल अरेस्ट|\b(?:arrest warrant|money laundering)\b|\b(?:police|cbi|customs|narcotics|cyber crime|crime branch|court|\bed\b)\b[^]{0,120}\b(?:arrest|warrant|drugs?|illegal|parcel|case|fir|jail)\b|\b(?:parcel|courier)\b[^]{0,80}\b(?:drugs?|illegal|seized)\b/i },
  { id: "code", type: "Account theft", weight: 5, title: "It asks for a code, PIN or password", why: "No bank, company or officer ever needs these. Anyone who asks is trying to get into your account.",
    re: new RegExp(`\\b${GIVE}\\b[^.!?]{0,40}${CODE}|${CODE}[^.!?]{0,25}${GIVE}`, "i") },
  { id: "remote", type: "Remote access", weight: 5, title: "It wants you to install a screen-sharing app", why: "These apps let a stranger see your screen and codes while you use your bank.",
    re: /\b(?:any\s?desk|team\s?viewer|quick\s?support|rust\s?desk|screen\s?share app)\b/i },
  { id: "apk", type: "Harmful app", weight: 5, title: "It sends an app file to install", why: "Files ending in .apk skip the Play Store's checks and can read your messages.", re: /\.apk\b|\bapk file\b/i },
  { id: "receive", type: "Fake refund", weight: 6, title: "It says to scan or enter your PIN to receive money", why: "You never need to scan a code or enter a UPI PIN to receive money. Doing so sends your money out.",
    re: /\bscan\b[^.!?]{0,30}\baccept\b|\b(?:scan|qr|upi pin|enter pin|approve|accept)\b[^.!?]{0,60}\b(?:receive|refund|get (?:your )?(?:money|cashback|payment)|credited?|cashback)\b|\b(?:receive|refund|cashback)\b[^.!?]{0,60}\b(?:scan|qr code|upi pin|enter pin)\b/i },
  { id: "prize", type: "Prize or lottery", weight: 4, title: "It offers a prize you didn't enter for", why: "Real winners don't pay a fee to collect.",
    re: /\b(?:lottery|lucky draw|jackpot|kbc)\b|\bwon\b[^.!?]{0,50}(?:₹|\brs\b|prize|lakh|crore|car|iphone|gift)|\bcongratulations\b[^]{0,60}\b(?:won|winner|selected|prize)\b|लॉटरी/i },
  { id: "invest", type: "Investment scam", weight: 5, title: "It promises sure profit", why: "No honest investment can guarantee returns. Early profits shown on screen are often made up.",
    re: /\b(?:guaranteed|assured|risk[- ]?free|sure[- ]?shot|100%)\b[^.!?]{0,40}\b(?:returns?|profits?|income|tips?|gains?)\b|\b(?:double|triple)\b[^.!?]{0,25}\b(?:money|investment|paisa)\b|\b(?:vip|premium)\b[^.!?]{0,20}\b(?:trading|stock|crypto|forex)\b[^.!?]{0,20}\bgroup\b|\b\d{2,3}\s?% (?:daily|weekly|monthly) (?:returns?|profit)/i },
  { id: "job", type: "Job or task scam", weight: 5, title: "It offers easy money for simple tasks", why: "These start with a small payout, then ask you to deposit more and more.",
    re: /\b(?:part[- ]?time|work from home|online)\b[^.!?]{0,40}\b(?:job|work|income|earn)[^]{0,90}(?:₹|\brs\b|\bper day\b|\bdaily\b|\/day)|\bearn\b[^.!?]{0,30}(?:₹|\brs\.?)\s?[\d,]+[^.!?]{0,25}(?:daily|per day|a day|\/day)|\b(?:like|rate|review)\b[^.!?]{0,25}\b(?:youtube|videos?|hotels?|google maps)\b[^]{0,60}\b(?:earn|paid|₹|rs)/i },
  { id: "family", type: "Family emergency", weight: 4, title: "It claims to be family on a new number, or in urgent trouble", why: "Call the person on the number you already have, or ask something only they would know.",
    re: /\b(?:mom|mum|mummy|papa|dad|uncle|aunty|bhai|beta|friend)\b[^]{0,60}\b(?:new number|phone (?:is )?(?:broken|lost)|accident|hospital)\b[^]{0,120}(?:\b(?:send|transfer|paise|paisa|money|urgent)\b|₹)|\b(?:new number|changed my number|phone (?:is )?(?:broken|lost))\b[^]{0,120}\b(?:send|transfer|money|urgent|favou?r|need (?:rs )?\d{3,})\b/i },
  { id: "loan", type: "Loan scam", weight: 5, title: "It offers a loan with no checks, or wants a fee first", why: "Genuine lenders take charges out of the loan. They don't ask for money first.",
    re: /\bloan\b[^]{0,80}\b(?:no (?:documents?|cibil|verification)|without (?:documents?|cibil)|processing fee|advance fee)\b|\b(?:processing|advance) fee\b[^]{0,60}\bloan\b/i },
  { id: "fee", type: "Advance fee", weight: 4, title: "It wants a payment before releasing something", why: "A small fee for a refund, parcel, prize or job is a common way to start a bigger theft.",
    re: /\b(?:pay|send|deposit|transfer|bhejo|bhejiye|jama)\b[^]{0,60}\b(?:registration|clearance|customs|verification|security|activation|release|refundable)\b[^.!?]{0,20}\b(?:fee|charge|deposit|amount|duty|tax)?|\b(?:registration|clearance|customs|verification|security|activation|refundable)\s(?:fee|charge|deposit|duty)\b/i },
  { id: "secret", type: "Pressure scam", weight: 4, title: "It tells you to keep this secret or stay on the call", why: "They want to stop anyone from warning you. Tell someone you trust right now.",
    re: /\b(?:don'?t|do not|never)\s(?:tell|inform|disconnect|hang up|cut the)\b(?![^.!?]{0,20}\b(?:otp|pin|password))|\bkisi ko (?:mat|na|nahi)?\s?bata|\bphone mat kaat/i },
  { id: "cutoff", type: "Account block threat", weight: 3, title: "It threatens to cut you off", why: "Fear of losing an account, SIM or electricity makes people act before checking.",
    re: /\b(?:account|a\/c|sim|number|card|kyc|electricity|power|bijli|gas|connection|netbanking|yono)\b[^.!?]{0,70}\b(?:block(?:ed)?|suspend(?:ed)?|deactivat\w*|disconnect(?:ed|ion)?|expir\w+|freez\w*|closed|kaat|kat jayeg\w*|band (?:ho|kar)\w*|stop working|deactivation)\b|बिजली[^।]{0,40}(?:कट|काट)|(?:केवाईसी|खाता)[^।]{0,40}(?:बंद|ब्लॉक)/i },
  { id: "urgent", type: "Pressure", weight: 1, title: "It rushes you", why: "Hurry is meant to stop you from checking.",
    re: /\b(?:immediately|urgent(?:ly)?|turant|jaldi|abhi|right now|within \d+ (?:hours?|hrs?|minutes?|mins?)|last (?:chance|warning)|tonight|only \d+ (?:minutes?|hours?)|before it'?s too late)\b|तुरंत/i },
];

/**
 * Scams reword endlessly but keep the same moves: who they claim to be, what they dangle or
 * threaten, and what they want. Each idea is a broad word list; the pairs below carry the weight.
 */
const IDEA = {
  official: /\b(?:banks?|hdfc|sbi|icici|axis|kotak|pnb|rbi|yono|paytm|phonepe|google ?pay|gpay|amazon|flipkart|netflix|airtel|jio|vodafone|bsnl|trai|fedex|dhl|blue ?dart|india post|courier|income tax|tax department|epfo|pf office|lic|insurance|uidai|aadhaar|customer (?:care|support)|head office|manager|officer|department|government|govt|sarkari|yojana|electricity|bijli|gas agency|toll|fastag|challan|rto|parcel|microsoft|windows|instagram|facebook|ayushman|pension\w*|subsidy|account)\b|बैंक|आधार/i,
  authority: /\b(?:police|cbi|customs|narcotics|ncb|crime branch|cyber ?crime|cyber ?cell|court|enforcement directorate|inspector|thana)\b|पुलिस/i,
  crime: /\b(?:drugs?|mdma|narcotics?|\d+ passports|illegal|contraband|laundering|rape|arrest\w*|warrant|caught|jail|seized|fake (?:id|documents?)|fir)\b|गिरफ्तार/i,
  threat: /\b(?:block\w*|suspend\w*|suspension|deactivat\w*|disconnect\w*|stop working|will be (?:closed|cancelled|terminated)|legal action|penalty|fine of|expir(?:e[sd]?|ing) (?:today|tonight|soon)|expiring today|incomplete|not updated|payment failed|on hold|ruka|pending|unpaid|blacklist\w*|will stop|delete ho\w*|will be deleted|band ho\w*)\b|बंद/i,
  lure: /\b(?:cash ?back|reward points?|refund|bonus|prize|gift (?:parcel|box|hamper)|parcel with gold|lottery|jackpot|winner|you(?:'ve| have) won|inheritance|donation|subsid(?:y|ies)|pre-?approved|approved|selected|shortlisted|picked|anniversary draw|free (?:stock|trading) \w+|made \d+ (?:lakh|crore)|members (?:made|earned)|limit badha\w*|increase your (?:credit )?limit|scheme|yojana ka paisa)\b/i,
  profit: /\b(?:invest\w*|crypto|forex|trading|bitcoin|stock tips?|ipo)\b[^]{0,90}(?:\bget\b|\bdouble\b|\bprofit|\breturns?\b|\bearn|\b100 ?%|\bin \d+ (?:days?|weeks?|hours?))/i,
  easywork: /(?:\b(?:hiring|vacancy|job offer|work from home|part[- ]?time|online work|ghar baithe|simple tasks?|from your (?:phone|mobile)|sirf mobile|data entry)\b[^]{0,120}(?:\b(?:earn\w*|kama\w*|per day|daily|a day|roz|weekly)\b|₹))|(?:\b(?:earn|kama\w*)\b[^]{0,40}\b(?:daily|per day|a day|roz|weekly)\b)/i,
  emergency: /\b(?:accident|hospital|icu|operation|surgery|emergency|caught|arrested|stuck|stranded|kidnap\w*)\b/i,
  relation: /\b(?:your (?:son|daughter|husband|wife|father|mother|brother|friend)|(?:aapk[aei]|tumh?ar[aei]) (?:bet[ae]|beti|pati|patni|bhai|papa|mummy)|(?:bete|papa|bhai) ka dost)\b/i,
  money: /\b(?:pay|deposit|transfer|remit|gpay|phonepe|paytm karo|bhej ?(?:o|do|ein|iye|dijiye|dena|ne ko)|jama kar\w*|gift cards?|send (?:me )?(?:the )?(?:money|rs|₹|\d))\b|\bsend\b[^.!?]{0,12}(?:₹|\brs\b|\d{3,})|भेज/i,
  charge: /\b(?:gst|tax|fees?|charges?|duty|stamp duty|insurance amount|file charge|token amount|advance)\b/i,
  details: /\b(?:bank|card|account|upi|personal|kyc|aadhaar|pan)\s?(?:card )?(?:details?|number|info\w*)\b|\b(?:3|three|teen)[- ]?(?:digit )?numbers?\b|\bcard ke peeche\b|\b(?:passbook|aadhaar|pan)(?: card)? photo\b|\bphoto of (?:your )?(?:passbook|aadhaar|pan)\b|\bppo number\b|\bupdate (?:your )?(?:kyc|pan|aadhaar|card|address)\b|\bclick pay\b/i,
  give: /\b(?:submit|share|update|enter|provide|confirm|verify|tell|send|fill|bata\w*|bhej\w*|dijiye|click)\b/i,
  mistake: /\b(?:by mistake|wrongly|accidentally|galti se)\b[^]{0,90}\b(?:sent|transferred|credited|chala gaya|aa gaya|bhej|return|wapas|back)\b/i,
  romance: /\b(?:saw your (?:profile|photo)|lonely|single and|dear friend|my love|soulmate|from (?:the )?(?:uk|usa|london|america|dubai))\b/i,
  virus: /\b(?:virus|infected|malware|hacked)\b/i,
  applink: /\b(?:download|install)\b[^.!?]{0,30}\bapp\b[^.!?]{0,25}\b(?:link|below|here)\b/i,
  channel: /\b(?:whats ?app|telegram|press \d|dial|call (?:me|us|now|back)|contact|click|forward to|redeem now|apply now|limited (?:slots?|seats?|offer))\b/i,
};
type Idea = keyof typeof IDEA;

const PAIRS: (Omit<Rule, "re"> & { all: Idea[] })[] = [
  { id: "arrest", type: "Digital arrest", weight: 6, all: ["authority", "crime"], title: "It uses the police or courts to frighten you", why: "Police don't settle cases or take money over a call. Hang up and call your local station yourself." },
  { id: "crimeparcel", type: "Digital arrest", weight: 5, all: ["official", "crime"], title: "It links you to a crime", why: "Courier and phone companies don't investigate crimes or connect you to the police." },
  { id: "kin", type: "Family emergency", weight: 5, all: ["emergency", "money"], title: "It uses an emergency to get money", why: "Call the person, or someone near them, on a number you already have before sending anything." },
  { id: "kin2", type: "Family emergency", weight: 5, all: ["relation", "money"], title: "It uses your family to get money", why: "Call them on the number you already have before sending anything." },
  { id: "mistake", type: "Wrong transfer", weight: 5, all: ["mistake"], title: "It says money reached you by mistake", why: "Check your real balance in your bank app. If money did come, ask your bank to reverse it. Don't send it yourself." },
  { id: "lurefee", type: "Advance fee", weight: 5, all: ["lure", "charge", "money"], title: "It offers money, but you must pay first", why: "Real refunds, bonuses and loans never need a payment to release them." },
  { id: "luredetails", type: "Fake reward or refund", weight: 5, all: ["lure", "details", "give"], title: "It offers money in return for your details", why: "Check inside the company's own app. Don't enter details from a message." },
  { id: "lurepay", type: "Fake reward or refund", weight: 5, all: ["official", "lure", "money"], title: "It says to pay so you can receive money", why: "You never pay, approve or enter a PIN to receive money." },
  { id: "phish", type: "Identity theft", weight: 5, all: ["official", "details", "give", "threat"], title: "It threatens you to get your details", why: "Companies don't collect card, KYC or bank details by message. Open the official app instead." },
  { id: "askdetails", type: "Identity theft", weight: 3, all: ["official", "details", "give"], title: "It asks for bank, card or ID details", why: "Companies already have these. Open the official app or call the number on your card." },
  { id: "threatcontact", type: "Account block threat", weight: 5, all: ["official", "threat", "channel"], title: "It threatens to cut you off unless you contact them", why: "Use the number on your bill or card, or the official app, not the one in the message." },
  { id: "summon", type: "Digital arrest", weight: 5, all: ["authority", "channel"], title: "It claims to be the police or a court and wants you to respond", why: "Courts and police send written notices. They don't use recorded calls or ask you to press a key." },
  { id: "threatpay", type: "Pay now threat", weight: 5, all: ["official", "threat", "money"], title: "It says something is stuck until you pay", why: "Even a payment of a few rupees can expose your account. Pay only inside the official app." },
  { id: "lurejoin", type: "Fake offer", weight: 5, all: ["lure", "channel"], title: "It dangles a reward to get you to respond", why: "Look for the same offer inside the company's own app or website. If it isn't there, it's fake." },
  { id: "support", type: "Fake tech support", weight: 5, all: ["virus", "channel"], title: "It says your device is infected", why: "No company watches your device and calls you. They want remote access." },
  { id: "applink", type: "Harmful app", weight: 5, all: ["applink"], title: "It wants you to install an app from a link", why: "Install apps only from the Play Store or App Store." },
  { id: "profit", type: "Investment scam", weight: 5, all: ["profit"], title: "It promises fast profit", why: "No honest investment can promise returns. Profits shown on screen are often made up." },
  { id: "easywork", type: "Job or task scam", weight: 5, all: ["easywork"], title: "It offers easy money for little work", why: "These start with a small payout, then ask you to deposit more and more." },
  { id: "romance", type: "Romance or gift scam", weight: 5, all: ["romance", "money"], title: "A stranger wants money or gift cards", why: "Someone you've only met online who asks for money is almost always a scammer." },
  { id: "giftparcel", type: "Romance or gift scam", weight: 5, all: ["romance", "lure"], title: "A stranger says a gift is on its way", why: "Next comes a 'customs officer' asking for a fee. There is no parcel." },
];

/** Sentences that warn against sharing a code are a good sign, so they must not count as asking for one. */
const stripWarnings = (t: string) =>
  t.replace(/[^.!?\n]*\b(?:do not|don'?t|never|na|nahi|mat)\b[^.!?\n]{0,30}\b(?:share|disclose|reveal|tell|give|batay\w*|batao|bataen)\b[^.!?\n]*\b(?:otp|pin|cvv|password|code|anyone|kisi)\b[^.!?\n]*/gi, " ")
   .replace(/[^.!?\n]*\b(?:otp|pin|cvv|password|code)\b[^.!?\n]{0,40}\b(?:do not|don'?t|never|na|nahi|mat)\b[^.!?\n]{0,15}\b(?:share|disclose|batay\w*|batao)\b[^.!?\n]*/gi, " ")
   .replace(/[^.!?\n]*\bnever (?:ask|call)s?\b[^.!?\n]*/gi, " ");

export function check(raw: string, learned?: Memory): CheckResult {
  const text = roman(raw.slice(0, 5000));
  const body = stripWarnings(text);
  const signals: Signal[] = [];
  // A ride PIN or doorstep code is meant to be shared, unless it's said to cancel or refund something.
  const handover = /\b(?:driver|rider|(?:ride|trip|cab) (?:otp|pin|code)|delivery (?:agent|partner|person|boy|executive))\b/i.test(body) && !/\b(?:cancel|refund|call(?:er)?|verify)\b/i.test(body);
  for (const { re, ...r } of RULES) {
    const m = re.exec(body);
    if (m && !(r.id === "code" && handover)) signals.push({ ...r, quote: m[0].trim().slice(0, 110) });
  }
  for (const { all, ...r } of PAIRS) {
    if (signals.some((s) => s.type === r.type)) continue;
    const found = all.map((k) => IDEA[k].exec(body));
    if (found.every(Boolean)) signals.push({ ...r, quote: [...new Set(found.map((m) => m![0].trim().slice(0, 60)))].join(" ... ").slice(0, 110) });
  }
  // *401* and similar codes silently forward the victim's calls, including bank codes read aloud.
  const dial = /\*(?:\*)?(?:401|21|61|62|67|004|002)\*\d+#?/.exec(body);
  if (dial) signals.push({ id: "forward", type: "Call forwarding", weight: 6, title: "It asks you to dial a call-forwarding code", why: "This sends your calls to the scammer, who can then take over your accounts. Dial ##002# to cancel all forwarding.", quote: dial[0] });
  const details = extract({ id: "check", from: "scammer", text, at: 0 });

  const links = [...text.matchAll(/\bhttps?:\/\/\S+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/gi)].map((m) => inspectLink(m[0]));
  const known = signals.length > 0 || IDEA.official.test(body) || IDEA.lure.test(body) || IDEA.give.test(body) || IDEA.money.test(body);
  const bad = links.filter((l) => l.warnings.length).sort((a, b) => b.warnings.length - a.warnings.length)[0];
  if (bad) signals.push({ id: "link", type: "Fake website", weight: known ? 5 : Math.min(4, bad.warnings.length + 1), title: "The link looks suspicious", why: `${bad.host}: ${bad.warnings.join(", ")}.`, quote: bad.host });

  const asksMoney = /\b(?:pay|send|transfer|deposit|bhejo|bhejiye|bhej do|bharein|jama)\b/i.test(body);
  const target = details.find((d) => d.kind === "upi" || d.kind === "bank_account");
  if (asksMoney && target) signals.push({ id: "payto", type: "Payment request", weight: 2, title: "It asks you to pay a private account", why: "Check who this belongs to through a number you already trust before paying.", quote: target.value });
  const official = /\b(?:bank|officer|department|electricity|bijli|kyc|customer care|helpline|sim)\b|बिजली|बैंक|खाता|केवाईसी/i.test(body);
  const phone = details.find((d) => d.kind === "phone");
  if (official && phone && /\b(?:call|contact|sampark|phone)\b|संपर्क|कॉल/i.test(body) && signals.some((s) => s.id === "cutoff"))
    signals.push({ id: "callback", type: "Fake helpline", weight: 2, title: "It gives its own number to call", why: "Use the number on your bill, card or the company's app, not the one in the message.", quote: phone.value });

  if (learned) {
    const on = (at: number) => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const { id, script } = recall(text, learned);
    if (id) signals.push({ id: "known", type: id.title, weight: 6, title: "You've met this one before", why: `The same ${id.kind === "link" ? "website" : "contact or payment detail"} appeared in a scam you confirmed on ${on(id.at)}.`, quote: id.value });
    if (script) signals.push({ id: "script", type: script.title, weight: 5, title: "It follows a script you've seen before", why: `The wording closely matches a scam you confirmed on ${on(script.at)}.` });
  }

  signals.sort((a, b) => b.weight - a.weight);
  const score = signals.reduce((n, s) => n + s.weight, 0);
  const verdict: Verdict = score >= 5 ? "scam" : score >= 2 ? "careful" : "unclear";
  return { verdict, type: verdict === "unclear" ? "Not clear yet" : signals[0].type, signals, details, blackmail: signals.some((s) => s.id === "blackmail"),
    asks: links.length > 0 || details.some((d) => ["upi", "bank_account", "phone"].includes(d.kind)) || [IDEA.money, IDEA.details, IDEA.channel, IDEA.applink, /\b(?:otp|pin|password|login|log in|app|scan|₹|rs|rupaye|rupees)\b/i].some((re) => re.test(body)) };
}

export interface Answers { asks: boolean | null; unknown: boolean | null; pressure: boolean | null }
/** Works on any wording: a stranger who wants something is a scam until proven otherwise. */
export function judge(a: Answers): Verdict | null {
  if (a.asks && a.unknown) return "scam";
  if (a.asks === null || a.unknown === null || a.pressure === null) return null;
  return a.asks || a.pressure ? "careful" : "unclear";
}

export const VERDICT_TEXT: Record<Verdict, { title: string; lead: string }> = {
  scam: { title: "This looks like a scam", lead: "Don't pay, click, call back or share anything." },
  careful: { title: "Be careful with this one", lead: "It has warning signs. Check through a number or app you already trust before you do anything." },
  unclear: { title: "No known scam pattern found", lead: "That doesn't prove it's safe. New scams appear every day, so answer these three questions." },
};

export function shareText(r: CheckResult): string {
  return [`Scam warning: ${r.type}.`, ...r.signals.filter((s) => s.weight > 1).slice(0, 3).map((s) => `- ${s.title}. ${s.why}`), "Don't pay or share codes. If money is already gone, call 1930 at once."].join("\n");
}
