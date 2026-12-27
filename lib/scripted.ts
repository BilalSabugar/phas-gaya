import type { TurnInput } from "./agent";
import { check } from "./check";
import { inspectLink } from "./evidence";
import { value } from "./learn";
import { matches } from "./network";
import { ploysIn, shortlist, weigh } from "./planner";
import { roman } from "./speech";
import { KIND_LABEL, LINKING, type Evidence, type Lang, type Strategy, type TurnEvent } from "./types";

type Intent = "leaving" | "accused" | "otp" | "app" | "link" | "threat" | "pay" | "personal" | "offer" | "intro" | "other";

const RULES: [Intent, RegExp][] = [
  ["leaving", /\b(bye|ending the call|phone rakh|rakh raha|goodbye|hang(ing)? up)\b/i],
  ["accused", /\b(record(ing)?|mazaak|joke|wast(e|ing)|kaun ho|who are you|robot|bot|ai\b|fake|jaan ?boojh|taking so long|itna time)/i],
  ["otp", /\b(otp|pin|password|cvv|card number|code)\b/i],
  ["app", /\b(any ?desk|team ?viewer|quick ?support|install|download|screen ?share)\b/i],
  ["pay", /(₹|\brs\b|rupee|\bpay|payment|paisa|bhej|deposit|transfer|upi|charge|fee|money|account number)/i],
  ["link", /(https?:|link|click|website|\.example|\.com)/i],
  ["threat", /\b(police|arrest|warrant|court|jail|drugs|crime|block|legal|kaat|cut)\b/i],
  ["offer", /\b(earn|income|profit|returns?|won|winner|lottery|prize|job|loan|invest\w*|telegram|refund|cashback|gift)\b/i],
  ["personal", /\b(name|naam|aadhaar|pan|address|date of birth|age|umar)\b/i],
  ["intro", /\b(hello|hi|dear|namaste|bol raha|calling from|i am)\b/i],
];

const LINES: Record<Lang, Record<Intent, string[]>> = {
  hinglish: {
    intro: ["Haan beta, kaun? Zara zor se bolo, mera Mithu tota bahut shor kar raha hai. Kahan se bol rahe ho?", "Achha achha, namaste beta! Aapka poora naam kya bataya? Main diary mein likh rahi hoon."],
    threat: ["Hai Ram! Beta mera BP badh gaya. Aap mujhe bachaoge na? Bolo kya karna hai, main pen dhoondh rahi hoon.", "Arre police mat bhejna beta, ghar bikhra pada hai! Aapka number do, main dobara phone karungi agar line kat gayi.", "Beta main toh sirf sangeet sikhati thi, parcel toh pados wale Sharma ji mangwate hain. Aap kaunse office mein baithte ho?"],
    pay: ["Haan haan, bhejti hoon beta. Kahan bhejna hai? Dheere dheere bolo, chashma kitchen mein reh gaya.", "Beta UPI mein laal rang ka kuch aa raha hai. Koi bank account number bhi hai kya, bank wale bhaiya se karwa dungi?", "Maine likh liya, par yeh beech wala akshar 'p' hai ya 'b'? Ek baar poora phir se bolo na.", "Ruko beta, phone pe toh bhatije ki shaadi ki photo khul gayi. Paise wala button kaunsa hai?"],
    otp: ["Haan aaya hai message, likha hai char... arre cooker ki seeti! Ek minute beta. Aap line pe ho na?", "Beta isme toh bahut saare number hain, gas wale ka bhi message hai. Aap apna number do, main padh ke phone karti hoon.", "Chashma mil gaya! Arre, message gayab ho gaya. Dobara bhejoge?"],
    link: ["Beta yeh neela wala likha hua dabaya toh radio chalu ho gaya. Link ke bina ho sakta hai kya?", "Yeh khul nahi raha, gol gol ghoom raha hai. Koi number pe seedha baat kar loon kya?"],
    app: ["App? Woh toh mera bhatija daalta hai, Sunday ko aata hai. Koi aur tareeka batao na beta.", "Beta isme likha hai jagah nahi hai, 4000 bhajan rakhe hain. Kaunsa bhajan hataun?"],
    personal: ["Mera naam Kamla hai beta, sab Kamla aunty bulate hain. Aapka shubh naam? Aur office ka number?"],
    offer: ["Wah beta, itna paisa! Company ka poora naam kya hai? Main Sharma ji ko bhi bataungi.", "Sach mein beta? Mujhe kya karna hoga? Koi number do jahan main samajh sakoon.", "Beta mere paas toh passbook hai. Paise pehle aap bhejoge ya main? Kahan se aayenge?"],
    accused: ["Arre naaraz mat ho beta, budhape mein haath kaanpte hain. Bas ho gaya, ek baar phir se number bolo?", "Kaisi baat karte ho beta! Main sach mein kar rahi hoon. Aapke bade sahab ka number do, unse bhi maafi maang loon.", "Beta gussa mat karo, paani pi lo. Kahan tak pahunche the hum?"],
    leaving: ["Arre beta ruko, chai toh pi ke jaate! Achha, khush raho. Mithu, bye bolo."],
    other: ["Haan haan, samajh gayi. Matlab nahi samjhi. Phir se bolo beta?", "Achha! Aur yeh karne ke baad kya hoga beta?", "Ek minute beta, darwaze pe doodh wala hai. Haan, ab bolo, kya likhna tha?", "Beta awaaz kat rahi hai. Koi doosra number hai aapka?"],
  },
  english: {
    intro: ["Yes beta, who is this? Speak loudly, my parrot Mithu is making so much noise. Which office are you calling from?", "Oh very nice, hello beta! What was your full name? I am writing it in my diary."],
    threat: ["Hai Ram! My blood pressure is going up. You will save me, no? Tell me what to do, I am finding a pen.", "Please don't send police beta, the house is a mess! Give me your number, I will call back if the line cuts.", "But beta I only taught music in school. Which office do you sit in?"],
    pay: ["Yes yes, I will send it beta. Where to send? Say it slowly, my glasses are in the kitchen.", "Beta the UPI is showing something red. Do you have a bank account number also? The bank man will help me.", "I wrote it down, but is that middle letter 'p' or 'b'? Say the whole thing once more, no?", "Wait beta, my nephew's wedding photo has opened. Which one is the money button?"],
    otp: ["Yes a message came, it says four... arre, the pressure cooker! One minute beta. You are on the line, no?", "Beta there are so many numbers, one is from the gas man also. Give me your number, I will read it and call.", "I found my glasses! Oh, now the message is gone. Can you send it again?"],
    link: ["Beta I pressed the blue writing and the radio started. Can we do it without the link?", "It is only going round and round. Is there a number where I can talk to you directly?"],
    app: ["App? My nephew does that, he comes on Sunday. Tell me some other way, beta.", "Beta it says there is no space, I have 4000 bhajans. Which bhajan should I remove?"],
    personal: ["My name is Kamla beta, everyone calls me Kamla aunty. And your good name? And your office number?"],
    offer: ["Wah beta, so much money! What is the full name of the company? I will tell Sharma ji also.", "Really beta? What do I have to do? Give me a number where someone can explain.", "Beta I have only a passbook. You will send money first or me? Where will it come from?"],
    accused: ["Don't be angry beta, my hands shake at this age. Almost done, tell me the number once more?", "What are you saying beta! I am really trying. Give me your senior's number, I will say sorry to him also.", "Drink some water beta. Now, where had we reached?"],
    leaving: ["Arre beta wait, at least have tea before going! Okay, be happy. Mithu, say bye."],
    other: ["Yes yes, I understood. Meaning, I did not understand. Say it again beta?", "Achha! And after doing this, what will happen beta?", "One minute beta, the milkman is at the door. Yes, now tell me, what should I write?", "Your voice is breaking beta. Do you have some other number?"],
  },
};

const TACTIC: Record<Intent, [Strategy["phase"], string, string]> = {
  intro: ["hook", "Be friendly and ask who is calling", "The caller is still setting up the story, so a warm target keeps them talking."],
  threat: ["hook", "Panic a little and ask to be saved", "Threats work on frightened people. Looking frightened keeps the caller confident."],
  pay: ["extract", "Agree to pay, then hit a small obstacle", "A willing payer with a problem makes the caller offer more payment details."],
  otp: ["stall", "Start reading the code, then get interrupted", "The code is never shared, but being this close keeps the caller waiting."],
  link: ["stall", "Struggle with the link without opening it", "Failing with the link pushes the caller towards a phone number or account."],
  app: ["stall", "Fail to install the app", "Remote access apps are never installed. The delay costs the caller time."],
  offer: ["bait", "Act excited and ask who is behind it", "An eager target gets the caller to name a company, a contact or a payment account."],
  personal: ["bait", "Give a first name only and ask for theirs", "Swapping questions gets a name or office without giving anything away."],
  accused: ["bait", "Apologise and nearly comply", "The caller doubts Kamla, so she becomes ordinary and cooperative."],
  leaving: ["wind_down", "Say a warm goodbye", "The caller is giving up. There is nothing more to learn."],
  other: ["stall", "Misunderstand and ask again", "Repeating the story costs time and may reveal new details."],
};

function scamType(text: string): string {
  if (/arrest|cyber crime|drugs|parcel|warrant/i.test(text)) return "Digital arrest";
  if (/kyc/i.test(text)) return "Bank KYC expiry";
  if (/bijli|electricity|power/i.test(text)) return "Electricity cut threat";
  return check(text).type;
}

/** Rule-based stand-in used when no AI key is set or the AI call fails. */
export function runScripted(input: TurnInput, fresh: Evidence[], emit: (e: TurnEvent) => void): void {
  const log = (tool: string, text: string) => emit({ type: "log", item: { at: Date.now(), tool, text } });
  const callers = input.messages.filter((m) => m.from === "scammer").map((m) => m.text);
  const last = [...input.messages].reverse().find((m) => m.from === "scammer")!;
  if (check(callers.join("\n")).blackmail) {
    emit({ type: "strategy", strategy: { phase: "stand_down", scamType: "Blackmail", tactic: "Stop replying", reason: "Baiting a blackmailer can make them act on the threat. Save the messages, block them and report it.", suspicion: 0 } });
    emit({ type: "close", reason: "Blackmail: stop replying, save the messages and report it" });
    return;
  }
  const intent = RULES.find(([, re]) => re.test(roman(last.text)))?.[0] ?? "other";
  const [phase, tactic, reason] = TACTIC[intent];
  const accusations = callers.filter((t) => RULES[1][1].test(roman(t))).length;
  const suspicion = Math.min(95, 8 + accusations * 30 + Math.max(0, callers.length - 4) * 4 + (intent === "leaving" ? 20 : 0));
  const used = new Set(input.messages.filter((m) => m.from === "kamla").map((m) => m.text));
  const bank = LINES[input.lang];
  // Each line is judged by what it won before and by how well its ploy fits this moment.
  const past = new Map(input.lessons?.lines.map((l) => [l.text, l]));
  const weighed = weigh({ messages: input.messages, evidence: input.evidence, suspicion, lessons: input.lessons });
  const fit = (l: string) => { const p = ploysIn(l); return weighed.find((w) => p.includes(w.ploy)); };
  const rank = (l: string) => value(past.get(l) ?? { tries: 0, won: 0, kept: 0 }) * 100 + (fit(l)?.score ?? 0) * 0.2;
  const own = bank[intent].map((l, i) => ({ l, i })).sort((x, y) => rank(y.l) - rank(x.l) || x.i - y.i).map((x) => x.l);
  const reply = [...own, ...bank.other, ...bank.accused].find((l) => !used.has(l)) ?? bank.other[callers.length % bank.other.length];
  emit({ type: "strategy", strategy: { phase, tactic, reason, suspicion, scamType: scamType(roman(callers.join(" "))), options: shortlist(weighed, fit(reply)?.ploy) } });

  for (const e of fresh) {
    if (e.kind === "link") { const r = inspectLink(e.value); log("Link inspected", `${r.host}: ${r.warnings.join(", ") || "no obvious warning signs"}`); }
    if (LINKING.includes(e.kind)) {
      const hits = matches(e.kind, e.value, input.cases, input.id);
      log("Network check", hits.length ? `${KIND_LABEL[e.kind]} appears in ${hits.length} other case${hits.length > 1 ? "s" : ""}` : `${KIND_LABEL[e.kind]} is new`);
    }
  }

  const why = past.get(reply);
  if (why?.won) log("Learned", `This reply won a new detail ${why.won} of ${why.tries} time${why.tries > 1 ? "s" : ""} before`);
  if (intent === "leaving") emit({ type: "close", reason: "The caller gave up and left" });
  emit({ type: "reply", text: reply });
}
