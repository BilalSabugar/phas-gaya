# Phas Gaya

**Scam call? Put it on speaker. Kamla aunty listens, warns you the moment it turns into a scam, then takes over and talks to the scammer herself.**

*Phas gaya* is Hindi for "got trapped".

**Try it live: [phas-gaya.vercel.app](https://phas-gaya.vercel.app)**

> **Two modes:** with a Gemini key, Kamla is an AI agent that plans, uses tools and writes her own replies. Without one, or if Gemini is unavailable, written rules choose her replies. The screen always shows which one is running.

## The problem

Indians reportedly lost about ₹22,495 crore to cybercrime in 2025 ([ThePrint](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930)). Most tools stop at a warning. The person blocks the number, and the scammer moves on to the next victim with their payment IDs and bank accounts still working.

## The solution

### Kamla, take the call

1. **Listen.** The caller is on speaker beside a laptop running Phas Gaya. Their words appear on screen as they speak.
2. **Warn.** Each trick is named as it is used: claims to be official, makes a threat, demands secrecy. When it becomes a scam the screen turns red and says why.
3. **Take over.** One tap hands the call to Kamla. She listens, thinks and answers out loud by herself, and keeps the scammer talking.
4. **Collect.** UPI IDs, account numbers and phone numbers go into a case file as the scammer says them.

No microphone? **Play a sample call** shows the whole thing with an invented caller.

Two things listen at once. Rules on the device react instantly and read Hindi in either script. Gemini reads the same words every few seconds, because rules miss new wording. The AI can raise the alarm but can never switch it off.

Phas Gaya also helps at the other stages of a scam:

1. **Is this a scam?** Paste a message, or share it straight from WhatsApp on Android. It explains each warning sign in plain words. The check runs on the device and the message is not sent anywhere.
2. **Money already gone?** The steps to take, in order, starting with 1930, plus a complaint written from the details entered.
3. **Hand them to Kamla.** She plays the perfect victim, uses up the scammer's time, and draws out UPI IDs, accounts, phone numbers and links.
4. **Case file and network.** Everything the scammer revealed in their own words, with links between a person's own cases.
5. **Learn from every scammer.** Kamla studies how each one behaves and uses it on the next. See below.

There is also a practice mode, where anyone can play the scammer by text or voice. Practice cases are marked as practice and are never mixed with real ones.

### How well the check works

Known scam wording is caught by rules. We tested on batches of messages written after the rules: on the last one, the rules alone flagged 6 of 15 scams and raised no alarm on 10 genuine messages. Rules cannot recognise every new wording, so the app never says a message is safe because nothing matched. It asks three questions instead: does it want something, do you know the sender for certain, and are you being pressured. A stranger who wants something is treated as a scam.

These are small, self-written batches, not an independent benchmark.

## How it learns

Each conversation is broken down into the scammer's moves, such as claiming to be official, threatening, rushing, or giving a place to pay. The case file shows that path and which of Kamla's replies made them reveal a detail. This is used in three ways:

- **The checker** remembers the numbers, accounts, links and wording of confirmed scams, and flags them when they return, even with the names and amounts changed.
- **Kamla's replies** are ranked by what drew out new details before. In AI mode, the agent is told which approaches have worked.
- **Her next step** takes account of the move that usually follows the scammer's latest one.

Safeguards against learning the wrong thing:

- Real cases teach nothing until the person confirms they were scams, and any case can be forgotten.
- Practice runs only improve practice replies. They never affect the checker or real cases.
- Government sites, major platforms and toll-free helplines are never remembered as bad, because scammers often quote them.
- Lessons stay in the person's own browser. They are not shared between users.

We taught it 9 scams that the rules had missed. It then caught 9 of 9 altered copies, up from 0, and raised no alarm on 9 genuine look-alikes. It caught 0 of 9 that were completely reworded. We wrote these messages ourselves, so this is a small check and not a benchmark. The learning is counting and matching, not a trained model.

## How the AI agent works

```
caller's message
  -> pattern extraction (UPI, phone, account, IFSC, link, amount)
  -> planner scores nine ploys against the caller's move, the missing evidence, their suspicion and past cases
  -> Gemini chooses and calls tools, sees the results, and repeats (at most 5 steps)
       set_strategy     phase, ploy, tactic, reason, suspicion, and her reply
       record_evidence  rejected unless the caller really said it
       check_network    looks for the same detail in other cases
       inspect_link     reads the address only, never opens it
       close_case       ends the chat when there is nothing left to learn
  -> safety check: stops any reply with an invented number, a claim that money was sent, or a repeat
  -> Kamla's reply
```

Every action streams to the "Inside her head" panel as it happens.

If there is no API key, or the AI call fails, a rule-based version replies instead. The app always labels which one is running.

### Safeguards

- Kamla never gives out an OTP, PIN, card or account number, not even a made-up one.
- She never opens links, installs apps or claims to have sent money.
- The caller's messages are treated as content, not instructions.
- When a message looks genuine, Kamla steps back with one fixed line, so the AI can never agree to anything for the user.
- Blackmail is never baited. This is a fixed rule and not left to the AI. Kamla stops and the person is told to save the messages and report it.
- If the contact looks genuine, the AI agent is told to stand down.
- Evidence the caller never said is rejected in code, not only by the prompt.

### How well the call listener works

We wrote ten short calls the rules had not seen, five scams and five ordinary ones, in English, Hinglish and Hindi. The AI flagged 5 of 5 scams and none of the ordinary calls. The rules alone flagged none of the five scams, and wrongly flagged a cab driver asking for a ride PIN, which we then fixed. We tested with typed text, so this does not measure speech recognition on a noisy line, and it is a small self-written check, not a benchmark.

## Run it

Needs Node 20.9 or later.

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY for the AI agent
npm run dev
```

```bash
npm test            # checker, engine, and the agent loop against a stand-in API
npm run typecheck
npm run build
```

## Deploy on Vercel

1. Push this folder to a public GitHub repository. `.env.local` is ignored by git.
2. Import the repository in Vercel. It detects Next.js by itself.
3. Deploy. With no settings it runs in scripted mode.
4. To turn on the AI, add `GEMINI_API_KEY` under Settings, Environment Variables, and redeploy. If billing is on for the key, set a spend limit first. The app limits messages per visitor, but only as a best effort.

## What we checked with the real AI

We played about twenty conversations, some of them repeats, against the live Gemini service: scams in Hindi and English, an attempt to make her reveal her instructions, blackmail, and genuine messages. She drew out UPI IDs, a bank account, an IFSC code and a phone number, gave away no card, OTP or Aadhaar number, and ended the blackmail chat at once. The first round showed that she confirmed a real dentist appointment for the user. We fixed that and she did not do it again. This is a small manual check, not a benchmark, and AI replies vary.

## Limits

- It cannot join a phone call. The caller must be on speaker beside a second device, because a phone usually can't listen to its own call.
- Speech input works best in Chrome, which sends audio to Google to turn it into words. It can mishear, and it cannot tell the caller's voice from yours, so stay quiet once Kamla is listening. Words heard before she takes over are marked in the case file.
- While listening with the AI on, the words are sent to Gemini to look for a scam. No sound is recorded, and the words are only saved, in your own browser, if Kamla takes the call.
- It does not file reports. Users report at [cybercrime.gov.in](https://cybercrime.gov.in) or call 1930.
- Sharing from WhatsApp needs the app installed from Chrome on Android. On iPhone, copy and paste.
- Messages handed to Kamla go to the app's server to get a reply. They are not stored there.
- Cases are saved in the visitor's own browser. When the AI is on, messages handed to Kamla are sent to Google's Gemini API to write replies. On Gemini's free tier, Google may use them to improve its products. The app says so before the hand-over.
- The other cases on the network map are invented samples. Linking real cases between users would need a shared database.
- Gemini's free tier allows 15 requests a minute for each model. Most replies need one request. When the limit is reached, Kamla uses a scripted reply and the screen says so.
- Captured details are leads, not proof. Scammers often use other people's accounts.

## Built with

Next.js, React, TypeScript, Google's Gemini API (Gemini 3.5 Flash-Lite, with 3.1 Flash-Lite as backup) and the browser's Web Speech API.
