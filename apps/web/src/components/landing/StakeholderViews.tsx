import { FileText } from "lucide-react";
import { MockFrame, Section } from "./primitives";
import { Reveal } from "./Reveal";
import { Tabs, type TabItem } from "./Tabs";

interface View {
  id: string;
  role: string;
  style: string;
  order: string[];
  question: string;
  answer: string;
  source: string;
}

export const VIEWS: View[] = [
  {
    id: "ceo",
    role: "CEO",
    style: "Concise, professional, outcome-oriented",
    order: ["Business impact", "Total investment", "Risk", "Timeline"],
    question: "What does this cost us in year one?",
    answer: "₹6,00,000 in year one: licence plus one-time implementation. Support is optional.",
    source: "p. 7 · Pricing",
  },
  {
    id: "pm",
    role: "PM",
    style: "Conversational, customer- and roadmap-focused",
    order: ["Customer value", "Adoption plan", "Success metrics", "Roadmap fit"],
    question: "How do we roll this out to users?",
    answer: "Rollout is phased: a pilot team in weeks 1–4, then the full org by week 10, with adoption reviewed at each phase gate.",
    source: "p. 4 · Delivery plan",
  },
  {
    id: "dev",
    role: "Developer",
    style: "Precise, technical, implementation-focused",
    order: ["Architecture", "APIs & integrations", "Security", "Effort"],
    question: "Which auth methods are supported?",
    answer: "The document specifies OAuth 2.0 for the REST API. SSO/SAML is not stated — flagged as a gap for the author.",
    source: "p. 9 · Security §1",
  },
  {
    id: "procurement",
    role: "Procurement",
    style: "Formal, explicit, careful with contractual wording",
    order: ["Pricing", "Contract terms", "Compliance", "Liabilities"],
    question: "Are prices inclusive of tax?",
    answer: "No. Section 7 states that all listed prices are exclusive of applicable taxes.",
    source: "p. 7 · Pricing, note 1",
  },
];

function ViewPanel({ v }: { v: View }) {
  return (
    <MockFrame label={`less.app/b/acme-proposal?role=${v.id}`}>
      <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="border-b border-border p-5 md:border-r md:border-b-0">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Reading order for {v.role}</p>
          <ol className="mt-3 space-y-2">
            {v.order.map((o, i) => (
              <li key={o} className="flex items-center gap-3 rounded-md border border-border px-3 py-2 text-sm text-ink">
                <span className="font-mono text-[11px] text-lx">{String(i + 1).padStart(2, "0")}</span> {o}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-muted-foreground">
            Answer style: <span className="text-ink">{v.style}</span>
          </p>
        </div>
        <div className="space-y-3 bg-paper p-5 text-sm">
          <p className="ml-auto w-fit max-w-[90%] rounded-lg rounded-br-sm bg-ink px-3 py-2 text-white">{v.question}</p>
          <div className="max-w-[95%] rounded-lg rounded-bl-sm border border-border bg-white px-3 py-2 text-ink">
            {v.answer}
            <span className="mt-2 flex items-center gap-1 font-mono text-[10px] text-lx">
              <FileText className="size-3" aria-hidden /> {v.source}
            </span>
          </div>
        </div>
      </div>
    </MockFrame>
  );
}

export function StakeholderViews() {
  const items: TabItem[] = VIEWS.map((v) => ({ id: v.id, label: v.role, panel: <ViewPanel v={v} /> }));
  return (
    <Section
      id="views"
      eyebrow="05 / Stakeholder views"
      title="Same brochure. Different first page."
      lede="Each role gets its priorities first and answers in its register. The facts underneath never change — only the order and the tone."
    >
      <Reveal>
        <Tabs items={items} label="Stakeholder view" />
      </Reveal>
    </Section>
  );
}
