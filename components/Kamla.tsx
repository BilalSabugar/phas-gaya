"use client";
import { useEffect, useRef } from "react";

export type Mood = "calm" | "worried" | "sly" | "talking" | "laughing";

/** Kamla, drawn in flat matchbox-label style. Light comes from the left. Mithu the parrot sits on her hand. */
export default function Kamla({ mood = "calm", className = "", follow = false }: { mood?: Mood; className?: string; /** Her eyes follow the pointer. */ follow?: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!follow || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    let frame = 0;
    const look = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const s = svg.current; if (!s) return;
        const b = s.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height * 0.43), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200);
        s.style.setProperty("--ex", `${(dx / d) * 9 * k}px`); s.style.setProperty("--ey", `${(dy / d) * 8 * k}px`);
      });
    };
    addEventListener("pointermove", look, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener("pointermove", look); };
  }, [follow]);

  const brow = mood === "worried" ? ["M136 156q18-14 38-6", "M226 150q20-8 38 6"] : mood === "sly" ? ["M136 158q20-6 38 0", "M226 142q20-14 38-2"] : mood === "laughing" ? ["M136 148q20-16 38-4", "M226 144q18-12 38 4"] : ["M136 154q20-12 38-4", "M226 150q18-8 38 4"];
  const mouth = mood === "worried" ? <ellipse cx="200" cy="250" rx="12" ry="9" fill="#7a1420" />
    : mood === "talking" || mood === "laughing" ? <path className="k-mouth" d="M176 242q24 7 48 0q-4 26-24 26t-24-26z" fill="#7a1420" />
    : mood === "sly" ? <path d="M178 248q26 16 48-8" fill="none" stroke="#7a1420" strokeWidth="6" strokeLinecap="round" />
    : <path d="M176 244q24 20 48 0" fill="none" stroke="#7a1420" strokeWidth="6" strokeLinecap="round" />;
  const shut = (x: number) => <path d={`M${x - 16} 190q16-13 32 0`} fill="none" stroke="#1d1420" strokeWidth="7" strokeLinecap="round" />;

  return (
    <svg ref={svg} viewBox="0 0 400 440" className={`kamla k-${mood} ${className}`} role="img" aria-label="Kamla aunty, a grandmother in round glasses, holding a phone, with her parrot Mithu on her hand">
      <g className="k-body">
        <path d="M22 440c4-92 60-128 122-138h112c66 10 118 46 122 138z" fill="#0c6b62" />
        <path d="M256 302c66 10 118 46 122 138H262c14-50 14-96-6-138z" fill="#084d47" />
        <path d="M160 260h80v52q-40 38-80 0z" fill="#b8733f" />

        <g className="k-head">
          <circle cx="292" cy="112" r="42" fill="#b9bcc4" /><path d="M292 70a42 42 0 0 1 20 79a60 60 0 0 0-20-79z" fill="#8f939e" />
          <g className="k-flowers" fill="#fff"><circle cx="262" cy="84" r="9" /><circle cx="276" cy="72" r="9" /><circle cx="294" cy="67" r="9" /><circle cx="312" cy="73" r="9" /><circle cx="326" cy="86" r="9" /></g>
          <path d="M96 190c0-84 44-130 104-130s104 46 104 130c0 74-50 116-104 116S96 264 96 190z" fill="#d99155" />
          <path d="M200 60c60 0 104 46 104 130 0 74-50 116-104 116 54-20 76-62 76-122S248 80 200 60z" fill="#bf7941" />
          <path d="M92 196c-8-92 44-148 108-148s116 56 108 148c-8-52-44-88-108-104-64 16-100 52-108 104z" fill="#d6d8de" />
          <path d="M200 48c64 0 116 56 108 148-8-52-44-88-108-104z" fill="#a9adb8" />
          <path d="M200 50v42" stroke="#c8171e" strokeWidth="6" strokeLinecap="round" />
          <circle cx="200" cy="128" r="10" fill="#c8171e" />
          <g className="k-brows" fill="none" stroke="#6d6f7a" strokeWidth="7" strokeLinecap="round">{brow.map((d) => <path key={d} d={d} />)}</g>
          <g className="k-look"><g className="k-eyes" fill="#1d1420">
            {mood === "laughing" ? <>{shut(156)}{shut(244)}</> : mood === "sly" ? <>{shut(156)}<circle cx="246" cy="188" r="9" /></>
              : <><circle cx="156" cy="188" r="9" /><circle cx="244" cy="188" r="9" /></>}
          </g></g>
          <g fill="#fff" fillOpacity=".22" stroke="#1d1420" strokeWidth="7"><circle cx="156" cy="188" r="35" /><circle cx="244" cy="188" r="35" /><path d="M191 186q9-8 18 0" fill="none" /></g>
          <path d="M134 176q8-12 20-14M222 176q8-12 20-14" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M196 204q-10 22 6 24" fill="none" stroke="#9c5d2e" strokeWidth="5" strokeLinecap="round" />
          <circle cx="222" cy="222" r="4" fill="#ffc51f" />
          <path d="M130 226q-6 14 2 26M270 226q6 14-2 26" fill="none" stroke="#a86835" strokeWidth="4" strokeLinecap="round" />
          {mouth}
          <g className="k-earring"><circle cx="98" cy="222" r="8" fill="#c8171e" /><path d="M98 230l-9 18h18z" fill="#c8171e" /></g>
        </g>

        <path d="M146 302c10 38 34 62 60 74-46 2-104 26-132 64H22c4-92 60-128 124-138z" fill="#f04e23" />
        <path d="M146 302c10 38 34 62 60 74M112 312c16 40 38 62 68 76" fill="none" stroke="#ffc51f" strokeWidth="7" />
        <path d="M170 322q30 30 60 0" fill="none" stroke="#ffc51f" strokeWidth="6" />

        <g className="k-phone">
          <path d="M304 440c-6-46-4-80 14-112l40 16c10 34 8 66 0 96z" fill="#0c6b62" />
          <path d="M312 330h48" stroke="#ffc51f" strokeWidth="9" />
          <path d="M306 268c-12 20-8 52 10 62h40c14-16 18-46 8-70z" fill="#d99155" />
          <g transform="rotate(9 329 228)"><rect x="302" y="172" width="54" height="112" rx="10" fill="#1d1420" /><rect x="308" y="182" width="42" height="84" rx="4" fill="#ffc51f" /><g className="k-ring" fill="#c8171e"><rect x="314" y="194" width="22" height="7" rx="3.5" /><rect x="322" y="208" width="22" height="7" rx="3.5" /><rect x="314" y="222" width="16" height="7" rx="3.5" /></g></g>
          <g className="k-fingers" fill="#d99155" stroke="#a86835" strokeWidth="2.5"><rect x="336" y="240" width="38" height="15" rx="7.5" /><rect x="336" y="256" width="38" height="15" rx="7.5" /><rect x="334" y="272" width="36" height="15" rx="7.5" /></g>
        </g>
      </g>

      <g className="k-hand">
        <path d="M34 440c-4-26-2-46 6-62l40 6c4 20 2 38-4 56z" fill="#f04e23" />
        <path d="M37 380h46" stroke="#ffc51f" strokeWidth="9" /><path d="M39 369h42" stroke="#c8171e" strokeWidth="5" />
        <path d="M40 366c-8-18-4-34 6-42h32c10 10 12 28 2 42z" fill="#d99155" />
        <path d="M80 344q16-4 20-20" fill="none" stroke="#d99155" strokeWidth="13" strokeLinecap="round" />
        <g fill="#d99155" stroke="#a86835" strokeWidth="2.5"><rect x="28" y="318" width="40" height="14" rx="7" /><rect x="30" y="332" width="36" height="13" rx="6.5" /></g>
        <g className="k-mithu">
          <path d="M52 306l-14 44 12-4 12-38z" fill="#0b7a3b" />
          <path d="M32 280c0-22 12-38 28-38s26 14 26 34-12 40-30 40-24-16-24-36z" fill="#18a552" />
          <path className="k-wing" d="M36 276c8-6 24-2 28 10s-6 26-14 28c-10-8-16-22-14-38z" fill="#0b7a3b" />
          <g className="k-bird"><circle cx="66" cy="244" r="20" fill="#18a552" /><path d="M50 254q14 12 32 2" fill="none" stroke="#c8171e" strokeWidth="5" strokeLinecap="round" /><path d="M83 236q16 2 10 20q-4-6-12-6z" fill="#c8171e" /><circle cx="70" cy="239" r="5.5" fill="#fff" /><circle cx="71.500" cy="239" r="2.800" fill="#1d1420" /></g>
          <path d="M48 316v8M60 316v8" stroke="#a86835" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
