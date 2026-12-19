/**
 * One shared fact set — sample proposal data. Every personalised view renders
 * these exact values; only emphasis, order and wording change.
 */
export interface SourceFact {
  id: "licence" | "implementation" | "golive" | "hosting";
  value: string;
  source: string;
}

export const SAMPLE_FACTS: Record<SourceFact["id"], SourceFact> = {
  licence: { id: "licence", value: "₹4,50,000 / year licence", source: "p.7 · Pricing" },
  implementation: { id: "implementation", value: "Implementation ₹1,20,000 one-time", source: "p.7 · Pricing" },
  golive: { id: "golive", value: "Go-live in 10 weeks", source: "p.9 · Timeline" },
  hosting: { id: "hosting", value: "SOC 2 Type II hosting partner", source: "p.11 · Security" },
};

export const SOURCE_DOC = "Enterprise SaaS Proposal";
