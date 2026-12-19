import { Briefcase, Code2, LineChart } from "lucide-react";
import { Section } from "./primitives";
import { Reveal } from "./Reveal";

const AUDIENCES = [
  {
    role: "CEO",
    icon: Briefcase,
    asks: "Is this worth it?",
    needs: ["ROI and business impact", "Total investment", "Risk", "Strategic fit"],
  },
  {
    role: "Product Manager",
    icon: LineChart,
    asks: "Will customers adopt it?",
    needs: ["Customer value", "Roadmap fit", "Adoption plan", "Success metrics"],
  },
  {
    role: "Developer",
    icon: Code2,
    asks: "How hard is this to build?",
    needs: ["Architecture", "APIs and integrations", "Security", "Effort"],
  },
];

export function Audiences() {
  return (
    <Section
      id="product"
      eyebrow="01 / The problem"
      title="One document. Three readers. Three different questions."
      lede="A proposal is written once and read by people who need opposite things from it. Today each of them scrolls 40 pages to find their four. LESS. reads the source once and gives each of them their own way in — without changing a single fact."
    >
      <div className="relative">
        <div className="mb-6 flex justify-center">
          <span className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-3 py-1.5 font-mono text-xs text-ink">
            <span className="size-1.5 rounded-full bg-lx" aria-hidden /> acme-proposal.pdf · one source of truth
          </span>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {AUDIENCES.map((a, i) => (
            <Reveal as="li" key={a.role} delay={i * 100} className="rounded-xl border border-border bg-white p-6">
              <div className="flex items-center gap-2">
                <a.icon className="size-4 text-lx" aria-hidden />
                <h3 className="text-sm font-semibold text-ink">{a.role}</h3>
              </div>
              <p className="mt-4 text-xl font-semibold tracking-tight text-ink">&ldquo;{a.asks}&rdquo;</p>
              <ul className="mt-5 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
                {a.needs.map((n) => (
                  <li key={n} className="flex items-center gap-2">
                    <span className="size-1 rounded-full bg-ink/40" aria-hidden /> {n}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </ul>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Personalised presentation. <span className="font-medium text-ink">Consistent facts.</span>
        </p>
      </div>
    </Section>
  );
}
