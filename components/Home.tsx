import type { Scenario } from "@/lib/scenarios";
import type { Memory } from "@/lib/learn";
import type { Lang } from "@/lib/types";
import Checker from "./Checker";
import Kamla from "./Kamla";
import type { Prefill } from "./Rescue";

export default function Home({ ai, lang, shared, memory, onRemember, onLang, onStart, onPlay, onHandOver, onLost, onListen, onSample, scenarios }: {
  onListen: () => void; onSample: () => void;
  ai: boolean | null; lang: Lang; shared: string; memory: Memory; onRemember: (t: string) => void; onLang: (l: Lang) => void; onStart: () => void; onPlay: (s: Scenario) => void;
  onHandOver: (t: string) => void; onLost: (p: Prefill | null) => void; scenarios: Scenario[];
}) {
  return (
    <main>
      <section className="hero">
        <svg className="rays" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g>{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0L-24 -300L24 -300z" transform={`rotate(${i * 22.5})`} />)}</g>
        </svg>
        <div className="hero-text">
          <h1>Scam call? Kamla will take it.</h1>
          <p>Put the caller on speaker. Kamla listens, warns you the moment it&apos;s a scam, then takes over and talks to them herself.</p>
          <div className="row"><button className="btn red big" onClick={onListen}>Listen to my call</button><button className="btn ghost big" onClick={onSample}>Play a sample call</button></div>
          <fieldset className="seg"><legend>The call is in</legend>
            {(["hinglish", "english"] as Lang[]).map((l) => (
              <label key={l}><input type="radio" name="call-lang" checked={lang === l} onChange={() => onLang(l)} /><span>{l === "hinglish" ? "Hindi or Hinglish" : "English"}</span></label>
            ))}
          </fieldset>
          <p className="small">Use a second device, such as a laptop with Chrome, beside the phone. Chrome sends the sound to Google to turn it into words{ai ? ", and the words go to Google Gemini to spot scams and write Kamla's replies. Google may use them to improve its products." : "."} No sound is recorded.</p>
        </div>
        <div className="hero-art"><Kamla mood="sly" follow /><span className="plate">Kamla Aunty, 68</span></div>
      </section>
      <section className="message"><div><h2>Got a message instead?</h2><p>Paste it here before you reply, click or pay.</p></div>
        <Checker ai={ai} shared={shared} memory={memory} onRemember={onRemember} onHandOver={onHandOver} onLost={onLost} /></section>
      <section className="lost"><h2>Already sent money?</h2><p>Quick action gives the best chance of stopping the transfer. Get the steps in order, and a complaint written for you.</p><button className="btn yellow" onClick={() => onLost(null)}>Get help now</button></section>
      <section className="reels" aria-labelledby="reels-h">
        <div className="reels-top"><div><h2 id="reels-h">Watch her waste a scammer's time</h2>
          <p>Kamla sounds like the perfect victim. {ai === false ? "She is a software decoy that" : "She is an AI agent that"} keeps scammers busy, gets them to reveal where the money goes, and writes the case file.</p></div>
          <fieldset className="seg"><legend>Kamla speaks</legend>
            {(["hinglish", "english"] as Lang[]).map((l) => (
              <label key={l}><input type="radio" name="lang" checked={lang === l} onChange={() => onLang(l)} /><span>{l === "hinglish" ? "Hinglish" : "English"}</span></label>
            ))}
          </fieldset></div>
        <div className="reel-grid">
          {scenarios.map((s) => (
            <button key={s.id} className="reel" onClick={() => onPlay(s)}><strong>{s.title}</strong><span>{s.blurb}</span><em>Watch this scam fail</em></button>
          ))}
          <button className="reel own" onClick={onStart}><strong>Try to scam her</strong><span>Play the scammer yourself, by text or voice.</span><em>Start</em></button>
        </div>
        <p className="small">The recorded callers and their numbers are invented.{ai === false && " Running in scripted mode: her replies and tactics come from written rules, not live AI."}</p>
      </section>
      <section className="install"><h2>One tap from WhatsApp</h2><p>On Android, open this page in Chrome and choose <b>Add to Home screen</b>, then <b>Install</b>. After that, hold any suspicious message, tap <b>Share</b> and pick Phas Gaya. On iPhone, copy the message and use <b>Paste and check</b>.</p></section>
    </main>
  );
}
