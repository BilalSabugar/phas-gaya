import type { Scenario } from "@/lib/scenarios";
import type { Lang } from "@/lib/types";
import Kamla from "./Kamla";

export default function Home({ ai, lang, onLang, onStart, onPlay, scenarios }: {
  ai: boolean | null; lang: Lang; onLang: (l: Lang) => void; onStart: () => void; onPlay: (s: Scenario) => void; scenarios: Scenario[];
}) {
  return (
    <main>
      <section className="hero">
        <svg className="rays" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0L-24 -300L24 -300z" transform={`rotate(${i * 22.5})`} />)}
        </svg>
        <div className="hero-text">
          <h1>Scammers call. Kamla aunty picks up.</h1>
          <p>She sounds like the perfect victim. {ai === false ? "She is a software decoy that" : "She is an AI agent that"} wastes a scammer&apos;s time, gets them to reveal where the money goes, and builds the evidence against them.</p>
          <div className="row">
            <button className="btn red" onClick={onStart}>Try to scam her</button>
            <button className="btn ghost" onClick={() => onPlay(scenarios[0])}>Watch a scam fail</button>
          </div>
          <fieldset className="seg"><legend>Kamla speaks</legend>
            {(["hinglish", "english"] as Lang[]).map((l) => (
              <label key={l}><input type="radio" name="lang" checked={lang === l} onChange={() => onLang(l)} /><span>{l === "hinglish" ? "Hinglish" : "English"}</span></label>
            ))}
          </fieldset>
          {ai === false && <p className="note">Running in scripted mode: her replies and tactics come from written rules, not live AI.</p>}
        </div>
        <div className="hero-art"><Kamla mood="sly" /><span className="plate">Kamla Aunty, 68</span></div>
      </section>
      <section className="reels" aria-labelledby="reels-h">
        <h2 id="reels-h">Pick a scam and watch it unravel</h2>
        <div className="reel-grid">
          {scenarios.map((s) => (
            <button key={s.id} className="reel" onClick={() => onPlay(s)}>
              <strong>{s.title}</strong><span>{s.blurb}</span><em>Play this scam</em>
            </button>
          ))}
        </div>
        <p className="small">These three callers are recorded and every number in them is invented. Kamla&apos;s side runs live.</p>
      </section>
      <section className="real">
        <h2>Got a real scam message?</h2>
        <p>Start a chat, paste what the scammer wrote, and copy Kamla&apos;s answer back to them. Never send money, codes or your own details. If money has already gone, call <a href="tel:1930">1930</a> straight away.</p>
        <button className="btn yellow" onClick={onStart}>Hand it to Kamla</button>
      </section>
    </main>
  );
}
