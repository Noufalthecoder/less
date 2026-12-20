export interface PricingTier {
  id: "free" | "starter" | "growth" | "business" | "enterprise";
  name: string;
  /** Small label next to the name. */
  badge?: string;
  /** Monthly price in INR; null = custom. */
  priceInr: number | null;
  tagline: string;
  cta: string;
  /** Usage allowances (monthly); absent for Enterprise (negotiated). */
  limits?: { uploads: number; activeBrochures: number };
  features: string[];
  highlight?: boolean;
}

/** Where "Contact sales" goes. TODO: point at the real sales contact once there is one. */
export const CONTACT_SALES_HREF = "/pricing#enterprise";

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "free",
    name: "Free",
    badge: "Get started",
    priceInr: 0,
    tagline: "For individuals exploring LESS.",
    cta: "Start for free",
    limits: { uploads: 10, activeBrochures: 5 },
    features: [
      "3 stakeholder experiences per document",
      "Basic brochure editor",
      "Grounded AI chat",
      "Basic Furrow AI analysis",
      "LESS. branding",
      "1 editor",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    badge: "For freelancers",
    priceInr: 1499,
    tagline: "For independent creators and consultants.",
    cta: "Choose Starter",
    limits: { uploads: 50, activeBrochures: 25 },
    features: [
      "10 stakeholder experiences per document",
      "Full brochure editor and AI editing",
      "Grounded chat and voice",
      "Furrow AI friction analysis",
      "Basic analytics",
      "3 editors",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    badge: "Most popular",
    priceInr: 4999,
    tagline: "For growing sales and marketing teams.",
    cta: "Choose Growth",
    limits: { uploads: 200, activeBrochures: 100 },
    highlight: true,
    features: [
      "Unlimited stakeholder profiles",
      "Advanced Canva-style and prompt editing",
      "Multilingual chat and voice",
      "Advanced Furrow AI analysis and rewrites",
      "Author question escalation",
      "Stakeholder alignment dashboard",
      "Advanced analytics",
      "10 editors",
    ],
  },
  {
    id: "business",
    name: "Business",
    badge: "For organisations",
    priceInr: 12999,
    tagline: "For multiple teams and high-volume content operations.",
    cta: "Choose Business",
    limits: { uploads: 750, activeBrochures: 500 },
    features: [
      "Everything in Growth",
      "Slack and Microsoft Teams integrations",
      "MCP and API access",
      "Custom branding and domains",
      "Team roles and approval workflows",
      "30 editors",
      "Advanced reporting",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    priceInr: null,
    tagline:
      "Private cloud and on-premises deployment, locally hosted models, SSO, audit logs, custom integrations, dedicated support and negotiated usage limits.",
    cta: "Contact sales",
    features: [],
  },
];

export const PRICING_FOOTNOTE = "All plans include free brochure viewing for recipients. All usage allowances apply monthly.";

export function formatInr(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}
