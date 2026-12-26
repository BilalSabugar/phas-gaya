# Phas Gaya

**Hand a scammer over to Kamla aunty, a decoy who wastes their time and collects the evidence.**

*Phas gaya* is Hindi for "got trapped".

> **Current status:** the public demo runs in scripted mode, where written rules choose Kamla's replies and tactics. The Claude agent described below is in the code and tested against a stand-in API, but has not yet been tested with the live service. Adding an API key switches it on.

## The problem

Indians reportedly lost about ₹22,495 crore to cybercrime in 2025 ([ThePrint](https://theprint.in/india/cybercrime-saw-24-spike-in-2025-indians-lost-rs-22495-crore-mainly-in-investment-scams/2859930)). Most tools stop at a warning. The person blocks the number, and the scammer moves on to the next victim with their payment IDs and bank accounts still working.

## The solution

Kamla is an invented 68-year-old who sounds like the perfect victim. The agent behind her:

1. **Works out the scam** and picks a tactic for each reply, changing it as the caller gets pushy or suspicious.
2. **Uses up the caller's time** with believable delays.
3. **Draws out evidence:** UPI IDs, bank accounts, phone numbers, links, names.
4. **Checks each detail** against other cases and shows the connections on a map.
5. **Writes a case file** the user can attach to a report.

You can play the scammer by text or voice, watch a recorded scam, or paste in a real scam message and copy Kamla's answers back.

## How the AI agent works

```
caller's message
  -> pattern extraction (UPI, phone, account, IFSC, link, amount)
  -> Claude chooses and calls tools, sees the results, and repeats (at most 5 steps)
       set_strategy     phase, tactic, reason, how suspicious the caller is
       record_evidence  rejected unless the caller really said it
       check_network    looks for the same detail in other cases
       inspect_link     reads the address only, never opens it
       close_case       ends the chat when there is nothing left to learn
  -> Kamla's reply
```

Every action streams to the "Inside her head" panel as it happens.

If there is no API key, or the AI call fails, a rule-based version replies instead. The app always labels which one is running.

### Safeguards

- Kamla never gives out an OTP, PIN, card or account number, not even a made-up one.
- She never opens links, installs apps or claims to have sent money.
- The caller's messages are treated as content, not instructions.
- If the contact looks genuine, the agent is told to stand down.
- Evidence the caller never said is rejected in code, not only by the prompt.

## Run it

Needs Node 20.9 or later.

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for the AI agent
npm run dev
```

```bash
npm test            # engine tests, and the agent loop against a stand-in API
npm run typecheck
npm run build
```

## Deploy on Vercel

1. Push this folder to a public GitHub repository. `.env.local` is ignored by git.
2. Import the repository in Vercel. It detects Next.js by itself.
3. Deploy. With no settings it runs in scripted mode.
4. To turn on the AI, add `ANTHROPIC_API_KEY` under Settings, Environment Variables, and redeploy. Set a spend limit in the Claude Console first. The app limits messages per visitor, but only as a best effort.

## Limits

- It does not intercept phone calls. Voice runs in the browser, and speech input works best in Chrome, which may send audio to Google for transcription.
- It does not file reports. Users report at [cybercrime.gov.in](https://cybercrime.gov.in) or call 1930.
- Cases are saved in the visitor's own browser. When the AI is on, messages are sent to Anthropic's API to write replies.
- The other cases on the network map are invented samples. Linking real cases between users would need a shared database.
- Captured details are leads, not proof. Scammers often use other people's accounts.

## Built with

Next.js, React, TypeScript, the Anthropic SDK (Claude Opus 5.6) and the browser's Web Speech API.
