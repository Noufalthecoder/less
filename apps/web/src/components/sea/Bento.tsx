import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Reveal } from "./Reveal";

const v = (o: Record<string, string>) => o as CSSProperties;

function Tile({ title, text, children, className, delay, wide }: { title: string; text: string; children: ReactNode; className?: string; delay?: number; wide?: boolean }) {
  return (
    <Reveal delay={delay} className={cn("group", className)}>
      <div className={cn("flex h-full flex-col overflow-hidden rounded-[28px] border border-sea-line bg-white shadow-[0_20px_50px_-34px_rgb(10_37_64/0.35)] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:shadow-[0_32px_64px_-30px_rgb(10_37_64/0.45)]", wide && "md:flex-row-reverse md:items-center")}>
        <div className={cn("relative min-h-44 flex-1 overflow-hidden bg-gradient-to-b from-sea-mist/70 to-white", wide && "md:self-stretch md:bg-gradient-to-l")}>{children}</div>
        <div className={cn("px-6 pt-4 pb-6", wide && "md:w-[38%] md:px-8 md:py-8")}>
          <h3 className="text-lg font-semibold tracking-tight text-sea-ink">{title}</h3>
          <p className="mt-0.5 text-sm text-sea-muted">{text}</p>
        </div>
      </div>
    </Reveal>
  );
}

const ANSWER = "Customer data is hosted in-region and encrypted at rest.".split(" ");

function Chat() {
  return (
    <div className="flex h-full flex-col justify-center gap-3 p-6 md:p-8">
      <div className="self-end rounded-2xl rounded-br-md bg-sea-ink px-4 py-2.5 text-sm text-white">Where is our data stored?</div>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-sea-line bg-white px-4 py-3 text-sm leading-relaxed text-sea-ink shadow-sm">
        {ANSWER.map((w, i) => (
          <span key={i} className="sea-word" style={v({ "--d": `${0.4 + i * 0.09}s` })}>
            {w}&nbsp;
          </span>
        ))}
        <span className="sea-word mt-2 flex w-fit items-center gap-1.5 rounded-full bg-sea-mist px-2.5 py-1 text-[11px] font-medium text-sea-teal" style={v({ "--d": "1.5s" })}>
          <span className="size-1.5 rounded-full bg-sea-teal" /> Source · Security, p.14
        </span>
      </div>
    </div>
  );
}

function Voice() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-6">
      <div className="flex h-14 items-end gap-1">
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} className="sea-eq w-1.5 rounded-full bg-gradient-to-t from-sea-teal to-sea-aqua" style={{ height: `${30 + ((i * 37) % 70)}%`, ...v({ "--d": `${(i % 6) * 0.12}s` }) }} />
        ))}
      </div>
      <div className="flex gap-1.5">
        {["EN", "हिन्दी", "தமிழ்", "മലയാളം"].map((l) => (
          <span key={l} className="rounded-full border border-sea-line bg-white px-2.5 py-1 text-[11px] text-sea-ink">
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function Insights() {
  const heat = [1, 2, 4, 2, 1, 3, 4, 1, 2, 3, 1, 2, 4, 3, 2, 1, 3, 2, 1, 4, 2, 1, 2, 3];
  const tone = ["#e6f4f7", "#bfe9f0", "#7fd6e4", "#ff9a7f", "#ff6b4a"];
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="grid grid-cols-8 gap-1.5">
        {heat.map((h, i) => (
          <span key={i} className="sea-word size-6 rounded-md" style={{ background: tone[h], ...v({ "--d": `${i * 0.03}s` }) }} />
        ))}
      </div>
    </div>
  );
}

function Versions() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="relative h-32 w-48">
        {["v1", "v2", "v3"].map((t, i) => (
          <div
            key={t}
            className="sea-stack absolute inset-x-0 rounded-xl border border-sea-line bg-white p-3 shadow-sm"
            style={{ top: `${i * 26}px`, transform: `scale(${0.9 + i * 0.05})`, zIndex: i, ...v({ "--d": `${i * 0.3}s`, "--lift": "-4px" }) }}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-sea-muted">{t}</span>
              {i === 2 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Approved</span>}
            </div>
            <span className="mt-2 block h-1.5 w-3/4 rounded-full bg-sea-line" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Analytics() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <svg viewBox="0 0 240 90" className="w-full max-w-60" fill="none" aria-hidden>
        <defs>
          <linearGradient id="sea-area" x1="0" y1="0" x2="0" y2="90" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3cc6d9" stopOpacity="0.35" />
            <stop offset="1" stopColor="#3cc6d9" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 70 C 30 60, 50 72, 80 50 S 130 40, 160 30 S 210 18, 240 10 V90 H0 Z" fill="url(#sea-area)" className="sea-word" />
        <path d="M0 70 C 30 60, 50 72, 80 50 S 130 40, 160 30 S 210 18, 240 10" stroke="#0f9ab3" strokeWidth="2.5" strokeLinecap="round" pathLength={1} className="sea-draw" />
        <circle cx="240" cy="10" r="4" fill="#ff6b4a" className="sea-word" style={v({ "--d": "1.6s" })} />
      </svg>
    </div>
  );
}

function Local() {
  return (
    <div className="flex h-full flex-wrap content-center items-center justify-center gap-2 p-6">
      {["qwen2.5", "gemma3", "llama3.2", "bge-m3", "moondream"].map((m, i) => (
        <span
          key={m}
          className="sea-stack rounded-full border border-sea-line bg-white px-3 py-1.5 font-mono text-[11px] text-sea-ink shadow-sm"
          style={v({ "--d": `${i * 0.35}s`, "--lift": "-5px" })}
        >
          {m}
        </span>
      ))}
    </div>
  );
}

export function SeaBento() {
  return (
    <section id="features" className="relative scroll-mt-24 bg-sea-foam py-16 md:py-20">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-sea-teal">Everything in one link</p>
          <h2 className="mt-3 text-[clamp(32px,4.6vw,54px)] leading-[1.05] font-semibold tracking-[-0.035em] text-sea-ink">Built to be understood.</h2>
        </Reveal>
        <div className="mt-16 grid gap-5 md:auto-rows-[minmax(300px,auto)] md:grid-cols-3">
          <Tile title="Ask, get cited answers" text="Every answer points to its source." className="md:col-span-2">
            <Chat />
          </Tile>
          <Tile title="Listen in any language" text="Voice in English and Indian languages." delay={0.08}>
            <Voice />
          </Tile>
          <Tile title="See where readers stall" text="Furrow AI maps friction." delay={0.04}>
            <Insights />
          </Tile>
          <Tile title="Versions that stay true" text="Update once, every view follows." delay={0.1}>
            <Versions />
          </Tile>
          <Tile title="Know what lands" text="Engagement per stakeholder." delay={0.16}>
            <Analytics />
          </Tile>
          <Tile title="Private by design" text="Open source. Runs on your own models." className="md:col-span-3" delay={0.05} wide>
            <Local />
          </Tile>
        </div>
      </div>
    </section>
  );
}
