import { BarChart3, FileText, Home, LayoutTemplate, type LucideIcon, Settings } from "lucide-react";
import { BROCHURE_ID, DOC_ID } from "@/lib/sim/constants";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Whether the item is active for a pathname. */
  match: (path: string) => boolean;
}

const isAnalytics = (p: string) => /^\/app\/brochures\/[^/]+\/(analytics|collective)/.test(p) || p.startsWith("/app/analytics");

export const NAV: NavItem[] = [
  { label: "Home", href: "/app", icon: Home, match: (p) => p === "/app" },
  { label: "Documents", href: "/app/documents", icon: FileText, match: (p) => p.startsWith("/app/documents") },
  { label: "Brochures", href: `/app/brochures/${BROCHURE_ID}/studio`, icon: LayoutTemplate, match: (p) => p.startsWith("/app/brochures") && !isAnalytics(p) },
  { label: "Analytics", href: `/app/brochures/${BROCHURE_ID}/analytics`, icon: BarChart3, match: isAnalytics },
  { label: "Settings", href: "/app/settings", icon: Settings, match: (p) => p.startsWith("/app/settings") },
];

const SEGMENT_LABEL: Record<string, string> = {
  documents: "Documents",
  brochures: "Brochures",
  intelligence: "Intelligence",
  friction: "Furrow friction",
  studio: "Studio",
  publish: "Publish",
  versions: "Versions",
  analytics: "Analytics",
  collective: "Collective insight",
  settings: "Settings",
};

export interface Crumb {
  label: string;
  href: string;
}

/** Breadcrumb for an /app pathname. Doc/brochure ids map to friendly titles. */
export function breadcrumbFor(pathname: string): Crumb[] {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["app", ...]
  const crumbs: Crumb[] = [{ label: "Lumen Support AI", href: "/app" }];
  if (parts.length <= 1) return [...crumbs, { label: "Home", href: "/app" }];
  let href = "/app";
  for (let i = 1; i < parts.length; i++) {
    const seg = decodeURIComponent(parts[i]!);
    href += `/${parts[i]}`;
    const prev = parts[i - 1];
    let label = SEGMENT_LABEL[seg] ?? seg;
    if (prev === "documents") label = seg === DOC_ID ? "Northwind proposal (PDF)" : "Document";
    if (prev === "brochures") label = seg === BROCHURE_ID ? "Northwind proposal" : "Brochure";
    // /app/brochures/[id] has no page of its own → link the brochure crumb to its studio.
    if (prev === "brochures") crumbs.push({ label, href: `${href}/studio` });
    else crumbs.push({ label, href });
  }
  return crumbs;
}
