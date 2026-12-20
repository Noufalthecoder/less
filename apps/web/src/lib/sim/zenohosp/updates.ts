/**
 * "Create new version" for the ZenoHosp folder: a product update fetched after v1 was generated.
 *
 * The update adds passages to existing sections and one new section (page 18). The document
 * overview marks them "New"; generating again writes v2 of each brochure with a "What's new" page.
 * Demo copy: replace with the real release notes before showing it outside the team.
 */
import type { Block, Page } from "@/lib/types";
import type { SourceChunk, SourceDocument } from "../types";
import { ZH_ROLES, type ZhRoleId } from "./constants";

export const ZH_UPDATE = {
  id: "zh-update-2026-12",
  label: "December 2026 product update",
  source: "ZenoHosp release notes",
  /** Shown on the loading page, ~0.9 s each. */
  steps: [
    "Fetching new data from ZenoHosp release notes",
    "Checking for data changed since v1",
    "Comparing with zenohosp-brochure.pdf",
    "Marking new and updated sections",
  ],
} as const;

export const ZH_UPDATE_FETCH_MS = 4200;

/** The page the new section lives on (the brochure has 17). */
export const ZH_UPDATE_PAGE = 18;

const chunk = (c: Omit<SourceChunk, "origin" | "kind"> & { kind?: SourceChunk["kind"] }): SourceChunk => ({ kind: "paragraph", origin: "source", ...c });

export const ZH_UPDATE_CHUNKS: SourceChunk[] = [
  chunk({ id: "zh_06_90", page: 6, section: "HMS · update", sectionId: "zs_hms", text: "ABHA ID linking at registration: create or verify a patient's ABHA number from the registration screen, and attach it to the UHID." }),
  chunk({ id: "zh_09_90", page: 9, section: "Lab · update", sectionId: "zs_lab", text: "Results post straight to the patient's record in HMS. Critical values now notify the ordering doctor as well as the lab." }),
  chunk({ id: "zh_12_90", page: 12, section: "Finance · update", sectionId: "zs_finance", text: "GST e-invoicing: generate the IRN and QR code from the billing screen, without re-entering the invoice in another portal." }),
  chunk({ id: "zh_15_90", page: 15, section: "Pharmacy · update", sectionId: "zs_pharmacy", text: "Drug interaction check at the POS counter: the pharmacist sees a warning before dispensing two prescribed medicines that interact." }),
  chunk({ id: "zh_18_01", page: ZH_UPDATE_PAGE, section: "Patient app & WhatsApp", sectionId: "zs_patient_app", text: "Patients book OPD appointments, receive lab reports and pay bills over WhatsApp. Appointment reminders go out automatically." }),
  chunk({ id: "zh_18_02", page: ZH_UPDATE_PAGE, section: "Patient app & WhatsApp", sectionId: "zs_patient_app", kind: "list", text: "OPD booking from WhatsApp; Lab reports as PDF on WhatsApp; Bill payment links; Automatic appointment reminders." }),
];

export const ZH_UPDATE_CHUNK_IDS = new Set(ZH_UPDATE_CHUNKS.map((c) => c.id));

/** Outline markers: a section is "new" or has "updated" passages. */
export const ZH_UPDATE_SECTIONS: Record<string, "new" | "updated"> = {
  zs_hms: "updated",
  zs_lab: "updated",
  zs_finance: "updated",
  zs_pharmacy: "updated",
  zs_patient_app: "new",
};

/** The source document with the update merged in (page 18 + a 15th section). */
export function withUpdate(doc: SourceDocument, chunks: SourceChunk[]): { doc: SourceDocument; chunks: SourceChunk[] } {
  const all = [...chunks, ...ZH_UPDATE_CHUNKS].sort((a, b) => a.page - b.page || a.id.localeCompare(b.id));
  const sections = [
    ...doc.sections.map((s) => ({ ...s, chunkIds: all.filter((c) => c.sectionId === s.id).map((c) => c.id) })),
    { id: "zs_patient_app", number: String(doc.sections.length + 1), title: "Patient app & WhatsApp", page: ZH_UPDATE_PAGE, chunkIds: ["zh_18_01", "zh_18_02"] },
  ];
  return {
    doc: {
      ...doc,
      pageCount: ZH_UPDATE_PAGE,
      pages: [...doc.pages, { number: ZH_UPDATE_PAGE, title: "Patient app & WhatsApp", sectionId: "zs_patient_app" }],
      sections,
      chunkIds: all.map((c) => c.id),
      summary: `${doc.summary} Updated with the ${ZH_UPDATE.label}.`,
    },
    chunks: all,
  };
}

// ------------------------------------------------------------------ v2 pages

const block = (id: string, type: Block["type"], content: Block["content"], chunks: string[]): Block =>
  ({ id, type, content, source_chunk_ids: chunks, locked: false }) as Block;

const NEW_FOR: Record<ZhRoleId, { lead: string; items: [string, string][] }> = {
  ceo: {
    lead: "Four changes that remove manual steps at the counter, the lab and the finance desk, and a new way for patients to reach the hospital.",
    items: [
      ["Patients on WhatsApp", "zh_18_01"],
      ["GST e-invoicing from the billing screen", "zh_12_90"],
      ["ABHA ID linked at registration", "zh_06_90"],
      ["Drug interaction check at the pharmacy counter", "zh_15_90"],
    ],
  },
  pm: {
    lead: "What changed in each module since v1, and where it sits in the patient journey.",
    items: [
      ["Registration: ABHA ID linked to the UHID", "zh_06_90"],
      ["Lab: results post to the HMS record; critical values reach the ordering doctor", "zh_09_90"],
      ["Pharmacy: interaction warning before dispensing", "zh_15_90"],
      ["Patient app: OPD booking, lab reports and bill payment on WhatsApp", "zh_18_02"],
    ],
  },
  general: {
    lead: "What’s new in ZenoHosp since v1, in brief.",
    items: [
      ["Patients book, get reports and pay on WhatsApp", "zh_18_01"],
      ["GST e-invoicing from the billing screen", "zh_12_90"],
      ["ABHA ID linked at registration", "zh_06_90"],
      ["Lab results post straight to the patient record", "zh_09_90"],
    ],
  },
  dev: {
    lead: "New integration points since v1.",
    items: [
      ["ABHA ID verification at registration, stored against the UHID", "zh_06_90"],
      ["Lab → HMS result posting and doctor notifications", "zh_09_90"],
      ["GST e-invoicing: IRN and QR generated in billing", "zh_12_90"],
      ["WhatsApp channel for bookings, reports and payment links", "zh_18_02"],
    ],
  },
};

/** "What's new" page appended to each role's v1 pages to make v2. */
export function whatsNewPage(role: ZhRoleId, order: number): Page {
  const n = NEW_FOR[role];
  const label = ZH_ROLES.find((r) => r.id === role)!.label;
  const ids = n.items.map(([, c]) => c);
  return {
    id: `zp_${role}_whats_new`,
    title: "What’s new",
    order,
    role_tags: [label],
    blocks: [
      block(`zb_${role}_wn_h`, "heading", { text: `What’s new in ZenoHosp`, level: 2 }, ids),
      block(`zb_${role}_wn_p`, "text", { html: `<p>${n.lead}</p>` }, ids),
      block(`zb_${role}_wn_l`, "list", { items: n.items.map(([t]) => t), ordered: false }, ids),
      block(`zb_${role}_wn_c`, "callout", { tone: "info", title: "From the December 2026 product update", body: "Every item above cites the release notes LESS. fetched for this version." }, ids),
    ],
  };
}
