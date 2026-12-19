/**
 * The three stakeholder brochures generated from zenohosp-brochure.pdf (CEO, Product Manager,
 * Developer). Pre-built and stored; the Generate flow reveals the ones the author selects.
 *
 * Every factual block cites ZenoHosp source chunks (`zh_*`, see ./source.ts).
 * OWNER: brochures agent — replace the placeholder pages with the full brochures.
 */
import type { Page } from "@/lib/types";
import type { BrochureVersion, SimBrochure } from "../types";
import { ZH_AUTHOR, ZH_DOC_ID, ZH_ROLES, type ZhRoleId } from "./constants";

const GENERATED_AT = "2026-12-20T10:05:00+05:30";

/** Placeholder until the full pages land. */
function placeholderPages(role: ZhRoleId): Page[] {
  const label = ZH_ROLES.find((r) => r.id === role)!.label;
  return [
    {
      id: `zp_${role}_cover`,
      title: "Overview",
      order: 1,
      role_tags: [label],
      blocks: [
        { id: `zb_${role}_h`, type: "heading", content: { text: "The hospital, finally on one OS", level: 1 }, source_chunk_ids: ["zh_01_01"], locked: false },
        { id: `zb_${role}_p`, type: "text", content: { html: "<p>Every workflow connected, from patient registration to GST filing.</p>" }, source_chunk_ids: ["zh_01_01"], locked: false },
      ],
    },
  ];
}

export const ZH_PAGES: Record<ZhRoleId, Page[]> = {
  ceo: placeholderPages("ceo"),
  pm: placeholderPages("pm"),
  dev: placeholderPages("dev"),
};

export const ZH_SIM_BROCHURES: SimBrochure[] = ZH_ROLES.map((r) => ({
  id: r.brochureId,
  documentId: ZH_DOC_ID,
  title: `ZenoHosp for the ${r.label}`,
  theme: { primary: "#C23A14", font: "Geist" },
  createdAt: GENERATED_AT,
  liveVersion: 0,
}));

/** v1 of each brochure — status "draft" until the author releases it. */
export const ZH_SEED_VERSIONS: Record<string, BrochureVersion[]> = Object.fromEntries(
  ZH_ROLES.map((r) => [
    r.brochureId,
    [
      {
        brochureId: r.brochureId,
        version: 1,
        label: `v1 — Generated for the ${r.label}`,
        status: "draft",
        createdAt: GENERATED_AT,
        author: ZH_AUTHOR.name,
        documentId: ZH_DOC_ID,
        changeSummary: [`Generated from the 17-page ZenoHosp brochure for the ${r.label}`],
        pages: ZH_PAGES[r.id],
      } satisfies BrochureVersion,
    ],
  ]),
);
