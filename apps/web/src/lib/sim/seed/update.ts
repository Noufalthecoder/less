/**
 * "Create new version" for the SRM Hospitals folder: a ZenoHosp product update fetched after v2 went live.
 *
 * The update adds passages to three existing sections and one new section (page 14). The document
 * overview marks them "New"; generating again writes v3 of the proposal with a "What's new" page.
 * Demo copy: replace with the real release notes before showing it outside the team.
 */
import type { Block, Page } from "@/lib/types";
import type { SourceChunk, SourceDocument } from "../types";
import { ROLE_LABEL } from "./stakeholders";

export const NW_UPDATE = {
  id: "nw-update-2027-01",
  label: "January 2027 product update",
  source: "ZenoHosp release notes",
  /** Shown on the loading page. */
  steps: [
    "Fetching new data from ZenoHosp release notes",
    "Checking for data changed since v2",
    "Comparing with the SRM Hospitals proposal",
    "Marking new and updated sections",
  ],
} as const;

/** The page the new section lives on (12 pages + the addendum on 13). */
export const NW_UPDATE_PAGE = 14;

const chunk = (c: Omit<SourceChunk, "origin" | "kind"> & { kind?: SourceChunk["kind"] }): SourceChunk => ({ kind: "paragraph", origin: "source", ...c });

export const NW_UPDATE_CHUNKS: SourceChunk[] = [
  chunk({ id: "chk_03_90", page: 3, section: "3. Solution overview · update", sectionId: "sec_03", text: "Voice channel: the assistant now answers inbound shipment-status calls and hands the caller to an agent with the transcript attached." }),
  chunk({ id: "chk_04_90", page: 4, section: "4. Architecture and integrations · update", sectionId: "sec_04", text: "New connectors for SAP TM and Oracle OTM read shipment milestones directly, so answers no longer wait for the nightly sync." }),
  chunk({ id: "chk_08_90", page: 8, section: "8. Service levels and support · update", sectionId: "sec_08", text: "Live quality dashboard: deflection, hand-off reasons and answer accuracy per channel, refreshed every 15 minutes." }),
  chunk({ id: "chk_14_01", page: NW_UPDATE_PAGE, section: "14. Multilingual support", sectionId: "sec_14", text: "Customers can write or call in Hindi, Tamil, Telugu, Kannada, Marathi and Bengali. Answers cite the same English source passages." }),
  chunk({ id: "chk_14_02", page: NW_UPDATE_PAGE, section: "14. Multilingual support", sectionId: "sec_14", kind: "list", text: "Six Indian languages on chat and voice; Language detected per message; Agents see the original and an English translation." }),
];

export const NW_UPDATE_CHUNK_IDS = new Set(NW_UPDATE_CHUNKS.map((c) => c.id));

/** Outline markers: a section is "new" or has "updated" passages. */
export const NW_UPDATE_SECTIONS: Record<string, "new" | "updated"> = {
  sec_03: "updated",
  sec_04: "updated",
  sec_08: "updated",
  sec_14: "new",
};

/** The source document with the update merged in (page 14 + a new section). */
export function withNwUpdate(doc: SourceDocument, chunks: SourceChunk[]): { doc: SourceDocument; chunks: SourceChunk[] } {
  const all = [...chunks, ...NW_UPDATE_CHUNKS].sort((a, b) => a.page - b.page || a.id.localeCompare(b.id));
  const sections = [
    ...doc.sections.map((s) => ({ ...s, chunkIds: all.filter((c) => c.sectionId === s.id).map((c) => c.id) })),
    { id: "sec_14", number: "14", title: "Multilingual support", page: NW_UPDATE_PAGE, chunkIds: ["chk_14_01", "chk_14_02"] },
  ];
  return {
    doc: {
      ...doc,
      pageCount: NW_UPDATE_PAGE,
      pages: [...doc.pages, { number: NW_UPDATE_PAGE, title: "Multilingual support", sectionId: "sec_14" }],
      sections,
      chunkIds: all.map((c) => c.id),
      summary: `${doc.summary} Updated with the ${NW_UPDATE.label}.`,
    },
    chunks: all,
  };
}

const block = (id: string, type: Block["type"], content: Block["content"], chunks: string[]): Block =>
  ({ id, type, content, source_chunk_ids: chunks, locked: false }) as Block;

const ITEMS: [string, string][] = [
  ["Voice: shipment-status calls answered, hand-off with transcript", "chk_03_90"],
  ["Direct SAP TM and Oracle OTM connectors, no nightly sync", "chk_04_90"],
  ["Live quality dashboard, refreshed every 15 minutes", "chk_08_90"],
  ["Six Indian languages on chat and voice", "chk_14_02"],
];

/** "What's new" page appended to the latest version's pages to make the next version. */
export function nwWhatsNewPage(order: number): Page {
  const ids = ITEMS.map(([, c]) => c);
  return {
    id: "np_whats_new",
    title: "What’s new",
    order,
    role_tags: Object.values(ROLE_LABEL),
    blocks: [
      block("nb_wn_h", "heading", { text: "What’s new since v2", level: 2 }, ids),
      block("nb_wn_p", "text", { html: "<p>Four changes from the latest ZenoHosp release that matter for SRM Hospitals’ support desk.</p>" }, ids),
      block("nb_wn_l", "list", { items: ITEMS.map(([t]) => t), ordered: false }, ids),
      block("nb_wn_c", "callout", { tone: "info", title: `From the ${NW_UPDATE.label}`, body: "Every item above cites the release notes LESS. fetched for this version." }, ids),
    ],
  };
}
