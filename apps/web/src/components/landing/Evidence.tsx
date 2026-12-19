import { FileText, MessageCircleQuestion, MousePointerClick, ThumbsDown, ThumbsUp } from "lucide-react";
import { MockFrame, Section } from "./primitives";
import { Reveal } from "./Reveal";

const RECEIPTS = [
  { claim: "Implementation cost", answer: "₹1,20,000, one-time", source: "p. 7 · Pricing, row 2" },
  { claim: "Go-live timeline", answer: "10 weeks from kickoff", source: "p. 4 · Delivery plan" },
  { claim: "Data residency", answer: "Hosted in customer's region", source: "p. 9 · Security §2" },
  { claim: "SSO support", answer: "Not stated in the source", source: "— gap flagged to author", gap: true },
];

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Reveal as="li" delay={n * 80} className="flex flex-col rounded-xl border border-border bg-white">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="font-mono text-[11px] text-lx">0{n}</span>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      </div>
      <div className="flex-1 p-4 text-xs leading-relaxed text-ink">{children}</div>
    </Reveal>
  );
}

export function Evidence() {
  return (
    <Section
      id="evidence"
      tone="paper"
      eyebrow="02 / Grounded answers"
      title="Every answer has a source."
      lede="Readers ask from the exact block they are looking at. Answers come from the approved document only, cite the page they came from, and say so plainly when the document doesn't cover it."
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Step n={1} title="Select a block">
          <div className="rounded-md border-2 border-dashed border-lx bg-lx-soft/60 p-3">
            <p className="font-medium">Delivery plan</p>
            <p className="mt-1 text-muted-foreground">Phase 1 covers data migration and SSO…</p>
          </div>
        </Step>
        <Step n={2} title="Ask about this">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-ink px-2.5 py-1.5 text-white">
              <MousePointerClick className="size-3.5" aria-hidden /> Ask about this
            </span>
            <p className="rounded-md border border-border px-2.5 py-2 text-muted-foreground">
              <MessageCircleQuestion className="mr-1 inline size-3.5 text-lx" aria-hidden />
              How long is Phase 1?
            </p>
          </div>
        </Step>
        <Step n={3} title="Grounded answer">
          <p>Phase 1 runs four weeks and ends with a migration sign-off.</p>
          <p className="mt-2 inline-flex items-center gap-1 rounded bg-lx-soft px-1.5 py-0.5 font-mono text-[10px] text-lx-strong">
            <FileText className="size-3" aria-hidden /> p. 4 · Delivery plan
          </p>
        </Step>
        <Step n={4} title="Was it clear?">
          <div className="flex gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-ink px-2 py-1">
              <ThumbsUp className="size-3" aria-hidden /> Helpful
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-muted-foreground">
              <ThumbsDown className="size-3" aria-hidden /> Unclear
            </span>
          </div>
          <p className="mt-3 text-muted-foreground">&ldquo;Unclear&rdquo; goes straight to the author&apos;s friction report.</p>
        </Step>
      </ol>

      <Reveal className="mt-12">
        <MockFrame label="Receipts · acme-proposal.pdf">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <caption className="sr-only">Sample answers with their source references</caption>
              <thead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-3 font-medium">Claim</th>
                  <th scope="col" className="px-4 py-3 font-medium">Answer</th>
                  <th scope="col" className="px-4 py-3 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                {RECEIPTS.map((r) => (
                  <tr key={r.claim} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium text-ink">{r.claim}</th>
                    <td className={r.gap ? "px-4 py-3 text-amber-800" : "px-4 py-3 text-ink"}>{r.answer}</td>
                    <td className="px-4 py-3 font-mono text-xs text-lx">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </MockFrame>
        <p className="mt-4 font-mono text-xs text-muted-foreground">Missing information is marked missing — never guessed.</p>
      </Reveal>
    </Section>
  );
}
