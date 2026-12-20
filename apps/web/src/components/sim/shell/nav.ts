import { BarChart3, FileText, Home, LayoutTemplate, type LucideIcon, PenTool, Settings } from "lucide-react";
import { BROCHURE_ID, DOC_ID } from "@/lib/sim/constants";
import { FOLDERS } from "@/lib/sim/registry";
import { ZH_DOC_ID, ZH_ROLES } from "@/lib/sim/zenohosp/constants";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Whether the item is active for a pathname. */
  match: (path: string) => boolean;
  /** Opens another app (e.g. medraw) in a new tab. */
  external?: boolean;
}

/** Boards: medraw, the collaborative whiteboard (source in apps/medraw), served from its live deploy. */
export const MEDRAW_URL = "https://medraw.zenohosp.com";

/**
 * The live board for a brochure: Boards opens the board with this exact title (creating it once),
 * so everyone who follows the link lands on the same one. "present": open it presenting your view;
 * "follow": join and follow whoever presents.
 */
export function boardHref(title: string, mode: "present" | "follow"): string {
  return `${MEDRAW_URL}/new?${new URLSearchParams({ title, [mode]: "1" }).toString()}`;
}

const isAnalytics = (p: string) => /^\/app\/brochures\/[^/]+\/(analytics|collective)/.test(p) || p.startsWith("/app/analytics");

export const NAV: NavItem[] = [
  { label: "Home", href: "/app", icon: Home, match: (p) => p === "/app" },
  { label: "Documents", href: "/app/documents", icon: FileText, match: (p) => p.startsWith("/app/documents") },
  { label: "Brochures", href: "/app/brochures", icon: LayoutTemplate, match: (p) => p.startsWith("/app/brochures") && !isAnalytics(p) },
  { label: "Analytics", href: `/app/brochures/${BROCHURE_ID}/analytics`, icon: BarChart3, match: isAnalytics },
  { label: "Boards", href: MEDRAW_URL, icon: PenTool, match: () => false, external: true },
  { label: "Settings", href: "/app/settings", icon: Settings, match: (p) => p.startsWith("/app/settings") },
];

const SEGMENT_LABEL: Record<string, string> = {
  documents: "Documents",
  brochures: "Brochures",
  intelligence: "Intelligence",
  friction: "Furrow AI friction",
  furrow: "Furrow AI analysis",
  generating: "Generating",
  updates: "Fetching new data",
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
/** `folderNames` overrides a folder's static name, e.g. the ZenoHosp folder shown as "ZenoHosp_<client>". */
export function breadcrumbFor(pathname: string, folderNames: Record<string, string> = {}): Crumb[] {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["app", ...]
  const crumbs: Crumb[] = [{ label: "ZenoHosp", href: "/app" }];
  if (parts.length <= 1) return [...crumbs, { label: "Home", href: "/app" }];
  let href = "/app";
  for (let i = 1; i < parts.length; i++) {
    const seg = decodeURIComponent(parts[i]!);
    href += `/${parts[i]}`;
    const prev = parts[i - 1];
    let label = SEGMENT_LABEL[seg] ?? seg;
    if (seg === "folder" && prev === "brochures") continue; // /app/brochures/folder/[id] → "Brochures / ZenoHosp"
    if (prev === "documents") label = seg === DOC_ID ? "SRM Hospitals proposal (PDF)" : seg === ZH_DOC_ID ? "ZenoHosp brochure (PDF)" : "Document";
    if (prev === "folder") label = folderNames[seg] ?? FOLDERS.find((f) => f.id === seg)?.name ?? "Folder";
    if (prev === "brochures" && seg !== "generating" && seg !== "updates") {
      const zh = ZH_ROLES.find((r) => r.brochureId === seg);
      const folder = zh ? FOLDERS.find((f) => f.brochureIds.includes(seg)) : undefined;
      if (folder) crumbs.push({ label: folderNames[folder.id] ?? folder.name, href: `/app/brochures/folder/${folder.id}` });
      label = seg === BROCHURE_ID ? "SRM Hospitals proposal" : zh ? (zh.id === "general" ? "General brochure" : `For the ${zh.label}`) : "Brochure";
    }
    crumbs.push({ label, href });
  }
  return crumbs;
}
