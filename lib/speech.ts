/**
 * Chrome writes spoken Hindi in Hindi script, English words included ("डिजिटल अरेस्ट").
 * The scam rules read Roman letters, so Hindi script is turned into the spellings they know.
 */
const WORDS: Record<string, string> = {
  // English words as Chrome spells them
  डिजिटल: "digital", अरेस्ट: "arrest", वारंट: "warrant", पुलिस: "police", सीबीआई: "cbi", कस्टम: "customs", कस्टम्स: "customs", नारकोटिक्स: "narcotics", साइबर: "cyber", क्राइम: "crime", ब्रांच: "branch", कोर्ट: "court",
  इंस्पेक्टर: "inspector", ऑफिसर: "officer", मैनेजर: "manager", डिपार्टमेंट: "department", हेड: "head", ऑफिस: "office", केस: "case", एफआईआर: "fir", जेल: "jail", ड्रग्स: "drugs", ड्रग: "drugs", पार्सल: "parcel", कूरियर: "courier", कुरियर: "courier", इलीगल: "illegal",
  बैंक: "bank", अकाउंट: "account", एकाउंट: "account", खाता: "account", खाते: "account", नंबर: "number", नम्बर: "number", कार्ड: "card", एटीएम: "atm", केवाईसी: "kyc", सिम: "sim", आधार: "aadhaar", पैन: "pan", यूपीआई: "upi", ओटीपी: "otp", पिन: "pin", पासवर्ड: "password", सीवीवी: "cvv", कोड: "code",
  ब्लॉक: "block", सस्पेंड: "suspend", अपडेट: "update", वेरिफिकेशन: "verification", वेरीफाई: "verify", वेरिफाई: "verify", लिंक: "link", क्लिक: "click", ऐप: "app", एप: "app", डाउनलोड: "download", इंस्टॉल: "install", एनीडेस्क: "anydesk", टीमव्यूअर: "teamviewer", स्कैन: "scan", स्क्रीनशॉट: "screenshot",
  पेमेंट: "payment", पे: "pay", ट्रांसफर: "transfer", डिपॉजिट: "deposit", डिपाजिट: "deposit", सिक्योरिटी: "security", फीस: "fee", चार्ज: "charge", चार्जेस: "charges", टैक्स: "tax", रिफंड: "refund", कैशबैक: "cashback", लॉटरी: "lottery", प्राइज: "prize", लोन: "loan", जॉब: "job", प्रॉफिट: "profit", इन्वेस्ट: "invest", गारंटीड: "guaranteed", रिटर्न: "return",
  फोन: "phone", फ़ोन: "phone", कॉल: "call", व्हाट्सएप: "whatsapp", टेलीग्राम: "telegram", वीडियो: "video", फोटो: "photo", इमरजेंसी: "emergency", एक्सीडेंट: "accident", हॉस्पिटल: "hospital", अर्जेंट: "urgent", रिकॉर्डिंग: "recording", रिकॉर्ड: "record", टाइम: "time", वेस्ट: "waste", मैडम: "madam", सर: "sir",
  कस्टमर: "customer", केयर: "care", डॉट: "dot", एट: "at", ऐट: "at", द: "the", दी: "the", रेट: "rate", ऑफ: "of", पेटीएम: "paytm", फोनपे: "phonepe", मनी: "money", लॉन्ड्रिंग: "laundering",
  // Hindi words the rules look for
  तुरंत: "turant", जल्दी: "jaldi", अभी: "abhi", बिजली: "bijli", गिरफ्तार: "arrest", गिरफ्तारी: "arrest", पैसा: "paisa", पैसे: "paise", रुपये: "rupaye", रुपए: "rupaye", रुपया: "rupaye", भेजो: "bhejo", भेजिए: "bhejiye", भेजिये: "bhejiye", भेज: "bhej", जमा: "jama", करो: "karo", करें: "karen", करिए: "kariye", कीजिए: "kijiye", करना: "karna", करवाना: "karwana",
  बताओ: "batao", बताइए: "bataiye", बताइये: "bataiye", बता: "bata", बताना: "batana", किसी: "kisi", को: "ko", मत: "mat", ना: "na", नहीं: "nahi", काटना: "kaatna", काटिए: "kaatna", काट: "kaat", कट: "kat", बंद: "band", हो: "ho", जाएगा: "jayega", जाएगी: "jayegi", जायेगा: "jayega", जायेगी: "jayegi", दीजिए: "dijiye", दो: "do", थाना: "thana", थाने: "thana", मुझे: "mujhe",
  आपका: "aapka", आपकी: "aapki", आपके: "aapke", आप: "aap", बेटा: "beta", बेटे: "bete", बेटी: "beti", बोल: "bol", रहा: "raha", रही: "rahi", हूं: "hoon", हूँ: "hoon", मैं: "main", से: "se", है: "hai", हैं: "hain", में: "mein", कौन: "kaun", समय: "samay", मजाक: "mazaak", मज़ाक: "mazaak", पागल: "pagal", घर: "ghar", बैठे: "baithe", कमाओ: "kamao", लाख: "lakh", करोड़: "crore", हजार: "hazaar", हज़ार: "hazaar",
};
const CONS: Record<string, string> = { क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", ळ: "l" };
const VOWEL: Record<string, string> = { अ: "a", आ: "aa", इ: "i", ई: "i", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o" };
const SIGN: Record<string, string> = { "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e" };
const NUKTA = "\u093c", HALANT = "\u094d";
const strip = (w: string) => w.normalize("NFC").replaceAll(NUKTA, "");
const KNOWN = new Map(Object.entries(WORDS).map(([k, v]) => [strip(k), v]));

function letters(word: string): string {
  let out = "";
  const cs = [...word];
  cs.forEach((c, i) => {
    if (CONS[c]) { out += CONS[c]; const n = cs[i + 1]; if (n && n !== HALANT && !SIGN[n]) out += "a"; }
    else out += VOWEL[c] ?? SIGN[c] ?? (c === "\u0902" || c === "\u0901" ? "n" : "");
  });
  return out;
}
const HINDI = /[\u0900-\u0963\u0971-\u097f]+/g;

/** Text the rules can read. Anything already in Roman letters is untouched. */
export const roman = (text: string): string =>
  /[\u0900-\u097f]/.test(text)
    ? text.normalize("NFC").replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/।/g, ".").replace(HINDI, (w) => KNOWN.get(strip(w)) ?? letters(strip(w)))
    : text;

const DIGIT: Record<string, string> = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", शून्य: "0", जीरो: "0", ज़ीरो: "0", एक: "1", दो: "2", तीन: "3", चार: "4", पांच: "5", पाँच: "5", छह: "6", सात: "7", आठ: "8", नौ: "9" };
const TIMES: Record<string, number> = { double: 2, triple: 3, डबल: 2, ट्रिपल: 3 };
const BANKS = "ybl|ibl|axl|apl|upi|paytm|ptsbi|ptyes|okaxis|okhdfcbank|okicici|oksbi|samplepay|demobank";

/** Turns payment IDs and numbers read out loud into the form people write. The other words are left as heard. */
export function tidy(heard: string): string {
  const words = heard.trim().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < words.length;) {
    let j = i, digits = "";
    for (; j < words.length; j++) {
      const w = words[j].toLowerCase().replace(/[.,]$/, ""), t = TIMES[w], next = words[j + 1]?.toLowerCase().replace(/[.,]$/, "");
      const one = (x = "") => DIGIT[x] ?? (/^\d$/.test(x) ? x : "");
      if (t && one(next)) { digits += one(next).repeat(t); j++; } else if (one(w)) digits += one(w); else break;
    }
    if (digits.length >= 6) { out.push(digits); i = j; } else out.push(words[i++]);
  }
  return out.join(" ")
    .replace(/(\S+(?:\s+(?:dot|डॉट)\s+\S+)*)\s+(?:at the rate(?: of)?|(?:एट|ऐट)\s+(?:द|दी)\s+रेट)\s+(\S+)/gi, (_, a: string, b: string) => `${id(a)}@${id(b)}`)
    .replace(new RegExp(`([a-z0-9][a-z0-9._-]*(?:\\s+dot\\s+[a-z0-9._-]+)*)\\s+at\\s+(${BANKS})\\b`, "gi"), (_, a: string, b: string) => `${id(a)}@${b.toLowerCase()}`);
}
const id = (s: string) => roman(s).replace(/\s+dot\s+/gi, ".").replace(/\s+/g, "").toLowerCase();
