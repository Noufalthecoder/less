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

export type Tint = "lavender" | "pink" | "peach" | "mint" | "sky";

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
  { id: "ceo", title: "CEO", short: "CEO", icon: Briefcase, tint: "lavender", focus: ["Business impact", "Strategic value", "ROI"] },
  { id: "cto", title: "CTO", short: "CTO", icon: Cpu, tint: "sky", focus: ["Architecture", "Integrations", "Security"] },
  { id: "cfo", title: "CFO", short: "CFO", icon: PiggyBank, tint: "mint", focus: ["Cost", "Financial impact", "ROI"] },
  { id: "dev", title: "Developer", short: "Dev", icon: Code2, tint: "sky", focus: ["APIs", "Implementation", "SDKs"] },
  { id: "pm", title: "Product Manager", short: "PM", icon: Target, tint: "pink", focus: ["Features", "Roadmap", "Adoption"] },
  { id: "ops", title: "Operations", short: "Ops", icon: Settings2, tint: "peach", focus: ["Implementation", "Processes", "Support"] },
  { id: "legal", title: "Legal", short: "Legal", icon: Gavel, tint: "lavender", focus: ["Compliance", "Commitments", "Liabilities"] },
  { id: "procurement", title: "Procurement", short: "Proc.", icon: ShoppingCart, tint: "peach", focus: ["Pricing", "Contracts", "Vendor evaluation"] },
  { id: "marketing", title: "Marketing", short: "Mktg", icon: Megaphone, tint: "pink", focus: ["Positioning", "Messaging", "Launch"] },
  { id: "sales", title: "Sales", short: "Sales", icon: TrendingUp, tint: "mint", focus: ["Buyer questions", "Objections", "Next steps"] },
];

export const roleById = (id: string): Role => {
  const r = ROLES.find((x) => x.id === id);
  if (!r) throw new Error(`Unknown role ${id}`);
  return r;
};

/** Background / glow / ink classes per pastel tint. */
export const TINT: Record<Tint, { bg: string; glow: string; ink: string; hex: string }> = {
  lavender: { bg: "bg-lx-lavender", glow: "shadow-[0_8px_30px_-6px_rgba(124,58,237,0.35)]", ink: "text-lx-violet", hex: "#B9A2FF" },
  pink: { bg: "bg-[#FDE8F7]", glow: "shadow-[0_8px_30px_-6px_rgba(245,182,230,0.7)]", ink: "text-[#A3367F]", hex: "#F5B6E6" },
  peach: { bg: "bg-lx-peach", glow: "shadow-[0_8px_30px_-6px_rgba(255,190,150,0.6)]", ink: "text-[#A4552A]", hex: "#FFC9A6" },
  mint: { bg: "bg-lx-mint", glow: "shadow-[0_8px_30px_-6px_rgba(120,210,165,0.55)]", ink: "text-[#1F7A52]", hex: "#9EE6C3" },
  sky: { bg: "bg-lx-sky", glow: "shadow-[0_8px_30px_-6px_rgba(120,170,235,0.55)]", ink: "text-[#2B5F9E]", hex: "#A9CCF5" },
};
