export type Mood = "calm" | "worried" | "sly" | "talking";

/** Kamla, drawn in flat matchbox-label style. Light comes from the left. */
export default function Kamla({ mood = "calm", className }: { mood?: Mood; className?: string }) {
  const brow = mood === "worried" ? ["M136 156q18-14 38-6", "M226 150q20-8 38 6"] : mood === "sly" ? ["M136 158q20-6 38 0", "M226 142q20-14 38-2"] : ["M136 154q20-12 38-4", "M226 150q18-8 38 4"];
  const mouth = mood === "worried" ? <ellipse cx="200" cy="250" rx="12" ry="9" fill="#7a1420" />
    : mood === "talking" ? <path d="M180 243q20 6 40 0q-4 22-20 22t-20-22z" fill="#7a1420" />
    : mood === "sly" ? <path d="M178 248q26 16 48-8" fill="none" stroke="#7a1420" strokeWidth="6" strokeLinecap="round" />
    : <path d="M176 244q24 20 48 0" fill="none" stroke="#7a1420" strokeWidth="6" strokeLinecap="round" />;
  return (
    <svg viewBox="0 0 400 440" className={className} role="img" aria-label="Kamla aunty, a grandmother in round glasses holding a phone">
      <circle cx="292" cy="112" r="42" fill="#b9bcc4" /><path d="M292 70a42 42 0 0 1 20 79a60 60 0 0 0-20-79z" fill="#8f939e" />
      <g fill="#fff"><circle cx="262" cy="84" r="9" /><circle cx="276" cy="72" r="9" /><circle cx="294" cy="67" r="9" /><circle cx="312" cy="73" r="9" /><circle cx="326" cy="86" r="9" /></g>
      <path d="M22 440c4-92 60-128 122-138h112c66 10 118 46 122 138z" fill="#0c6b62" />
      <path d="M256 302c66 10 118 46 122 138H262c14-50 14-96-6-138z" fill="#084d47" />
      <path d="M160 260h80v52q-40 38-80 0z" fill="#b8733f" />
      <path d="M96 190c0-84 44-130 104-130s104 46 104 130c0 74-50 116-104 116S96 264 96 190z" fill="#d99155" />
      <path d="M200 60c60 0 104 46 104 130 0 74-50 116-104 116 54-20 76-62 76-122S248 80 200 60z" fill="#bf7941" />
      <path d="M92 196c-8-92 44-148 108-148s116 56 108 148c-8-52-44-88-108-104-64 16-100 52-108 104z" fill="#d6d8de" />
      <path d="M200 48c64 0 116 56 108 148-8-52-44-88-108-104z" fill="#a9adb8" />
      <path d="M200 50v42" stroke="#c8171e" strokeWidth="6" strokeLinecap="round" />
      <circle cx="200" cy="128" r="10" fill="#c8171e" />
      <g fill="none" stroke="#6d6f7a" strokeWidth="7" strokeLinecap="round">{brow.map((d) => <path key={d} d={d} />)}</g>
      <g className="eyes" fill="#1d1420">
        {mood === "sly" ? <><path d="M140 190q16-12 32 0" fill="none" stroke="#1d1420" strokeWidth="7" strokeLinecap="round" /><circle cx="246" cy="188" r="9" /></>
          : <><circle cx="156" cy="188" r="9" /><circle cx="244" cy="188" r="9" /></>}
      </g>
      <g fill="#fff" fillOpacity=".22" stroke="#1d1420" strokeWidth="7"><circle cx="156" cy="188" r="35" /><circle cx="244" cy="188" r="35" /><path d="M191 186q9-8 18 0" fill="none" /></g>
      <path d="M134 176q8-12 20-14M222 176q8-12 20-14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M196 204q-10 22 6 24" fill="none" stroke="#9c5d2e" strokeWidth="5" strokeLinecap="round" />
      <circle cx="222" cy="222" r="4" fill="#ffc51f" />
      <path d="M130 226q-6 14 2 26M270 226q6 14-2 26" fill="none" stroke="#a86835" strokeWidth="4" strokeLinecap="round" />
      {mouth}
      <circle cx="98" cy="222" r="8" fill="#c8171e" /><path d="M98 230l-9 18h18z" fill="#c8171e" />
      <path d="M146 302c10 38 34 62 60 74-46 2-104 26-132 64H22c4-92 60-128 124-138z" fill="#f04e23" />
      <path d="M146 302c10 38 34 62 60 74M112 312c16 40 38 62 68 76" fill="none" stroke="#ffc51f" strokeWidth="7" />
      <path d="M170 322q30 30 60 0" fill="none" stroke="#ffc51f" strokeWidth="6" />
      <path d="M304 440c-6-46-4-80 14-112l40 16c10 34 8 66 0 96z" fill="#0c6b62" />
      <path d="M312 330h48" stroke="#ffc51f" strokeWidth="9" />
      <path d="M306 268c-12 20-8 52 10 62h40c14-16 18-46 8-70z" fill="#d99155" />
      <rect x="302" y="172" width="54" height="112" rx="10" fill="#1d1420" transform="rotate(9 329 228)" />
      <rect x="308" y="182" width="42" height="84" rx="4" fill="#ffc51f" transform="rotate(9 329 228)" />
      <g fill="#d99155" stroke="#a86835" strokeWidth="2.5"><rect x="336" y="240" width="38" height="15" rx="7.5" /><rect x="336" y="256" width="38" height="15" rx="7.5" /><rect x="334" y="272" width="36" height="15" rx="7.5" /></g>
    </svg>
  );
}
