import type { CSSProperties } from "react";

import { Reveal } from "./Reveal";

const v = (o: Record<string, string>) => o as CSSProperties;

function Upload() {
  return (
    <div className="relative flex h-full items-end justify-center pb-5">
      {["PDF", "DOCX", "PPTX"].map((t, i) => (
        <span
          key={t}
          className="sea-drop absolute top-6 rounded-lg border border-sea-line bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-sea-teal shadow-sm"
          style={{ left: `${22 + i * 22}%`, ...v({ "--d": `${i * 0.35}s` }) }}
        >
          {t}
        </span>
      ))}
      <div className="flex h-16 w-[72%] items-center justify-center rounded-2xl border-2 border-dashed border-sea-aqua/60 bg-sea-mist/60 text-[11px] font-medium text-sea-teal">
        Drop your document
      </div>
    </div>
  );
}

function Understand() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="relative w-[70%] space-y-2 overflow-hidden rounded-2xl border border-sea-line bg-white p-4 shadow-sm">
        {[90, 70, 84, 60, 76].map((w, i) => (
          <span key={i} className={`block h-1.5 rounded-full ${i === 1 || i === 3 ? "bg-sea-aqua/70" : "bg-sea-line"}`} style={{ width: `${w}%` }} />
        ))}
        <span className="sea-scan absolute inset-x-0 top-2 h-4 bg-gradient-to-b from-transparent via-sea-teal/30 to-transparent" />
        <span className="absolute top-2.5 right-2.5 rounded-full bg-sea-coral/15 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-sea-coral-ink">KEY FACT</span>
      </div>
    </div>
  );
}

function Share() {
  const colors = ["#ff6b4a", "#0f9ab3", "#3cc6d9"];
  return (
    <div className="flex h-full items-center justify-center gap-2.5">
      {colors.map((c, i) => (
        <div
          key={c}
          className="sea-stack w-[26%] rounded-xl border border-sea-line bg-white p-2.5 shadow-sm"
          style={v({ "--d": `${i * 0.4}s`, "--lift": i === 1 ? "-10px" : "-5px" })}
        >
          <span className="block h-1.5 w-8 rounded-full" style={{ background: c }} />
          <span className="mt-2 block h-1 w-full rounded-full bg-sea-line" />
          <span className="mt-1 block h-1 w-3/4 rounded-full bg-sea-line" />
          <span className="mt-2 block h-6 rounded-md" style={{ background: `${c}22` }} />
        </div>
      ))}
    </div>
  );
}

const STEPS = [
  { n: "01", title: "Upload once", text: "PDF, Word or slides.", Visual: Upload },
  { n: "02", title: "LESS. understands", text: "Facts, sections, evidence.", Visual: Understand },
  { n: "03", title: "Everyone gets their view", text: "A live link per stakeholder.", Visual: Share },
];

export function SeaFlow() {
  return (
    <section id="how" className="relative scroll-mt-24 bg-sea-foam pt-16 pb-16 md:pt-20 md:pb-20">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-sea-teal">How it works</p>
          <h2 className="mt-3 text-[clamp(32px,4.6vw,54px)] leading-[1.05] font-semibold tracking-[-0.035em] text-sea-ink">
            From one file to every audience.
          </h2>
        </Reveal>

        <div className="relative mt-16">
          <svg aria-hidden className="absolute top-[38%] left-0 hidden h-16 w-full md:block" viewBox="0 0 1200 60" preserveAspectRatio="none" fill="none">
            <path d="M0 30 C 150 0, 250 60, 400 30 S 650 0, 800 30 S 1050 60, 1200 30" stroke="#3cc6d9" strokeOpacity="0.5" strokeWidth="2" className="sea-flow" vectorEffect="non-scaling-stroke" />
          </svg>
          <ol className="relative grid gap-6 md:grid-cols-3">
            {STEPS.map(({ n, title, text, Visual }, i) => (
              <Reveal as="li" key={n} delay={i * 0.12} className="group">
                <div className="rounded-[28px] border border-sea-line bg-white/80 p-3 shadow-[0_20px_50px_-30px_rgb(10_37_64/0.3)] backdrop-blur transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:shadow-[0_30px_60px_-28px_rgb(10_37_64/0.4)]">
                  <div className="h-48 overflow-hidden rounded-[20px] bg-gradient-to-b from-sea-mist to-white">
                    <Visual />
                  </div>
                  <div className="flex items-baseline gap-3 px-3 pt-5 pb-3">
                    <span className="font-mono text-xs text-sea-teal">{n}</span>
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-sea-ink">{title}</h3>
                      <p className="mt-0.5 text-sm text-sea-muted">{text}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
