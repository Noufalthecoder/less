import { Section } from "./primitives";
import { Reveal } from "./Reveal";

export const STEPS = [
  { title: "Upload", body: "Drop in a PDF, DOCX or PPTX. LESS. extracts text, tables and page numbers once, so every answer can point back to its page." },
  { title: "Review friction & edit", body: "Furrow flags the hard parts. Edit pages directly or with a prompt; approve every rewrite before it ships." },
  { title: "Publish one link", body: "One live link with role-based entry. CEO, PM, developer and procurement each start where it matters to them." },
  { title: "Learn & republish", body: "See which sections stall readers and which questions go unanswered. Fix the source, republish the same link." },
];

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      eyebrow="07 / How it works"
      title="Four steps. One link."
      lede="From a static file to a living brochure — and back again every time you learn something."
    >
      <ol className="relative grid gap-8 md:grid-cols-4 md:gap-6">
        <span className="absolute top-3 left-3 h-[calc(100%-1.5rem)] w-px bg-border md:top-3 md:left-0 md:h-px md:w-full" aria-hidden />
        {STEPS.map((s, i) => (
          <Reveal as="li" key={s.title} delay={i * 90} className="relative pl-10 md:pt-10 md:pl-0">
            <span className="absolute top-0 left-0 flex size-6 items-center justify-center rounded-full border border-lx bg-white font-mono text-[11px] text-lx">
              {i + 1}
            </span>
            <h3 className="text-lg font-semibold tracking-tight text-ink">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
