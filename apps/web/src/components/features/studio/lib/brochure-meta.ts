/**
 * Everything the Studio, preview and publish screens need to know about a brochure, for either
 * use case (SRM Hospitals proposal or the ZenoHosp stakeholder brochures). Use this instead of the
 * SRM Hospitals constants so screens work for any brochure id.
 */
import { folderFor, simBrochureFor } from "@/lib/sim/registry";
import {
  BROCHURE_ID,
  CHUNKS_BY_ID,
  PROPOSAL_SHORT_TITLE,
  ROLE_IDS,
  ROLE_LABEL,
  SELLER,
  SIM_BROCHURE,
  SOURCE_CHUNKS,
  SOURCE_DOCUMENT,
  chunkLabel,
} from "@/lib/sim/seed";
import type { SourceChunk } from "@/lib/sim/types";
import { ZH_COMPANY, ZH_DOC_ID, ZH_FILENAME, ZH_ROUTES, type ZhRole, zhRoleForBrochure } from "@/lib/sim/zenohosp/constants";
import { ZH_CHUNKS, ZH_CHUNKS_BY_ID, zhChunkLabel } from "@/lib/sim/zenohosp/source";
import type { BrochureTheme } from "@/lib/types";

/** Every source chunk across both use cases (ids don't collide: `chk_*` vs `zh_*`). */
export const ALL_CHUNKS_BY_ID: Record<string, SourceChunk> = { ...CHUNKS_BY_ID, ...ZH_CHUNKS_BY_ID };

export interface ChatSuggestion {
  label: string;
  instruction: string;
}

export interface BrochureMeta {
  id: string;
  title: string;
  theme: BrochureTheme;
  /** Who the content is from (reader consent notice, chat answers). */
  company: string;
  documentId: string;
  sourceFilename: string;
  sourceHref: string;
  folderId: string | undefined;
  chunks: Record<string, SourceChunk>;
  chunkList: SourceChunk[];
  chunkLabel: (id: string) => string;
  /** Stakeholder tags the author can toggle on a page. */
  roleOptions: string[];
  /** Stakeholder this brochure is written for (ZenoHosp); undefined for multi-role brochures. */
  zhRole: ZhRole | undefined;
  /** Furrow AI findings, locks and rewrite proposals exist for SRM Hospitals only. */
  isNorthwind: boolean;
  chatSuggestions: ChatSuggestion[];
}

const NORTHWIND_SUGGESTIONS: ChatSuggestion[] = [
  { label: "Shorter, keep commitments", instruction: "Reduce the text while preserving all commitments." },
  { label: "For a non-technical executive", instruction: "Explain this for a non-technical executive." },
  { label: "Plain English", instruction: "Rewrite in plain English without changing any values." },
];

const ZH_SUGGESTIONS: Record<string, ChatSuggestion[]> = {
  ceo: [
    { label: "Shorter for a CEO", instruction: "Make this shorter and sharper for a hospital CEO. Keep every fact." },
    { label: "Lead with the outcome", instruction: "Rewrite so the business outcome comes first, in one or two sentences." },
    { label: "Plain English", instruction: "Rewrite in plain English for a non-technical executive. Don't add claims." },
  ],
  pm: [
    { label: "Explain FEFO in one line", instruction: "Explain FEFO (first expiry, first out) in one plain line, keeping the rest." },
    { label: "Make it scannable", instruction: "Make this more scannable for a product manager. Keep every step and term." },
    { label: "Shorter", instruction: "Make this shorter without dropping any module or step." },
  ],
  dev: [
    { label: "More precise", instruction: "Make this more precise for a software developer. Don't add facts that aren't in the text." },
    { label: "Explain UHID", instruction: "Explain UHID (unique health ID) in a few words where it first appears, keeping the rest." },
    { label: "Shorter", instruction: "Make this shorter while keeping every system, subdomain and data item." },
  ],
};

/** Metadata for a brochure id, or null when the id is unknown. */
export function brochureMeta(brochureId: string): BrochureMeta | null {
  const sim = simBrochureFor(brochureId);
  if (!sim) return null;
  const zhRole = zhRoleForBrochure(brochureId);
  if (zhRole) {
    return {
      id: brochureId,
      title: sim.title,
      theme: sim.theme,
      company: ZH_COMPANY,
      documentId: ZH_DOC_ID,
      sourceFilename: ZH_FILENAME,
      sourceHref: ZH_ROUTES.document,
      folderId: folderFor(brochureId)?.id,
      chunks: ZH_CHUNKS_BY_ID,
      chunkList: ZH_CHUNKS,
      chunkLabel: zhChunkLabel,
      roleOptions: [zhRole.label],
      zhRole,
      isNorthwind: false,
      chatSuggestions: ZH_SUGGESTIONS[zhRole.id] ?? [],
    };
  }
  return {
    id: brochureId,
    title: brochureId === BROCHURE_ID ? PROPOSAL_SHORT_TITLE : sim.title,
    theme: brochureId === BROCHURE_ID ? SIM_BROCHURE.theme : sim.theme,
    company: SELLER,
    documentId: SOURCE_DOCUMENT.id,
    sourceFilename: SOURCE_DOCUMENT.filename,
    sourceHref: `/app/documents/${SOURCE_DOCUMENT.id}`,
    folderId: folderFor(brochureId)?.id,
    chunks: CHUNKS_BY_ID,
    chunkList: SOURCE_CHUNKS,
    chunkLabel,
    roleOptions: ROLE_IDS.map((r) => ROLE_LABEL[r]),
    zhRole: undefined,
    isNorthwind: brochureId === BROCHURE_ID,
    chatSuggestions: NORTHWIND_SUGGESTIONS,
  };
}

export const brochureHref = (brochureId: string) => `/app/brochures/${brochureId}`;
export const editHref = (brochureId: string, pageId?: string | null) =>
  `/app/brochures/${brochureId}?mode=edit${pageId ? `&page=${encodeURIComponent(pageId)}` : ""}`;
export const folderHref = (folderId: string) => `/app/brochures/folder/${folderId}`;
