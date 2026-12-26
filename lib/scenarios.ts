export interface Scenario { id: string; title: string; blurb: string; opener: string; lines: string[] }

/** Scammer side of the recorded demos. Every identifier is invented. */
export const SCENARIOS: Scenario[] = [
  {
    id: "arrest", title: "Digital arrest", blurb: "Fake police say a parcel in your name had drugs.",
    opener: "Hello, main Inspector Rakesh Verma bol raha hoon, Cyber Crime Branch se. Aapke naam ek parcel mein drugs mile hain.",
    lines: [
      "Hello, main Inspector Rakesh Verma bol raha hoon, Cyber Crime Branch se. Aapke naam ek parcel mein drugs mile hain.",
      "Madam yeh serious matter hai. Aap digital arrest mein hain. Phone mat kaatna, kisi ko batana mat.",
      "Case number CB/4471 hai. Clearance ke liye turant ₹98,000 security deposit karna hoga.",
      "UPI se bhejiye, ID hai clearance.desk@samplepay. Jaldi kijiye, warrant nikal raha hai.",
      "Itna time kyun lag raha hai? UPI nahi chalta toh account number likhiye 000123450077, IFSC SMPL0001234.",
      "Mera direct number 5550142210 hai. Paisa bhejo warna 1 ghante mein police ghar aayegi!",
      "Aap time waste kar rahi hain! Abhi screenshot bhejo payment ka!",
      "Kaun ho tum? Tum mazaak kar rahi ho kya? Bye!",
    ],
  },
  {
    id: "kyc", title: "Bank KYC expiry", blurb: "Your account closes today unless you click a link.",
    opener: "Dear customer, your Bharat Bank account will be blocked today. Update KYC at http://bharat-bank-kyc.example/update",
    lines: [
      "Dear customer, your Bharat Bank account will be blocked today. Update KYC at http://bharat-bank-kyc.example/update",
      "Madam I am Amit from Bharat Bank head office. Please open the link and fill your card number.",
      "If the link is not opening, install AnyDesk and tell me the 9 digit code.",
      "OK leave it. An OTP has come on your phone, tell me the OTP quickly.",
      "Then pay ₹10 verification charge to kyc.update@samplepay and your account will be active.",
      "Call me on 5550118845 if you have a problem. Do it now, only 10 minutes are left!",
      "Why are you taking so long? Are you recording this? I am ending the call.",
    ],
  },
  {
    id: "bijli", title: "Electricity cut", blurb: "Power goes at 9:30 tonight unless you pay an officer.",
    opener: "Dear consumer, aapki bijli aaj raat 9:30 baje kaat di jayegi. Turant electricity officer ko call karein 5550166021",
    lines: [
      "Dear consumer, aapki bijli aaj raat 9:30 baje kaat di jayegi. Turant electricity officer ko call karein 5550166021",
      "Haan madam, main officer Suresh bol raha hoon. Pichle mahine ka bill update nahi hua hai.",
      "Sirf ₹15 ka payment karna hai system update ke liye. UPI bijli.bill@demobank par bhejiye.",
      "Madam OTP aaya hoga, woh bataiye jaldi.",
      "Link se bhi kar sakti hain, bill-update-now.example kholiye.",
      "Aap jaan boojh kar time waste kar rahi hain. Main phone rakh raha hoon.",
    ],
  },
];
