/** Query contract for /app/brochures/generating: ?doc=<docId>&roles=ceo,pm,dev&kw=<comma list>&client=<hospital>. */
import { cleanClient, ZH_DOC_ID, ZH_ROLES, ZH_ROUTES, type ZhRoleId } from "@/lib/sim/zenohosp/constants";

const ALL: ZhRoleId[] = ZH_ROLES.map((r) => r.id);

/** Suggested keywords for the selected roles, in role order, de-duplicated. */
export function keywordsFor(roles: ZhRoleId[]): string[] {
  return [...new Set(ZH_ROLES.filter((r) => roles.includes(r.id)).flatMap((r) => r.keywords))];
}

export function generatingHref({ doc, roles, keywords, update, client }: { doc: string; roles: ZhRoleId[]; keywords: string[]; update?: boolean; client?: string }): string {
  const q = new URLSearchParams({ doc, roles: roles.join(","), kw: keywords.join(",") });
  if (client && cleanClient(client)) q.set("client", cleanClient(client));
  if (update) q.set("update", "1");
  return `${ZH_ROUTES.generating}?${q.toString().replace(/%2C/g, ",")}`;
}

export interface GeneratingParams {
  doc: string;
  roles: ZhRoleId[];
  keywords: string[];
  /** Generating a new version from the fetched product update (writes v2). */
  update: boolean;
  /** The client the brochures are for (usually a hospital); empty when not given. */
  client: string;
}

/** Lenient parse: unknown or missing roles fall back to all three; keywords fall back to the roles' suggestions. */
export function parseGenerating(get: (key: string) => string | null): GeneratingParams {
  const roles = (get("roles") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ZhRoleId => (ALL as string[]).includes(s));
  const picked = roles.length ? ALL.filter((r) => roles.includes(r)) : ALL;
  const kwRaw = get("kw");
  const keywords =
    kwRaw == null
      ? keywordsFor(picked)
      : [...new Set(kwRaw.split(",").map((s) => s.replace(/\s+/g, " ").trim().slice(0, 40)).filter(Boolean))].slice(0, 16);
  return { doc: get("doc") || ZH_DOC_ID, roles: picked, keywords, update: get("update") === "1", client: cleanClient(get("client") ?? "") };
}
