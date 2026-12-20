import {
  Briefcase,
  Code2,
  Cpu,
  Gavel,
  type LucideIcon,
  Megaphone,
  PiggyBank,
  Settings2,
  ShoppingCart,
  Target,
  TrendingUp,
} from "lucide-react";

export type Tint = "cream" | "butter" | "blush" | "peach" | "rose";

export interface Role {
  id: string;
  title: string;
  short: string;
  icon: LucideIcon;
  tint: Tint;
  /** What this stakeholder looks for, from the product blueprint. */
  focus: string[];
}

export const ROLES: Role[] = [
  { id: "ceo", title: "CEO", short: "CEO", icon: Briefcase, tint: "butter", focus: ["Business impact", "Strategic value", "ROI"] },
  { id: "cto", title: "CTO", short: "CTO", icon: Cpu, tint: "cream", focus: ["Architecture", "Integrations", "Security"] },
  { id: "cfo", title: "CFO", short: "CFO", icon: PiggyBank, tint: "blush", focus: ["Cost", "Financial impact", "ROI"] },
  { id: "dev", title: "Developer", short: "Dev", icon: Code2, tint: "cream", focus: ["APIs", "Implementation", "SDKs"] },
  { id: "pm", title: "Product Manager", short: "PM", icon: Target, tint: "rose", focus: ["Features", "Roadmap", "Adoption"] },
  { id: "ops", title: "Operations", short: "Ops", icon: Settings2, tint: "peach", focus: ["Implementation", "Processes", "Support"] },
  { id: "legal", title: "Legal", short: "Legal", icon: Gavel, tint: "butter", focus: ["Compliance", "Commitments", "Liabilities"] },
  { id: "procurement", title: "Procurement", short: "Proc.", icon: ShoppingCart, tint: "peach", focus: ["Pricing", "Contracts", "Vendor evaluation"] },
  { id: "marketing", title: "Marketing", short: "Mktg", icon: Megaphone, tint: "rose", focus: ["Positioning", "Messaging", "Launch"] },
  { id: "sales", title: "Sales", short: "Sales", icon: TrendingUp, tint: "blush", focus: ["Buyer questions", "Objections", "Next steps"] },
];

export const roleById = (id: string): Role => {
  const r = ROLES.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown role ${id}`);
  return r;
};

/** Background / glow / ink classes per warm tint (ink colours meet AA on their own tint). */
export const TINT: Record<Tint, { bg: string; glow: string; ink: string; hex: string }> = {
  cream: { bg: "bg-lx-cream", glow: "shadow-[0_8px_30px_-6px_rgba(232,176,72,0.5)]", ink: "text-[#8A4B0F]", hex: "#F2C46B" },
  butter: { bg: "bg-lx-butter", glow: "shadow-[0_8px_30px_-6px_rgba(236,184,52,0.55)]", ink: "text-[#7A4A06]", hex: "#F5CF5E" },
  blush: { bg: "bg-lx-blush", glow: "shadow-[0_8px_30px_-6px_rgba(235,80,39,0.38)]", ink: "text-[#A8321A]", hex: "#A9DDE8" },
  peach: { bg: "bg-lx-peach", glow: "shadow-[0_8px_30px_-6px_rgba(249,160,110,0.55)]", ink: "text-[#9A4316]", hex: "#F9B48A" },
  rose: { bg: "bg-lx-rose", glow: "shadow-[0_8px_30px_-6px_rgba(215,38,30,0.3)]", ink: "text-[#B0241C]", hex: "#EE8A80" },
};
