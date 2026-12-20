import Link from "next/link";
import type { CSSProperties } from "react";

import { LENSES, MiniBrochure } from "./Brochure";
import { SEA_FOCUS } from "./Nav";
import { Waves } from "./Waves";

const d = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/** Source document at the back of the stage. */
function SourceDoc() {
  return (
    <div className="w-[250px] rounded-[22px] border border-white/80 bg-white/75 p-4 shadow-[0_30px_60px_-30px_rgb(10_37_64/0.4)] backdrop-blur">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-sea-coral/15 font-mono text-[9px] font-bold text-sea-coral-ink">PDF</span>
        <span className="text-[12px] font-medium text-sea-ink">proposal.pdf</span>
        <span className="ml-auto font-mono text-[10px] text-sea-muted">48 pp</span>
      </div>
      <div className="relative mt-4 space-y-2 overflow-hidden">
        {[92, 78, 86, 64, 90, 72, 58].map((w, i) => (
          <span key={i} className="block h-1.5 rounded-full bg-sea-line" style={{ width: `${w}%` }} />
        ))}
        <span className="sea-scan absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-transparent via-sea-aqua/35 to-transparent" />
      </div>
    </div>
  );
}

export function SeaHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-gradient-to-b from-[#dff3f7] via-[#eef9fb] to-sea-foam pt-36 pb-12 md:pt-44 md:pb-16">
      {/* soft light in the sky */}
      <div aria-hidden className="absolute -top-40 left-1/2 -z-10 h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(60_198_217/0.28),transparent)]" />
      <div aria-hidden className="absolute top-24 right-[8%] -z-10 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgb(255_138_107/0.22),transparent)]" />

      <div className="mx-auto max-w-5xl px-6 text-center">
        <p className="sea-in inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3 py-1.5 text-xs font-medium text-sea-muted shadow-sm backdrop-blur" style={d(0.05)}>
          <span className="relative flex size-2">
            <span className="sea-pulse absolute inset-0 rounded-full bg-sea-teal" />
            <span className="relative size-2 rounded-full bg-sea-teal" />
          </span>
          Open source · Runs on local models
        </p>
        <h1 className="sea-in mt-6 text-[clamp(44px,8vw,96px)] leading-[0.95] font-semibold tracking-[-0.045em] text-sea-ink" style={d(0.15)}>
          Less content.
          <br />
          <span className="sea-grad">More decisions.</span>
        </h1>
        <p className="sea-in mx-auto mt-6 max-w-xl text-lg leading-relaxed text-sea-muted md:text-xl" style={d(0.28)}>
          Turn one document into a living brochure for every stakeholder — with answers they can trust.
        </p>
        <div className="sea-in mt-9 flex flex-wrap items-center justify-center gap-3" style={d(0.4)}>
          <Link
            href="/app"
            className={`group inline-flex items-center gap-2 rounded-full bg-sea-ink px-6 py-3.5 text-[15px] font-medium text-white shadow-[0_12px_30px_-10px_rgb(10_37_64/0.6)] transition-[transform,background-color] duration-300 hover:-translate-y-0.5 hover:bg-sea-deep ${SEA_FOCUS}`}
          >
            Start free
            <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
          </Link>
          <Link
            href="/demo"
            className={`inline-flex items-center gap-2 rounded-full border border-sea-line bg-white/70 px-6 py-3.5 text-[15px] font-medium text-sea-ink backdrop-blur transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-sea-aqua ${SEA_FOCUS}`}
          >
            <span aria-hidden className="grid size-5 place-items-center rounded-full bg-sea-teal text-[9px] text-white">▶</span>
            Watch it work
          </Link>
        </div>
      </div>

      {/* Stage: one source document becomes three stakeholder brochures, floating on the sea. */}
      <Waves
        className="bottom-0 -z-0 h-[300px] sm:h-[420px] md:h-[560px]"
        layers={[
          { fill: "#3cc6d9", opacity: 0.1, dur: 30, height: "96%", shape: 1 },
          { fill: "#0f9ab3", opacity: 0.1, dur: 22, height: "80%", reverse: true, shape: 2 },
          { fill: "#3cc6d9", opacity: 0.16, dur: 17, height: "60%", shape: 0 },
          { fill: "#bfeaf2", opacity: 0.5, dur: 14, height: "38%", reverse: true, shape: 1 },
          { fill: "#f5fbfc", dur: 19, height: "20%", shape: 2 },
        ]}
      />
      <div className="relative z-10 mx-auto mt-16 h-[360px] max-w-6xl sm:h-[440px] md:mt-20 md:h-[500px]">
        <div className="absolute top-0 left-1/2 -ml-[450px] h-[500px] w-[900px] origin-top scale-[0.62] sm:scale-[0.8] md:scale-100">
          {/* flowing links from the source to each view */}
          <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 900 500" fill="none">
            {["M450 120 C 380 170, 250 170, 175 215", "M450 120 C 450 160, 450 180, 450 205", "M450 120 C 520 170, 650 170, 725 215"].map((p, i) => (
              <path key={i} d={p} stroke="url(#sea-link)" strokeWidth="2" strokeLinecap="round" className="sea-flow" />
            ))}
            <defs>
              <linearGradient id="sea-link" x1="450" y1="100" x2="450" y2="230" gradientUnits="userSpaceOnUse">
                <stop stopColor="#0f9ab3" />
                <stop offset="1" stopColor="#ff8a6b" />
              </linearGradient>
            </defs>
          </svg>
          <div className="sea-in absolute top-0 left-1/2 -ml-[125px]" style={d(0.5)}>
            <div className="sea-float" style={{ "--fd": "7s" } as CSSProperties}>
              <SourceDoc />
            </div>
          </div>
          {LENSES.map((lens, i) => {
            const pos = [
              { left: 60, top: 200, r: "-5deg" },
              { left: 335, top: 190, r: "0deg" },
              { left: 610, top: 200, r: "5deg" },
            ][i] ?? { left: 0, top: 0, r: "0deg" };
            return (
              <div key={lens.id} className="sea-in absolute" style={{ left: pos.left, top: pos.top, zIndex: i === 1 ? 2 : 1, ...d(0.65 + i * 0.12) }}>
                <div className="sea-float" style={{ "--r": pos.r, "--fd": `${5.5 + i}s`, "--fdl": `${-i * 1.3}s` } as CSSProperties}>
                  <MiniBrochure lens={lens} className={i === 1 ? "scale-[1.06]" : ""} />
                </div>
              </div>
            );
          })}
          {/* floating proof chips */}
          <div className="sea-in absolute top-[150px] left-[40px]" style={d(1.05)}>
            <div className="sea-float flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-[11px] font-medium text-sea-ink shadow-lg backdrop-blur" style={{ "--fd": "6.5s", "--fdl": "-2s" } as CSSProperties}>
              <span className="size-1.5 rounded-full bg-sea-teal" /> Cited · p.14
            </div>
          </div>
          <div className="sea-in absolute top-[140px] right-[40px]" style={d(1.15)}>
            <div className="sea-float flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-[11px] font-medium text-sea-ink shadow-lg backdrop-blur" style={{ "--fd": "7.5s", "--fdl": "-4s" } as CSSProperties}>
              🌐 EN · हि · த · മ
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
