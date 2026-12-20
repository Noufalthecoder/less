import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export type Lens = {
  id: string;
  role: string;
  color: string;
  title: string;
  kpis: [string, string][];
  bars: number[];
  chips: string[];
};

/** The three stakeholder views of one sample proposal (illustrative content). */
export const LENSES: Lens[] = [
  {
    id: "ceo",
    role: "CEO",
    color: "#ff6b4a",
    title: "Business impact",
    kpis: [["ROI", "3.2×"], ["Payback", "8 mo"]],
    bars: [38, 52, 61, 74, 88],
    chips: ["Cost", "Risk", "Timeline"],
  },
  {
    id: "product",
    role: "Product",
    color: "#0f9ab3",
    title: "Roadmap fit",
    kpis: [["Features", "12"], ["Launch", "Q3"]],
    bars: [70, 45, 82, 58, 66],
    chips: ["Users", "Scope", "Roadmap"],
  },
  {
    id: "eng",
    role: "Engineering",
    color: "#3cc6d9",
    title: "Integration & security",
    kpis: [["APIs", "REST"], ["Hosting", "In-region"]],
    bars: [55, 80, 48, 90, 62],
    chips: ["SSO", "Data", "APIs"],
  },
];

/** A compact brochure card: role header, title, two KPIs, a growing bar chart, topic chips. */
export function MiniBrochure({ lens, className, style, grow = true }: { lens: Lens; className?: string; style?: CSSProperties; grow?: boolean }) {
  return (
    <div
      className={cn(
        "flex w-[230px] flex-col gap-3 rounded-[22px] border border-white/80 bg-white/90 p-4 shadow-[0_30px_60px_-28px_rgb(10_37_64/0.45),0_2px_6px_-2px_rgb(10_37_64/0.08)] backdrop-blur",
        className,
      )}
      style={style}
    >
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full" style={{ background: lens.color }} />
        <span className="text-[12px] font-semibold text-sea-ink">{lens.role}</span>
        <span className="ml-auto rounded-full bg-sea-mist px-2 py-0.5 font-mono text-[9.5px] tracking-wide text-sea-teal">LIVE</span>
      </div>
      <p className="text-[15px] leading-tight font-semibold tracking-tight text-sea-ink">{lens.title}</p>
      <div className="grid grid-cols-2 gap-2">
        {lens.kpis.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sea-foam px-2.5 py-2">
            <p className="text-[9.5px] tracking-wide text-sea-muted uppercase">{k}</p>
            <p className="text-[15px] font-semibold text-sea-ink">{v}</p>
          </div>
        ))}
      </div>
      <div className="flex h-16 items-end gap-1.5 rounded-xl bg-sea-foam p-2">
        {lens.bars.map((h, i) => (
          <span
            key={i}
            className={cn("flex-1 rounded-[5px]", grow && "sea-grow")}
            style={{ height: `${h}%`, background: `linear-gradient(180deg, ${lens.color}, ${lens.color}aa)`, "--d": `${0.3 + i * 0.07}s` } as CSSProperties}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {lens.chips.map((c) => (
          <span key={c} className="rounded-full border border-sea-line px-2 py-0.5 text-[10px] text-sea-muted">
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}
