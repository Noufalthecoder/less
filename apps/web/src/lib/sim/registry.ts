/**
 * Brochure + folder registry across both use cases.
 *
 * - Folder "northwind": the SRM Hospitals proposal brochure (v1, v2 seed; live = v2).
 * - Folder "zenohosp": CEO / Product Manager / Developer brochures, revealed by the Generate flow.
 *
 * Use `seedVersionsFor`, `simBrochureFor`, `defaultPublishSettings` instead of importing the
 * SRM Hospitals constants when code should work for any brochure.
 */
import { BROCHURE_ID, BUYER, DOC_ID, PUBLISH_SETTINGS, SEED_VERSIONS, SELLER, SIM_BROCHURE } from "./seed";
import type { BrochureVersion, PublishSettings, SimBrochure } from "./types";
import { ZH_SEED_VERSIONS, ZH_SIM_BROCHURES } from "./zenohosp/brochures";
import { ZH_COMPANY, ZH_DOC_ID, ZH_FOLDER_ID, ZH_ROLES } from "./zenohosp/constants";

export interface BrochureFolder {
  id: string;
  name: string;
  /** Source document the folder's brochures come from. */
  documentId: string;
  description: string;
  /** All brochure ids that can live in this folder (visibility is decided by the store). */
  brochureIds: string[];
}

export const FOLDERS: BrochureFolder[] = [
  { id: ZH_FOLDER_ID, name: ZH_COMPANY, documentId: ZH_DOC_ID, description: "One brochure per stakeholder, from zenohosp-brochure.pdf", brochureIds: ZH_ROLES.map((r) => r.brochureId) },
  { id: "northwind", name: `${SELLER}_${BUYER}`, documentId: DOC_ID, description: "AI customer support automation proposal", brochureIds: [BROCHURE_ID] },
];

export const SIM_BROCHURES: SimBrochure[] = [SIM_BROCHURE, ...ZH_SIM_BROCHURES];

export function simBrochureFor(brochureId: string): SimBrochure | undefined {
  return SIM_BROCHURES.find((b) => b.id === brochureId);
}

export function folderFor(brochureId: string): BrochureFolder | undefined {
  return FOLDERS.find((f) => f.brochureIds.includes(brochureId));
}

export function seedVersionsFor(brochureId: string): BrochureVersion[] {
  if (brochureId === BROCHURE_ID) return SEED_VERSIONS;
  return ZH_SEED_VERSIONS[brochureId] ?? [];
}

/** Publish settings before the author changes anything. ZenoHosp brochures start unpublished (liveVersion 0). */
export function defaultPublishSettings(brochureId: string): PublishSettings {
  if (brochureId === BROCHURE_ID) return PUBLISH_SETTINGS;
  const role = ZH_ROLES.find((r) => r.brochureId === brochureId);
  const token = role?.shareToken ?? brochureId;
  return {
    ...structuredClone(PUBLISH_SETTINGS),
    brochureId,
    shareToken: token,
    sharePath: `/b/${token}`,
    liveVersion: 0,
    roleEntryLinks: [],
    expiresAt: null,
  };
}
