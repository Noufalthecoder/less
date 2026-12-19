import { Check, Sparkles } from "lucide-react";
import { MockFrame, Section } from "./primitives";
import { Reveal } from "./Reveal";

type Heat = 0 | 1 | 2 | 3;
const SECTIONS: { name: string; heat: Heat; label?: string }[] = [
  { name: "Executive summary", heat: 0 },
  { name: "Solution overview", heat: 1 },
  { name: "Pricing & commercials", heat: 3, label: "Dense pricing table" },
  { name: "Architecture", heat: 2, label: "Undefined acronym: “ETL”" },
  { name: "Delivery plan", heat: 1 },
  { name: "ROI model", heat: 2, label: "Missing assumption" },
  { name: "Terms", heat: 0 },
];

const HEAT: Record<Heat, { bar: string; text: string; width: string }> = {
  0: { bar: "bg-slate-200", text: "Low", width: "w-[12%]" },
  1: { bar: "bg-indigo-200", text: "Mild", width: "w-[35%]" },
  2: { bar: "bg-indigo-400", text: "Medium", width: "w-[62%]" },
  3: { bar: "bg-indigo-700", text: "High", width: "w-[90%]" },
};

export function Furrow() {
  return (
    <Section
      id="furrow"
      tone="paper"
      eyebrow="04 / Furrow"
      title="Find the friction before your reader does."
      lede="Furrow scans the source for dense tables, undefined terms and unstated assumptions — then watches where real readers stall. You get a heatmap, a reason, and a rewrite you approve."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Reveal>
          <MockFrame label="Furrow · friction by section">
            <ul className="divide-y divide-border">
              {SECTIONS.map((s) => (
                <li key={s.name} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,11rem)_1fr_auto]">
                  <span className="truncate text-sm text-ink">{s.name}</span>
                  <span className="h-2 rounded-full bg-muted">
                    <span className={`block h-2 rounded-full ${HEAT[s.heat].bar} ${HEAT[s.heat].width}`} />
                  </span>
                  <span className="col-span-2 font-mono text-[11px] text-muted-foreground sm:col-span-1 sm:text-right">
                    {s.label ? <span className="text-ink">{s.label}</span> : HEAT[s.heat].text}
                  </span>
                </li>
              ))}
            </ul>
          </MockFrame>
        </Reveal>

        <Reveal delay={150}>
          <MockFrame label="Suggested rewrite · Pricing & commercials">
            <div className="space-y-4 p-4 text-sm">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Before</p>
                <p className="mt-1 rounded-md bg-red-50 p-3 text-xs leading-relaxed text-red-900">
                  Fees comprise a licence component of ₹4,80,000 p.a. exclusive of the one-time implementation charge of
                  ₹1,20,000 and optional premium support at ₹60,000 p.a., all exclusive of applicable taxes.
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-lx">
                  <Sparkles className="size-3" aria-hidden /> Suggested
                </p>
                <ul className="mt-1 space-y-1 rounded-md bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-950">
                  <li>Licence: ₹4,80,000 per year</li>
                  <li>Implementation: ₹1,20,000, one-time</li>
                  <li>Premium support (optional): ₹60,000 per year</li>
                  <li>All prices exclude taxes.</li>
                </ul>
              </div>
              <ul className="space-y-1.5 border-t border-border pt-3 text-xs">
                {["Numbers preserved", "Currency preserved", "Commitments unchanged"].map((c) => (
                  <li key={c} className="flex items-center gap-2 text-ink">
                    <Check className="size-3.5 text-emerald-700" aria-hidden /> {c} <span className="sr-only">(passed)</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <span className="rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-white">Approve</span>
                <span className="rounded-md border border-border px-3 py-1.5 text-xs text-ink">Edit</span>
              </div>
            </div>
          </MockFrame>
          <p className="mt-3 text-xs text-muted-foreground">
            Checks are a safety net, not a guarantee. Nothing publishes without author approval.
          </p>
        </Reveal>
      </div>
    </Section>
  );
}
