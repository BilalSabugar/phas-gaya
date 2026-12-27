import type { Lang } from "./types";
/** The invented caller for people without a microphone. `before` plays until the alarm, `after` once Kamla answers. */
export const SAMPLE_CALL: Record<Lang, { before: string[]; after: string[] }> = {
  hinglish: {
    before: ["Hello, kya main account holder se baat kar raha hoon?", "Main Inspector Rakesh Verma bol raha hoon, head office se.", "Aapke naam ek parcel mein drugs mile hain. Arrest warrant nikal chuka hai."],
    after: ["Madam, phone mat kaatna aur kisi ko batana mat. Yeh digital arrest hai.", "Case band karne ke liye turant ₹98,000 bhejiye. UPI ID hai clearance.desk@samplepay", "UPI nahi chalta toh account number likhiye 000123450077, IFSC SMPL0001234.", "Itna time kyun lag raha hai? Mera number 5550142210 hai, jaldi kijiye!", "Aap mazaak kar rahi hain kya? Main phone rakh raha hoon. Bye!"],
  },
  english: {
    before: ["Hello, am I speaking with the account holder?", "This is Inspector Rakesh Verma, calling from the head office.", "A parcel in your name was caught with drugs. An arrest warrant is ready."],
    after: ["Madam, do not disconnect the call and do not tell anyone. This is a digital arrest.", "To close the case, pay ₹98,000 now. The UPI ID is clearance.desk@samplepay", "If UPI is not working, write this account number 000123450077, IFSC SMPL0001234.", "Why is it taking so long? My number is 5550142210, do it quickly!", "Are you recording this? You are wasting my time. Goodbye!"],
  },
};
/** Kamla's first words when she is handed the phone. Spoken at once, while the caller is still there. */
export const PICK_UP: Record<Lang, string> = {
  hinglish: "Hello? Haan beta, ab phone mere paas hai. Zara zor se bolo, kaun bol raha hai?",
  english: "Hello? Yes beta, I have the phone now. Please speak loudly, who is this?",
};
