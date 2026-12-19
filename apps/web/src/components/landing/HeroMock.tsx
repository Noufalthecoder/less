import { FileText, MessageSquareText, ThumbsDown, ThumbsUp } from "lucide-react";
import { MockFrame } from "./primitives";

const ROWS = [
  { item: "Platform licence", term: "Annual", price: "₹4,80,000" },
  { item: "Implementation & onboarding", term: "One-time", price: "₹1,20,000", hit: true },
  { item: "Premium support", term: "Annual", price: "₹60,000" },
];

/** Product mock: reader chat on the left, brochure page with a highlighted pricing row on the right. */
export function HeroMock() {
  return (
    <MockFrame label="less.app/b/acme-proposal · Pricing" className="w-full">
      <div className="grid md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        {/* Chat panel */}
        <aside className="order-2 flex flex-col gap-3 border-t border-border bg-paper p-4 md:order-1 md:border-t-0 md:border-r">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <MessageSquareText className="size-3.5 text-lx" aria-hidden /> Ask this page
          </p>
          <div className="ml-auto max-w-[90%] rounded-lg rounded-br-sm bg-ink px-3 py-2 text-xs leading-relaxed text-white">
            Does this price include implementation?
          </div>
          <div className="max-w-[95%] rounded-lg rounded-bl-sm border border-border bg-white px-3 py-2 text-xs leading-relaxed text-ink">
            No. Implementation is billed separately as a one-time{" "}
            <mark className="rounded bg-lx-soft px-0.5 text-lx-strong">₹1,20,000</mark>, covering onboarding and data
            migration.
            <span className="mt-2 flex items-center gap-1 font-mono text-[10px] text-lx">
              <FileText className="size-3" aria-hidden /> Source · p. 7 · Pricing table, row 2
            </span>
          </div>
          <div className="flex gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-1 text-ink">
              <ThumbsUp className="size-3" aria-hidden /> Helpful
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-1 text-muted-foreground">
              <ThumbsDown className="size-3" aria-hidden /> Unclear
            </span>
          </div>
        </aside>

        {/* Brochure page */}
        <div className="order-1 p-5 md:order-2 md:p-6">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Page 7 of 12</p>
          <p className="mt-1 text-lg font-semibold tracking-tight text-ink">Commercials</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Pricing for a 250-seat rollout. All prices exclude GST.
          </p>
          <div className="mt-4 overflow-hidden rounded-lg border border-border text-xs">
            <div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-muted px-3 py-2 font-medium text-muted-foreground">
              <span>Item</span>
              <span>Term</span>
              <span className="text-right">Price</span>
            </div>
            {ROWS.map((r) => (
              <div
                key={r.item}
                className={
                  r.hit
                    ? "relative grid grid-cols-[1fr_auto_auto] gap-3 border-t border-border bg-lx-soft px-3 py-2 text-ink ring-2 ring-inset ring-lx"
                    : "grid grid-cols-[1fr_auto_auto] gap-3 border-t border-border px-3 py-2 text-ink"
                }
              >
                <span>{r.item}</span>
                <span className="text-muted-foreground">{r.term}</span>
                <span className="text-right font-mono">{r.price}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2" aria-hidden>
            <span className="h-2 rounded bg-muted" />
            <span className="h-2 rounded bg-muted" />
            <span className="h-2 rounded bg-muted" />
            <span className="col-span-2 h-2 rounded bg-muted" />
          </div>
        </div>
      </div>
    </MockFrame>
  );
}
