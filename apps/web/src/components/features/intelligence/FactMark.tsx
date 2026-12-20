import type { FactKind } from "./numberCheck";

const FACT_STYLE: Record<FactKind, string> = {
  money: "bg-[#D4EAF2] text-lx-ink font-medium",
  percent: "bg-[#D4EAF2] text-lx-ink font-medium",
  date: "bg-lx-peach text-lx-ink font-medium",
  duration: "bg-lx-cream text-lx-ink font-medium shadow-[inset_0_-1px_0_#E0A82E]",
  number: "",
};

export const FACT_LABEL: Record<FactKind, string> = {
  money: "Amount",
  percent: "Percentage",
  date: "Date",
  duration: "Duration / SLA",
  number: "Number",
};

/** Highlight for an exact extracted figure (the number is shown verbatim — never re-formatted). */
export function FactMark({ text, kind }: { text: string; kind: FactKind }) {
  return (
    <mark
      data-fact={kind}
      title={FACT_LABEL[kind]}
      className={`rounded-[4px] px-[3px] py-px tabular-nums [box-decoration-break:clone] [-webkit-box-decoration-break:clone] ${FACT_STYLE[kind]}`}
    >
      {text}
    </mark>
  );
}

export function FactLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-lx-muted" aria-label="Highlight legend">
      {(["money", "date", "duration"] as const).map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`inline-block h-3 w-4 rounded-[3px] ${FACT_STYLE[k].split(" ")[0]}`} />
          {k === "money" ? "Amounts & %" : FACT_LABEL[k]}
        </li>
      ))}
    </ul>
  );
}
