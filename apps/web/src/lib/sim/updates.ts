/**
 * "Create new version" per folder: what the loader fetches, which sections it marks New, and where
 * the author lands afterwards (the document overview, with the New markers in the outline).
 */
import { DOC_ID } from "./constants";
import { SOURCE_DOCUMENT } from "./seed";
import { NW_UPDATE, NW_UPDATE_CHUNKS, NW_UPDATE_SECTIONS } from "./seed/update";
import { ZH_DOC_ID, ZH_FILENAME, ZH_FOLDER_ID } from "./zenohosp/constants";
import { ZH_SOURCE_DOCUMENT } from "./zenohosp/source";
import { ZH_UPDATE, ZH_UPDATE_CHUNKS, ZH_UPDATE_SECTIONS } from "./zenohosp/updates";
import type { SourceChunk, SourceDocument } from "./types";

export interface FolderUpdateConfig {
  folderId: string;
  docId: string;
  label: string;
  source: string;
  filename: string;
  steps: readonly string[];
  found: { id: string; kind: "new" | "updated"; title: string; passages: number }[];
  /** Document overview with the New markers. */
  returnHref: string;
}

export const NW_FOLDER_ID = "northwind";
export const UPDATE_FETCH_MS = 4200;

const found = (doc: SourceDocument, marks: Record<string, "new" | "updated">, chunks: SourceChunk[]) =>
  Object.entries(marks).map(([id, kind]) => ({
    id,
    kind,
    title: doc.sections.find((s) => s.id === id)?.title ?? chunks.find((c) => c.sectionId === id)?.section.replace(/^\d+\.\s*/, "") ?? id,
    passages: chunks.filter((c) => c.sectionId === id).length,
  }));

const CONFIGS: FolderUpdateConfig[] = [
  {
    folderId: ZH_FOLDER_ID,
    docId: ZH_DOC_ID,
    label: ZH_UPDATE.label,
    source: ZH_UPDATE.source,
    filename: ZH_FILENAME,
    steps: ZH_UPDATE.steps,
    found: found(ZH_SOURCE_DOCUMENT, ZH_UPDATE_SECTIONS, ZH_UPDATE_CHUNKS),
    returnHref: `/app/documents/${ZH_DOC_ID}?updates=1`,
  },
  {
    folderId: NW_FOLDER_ID,
    docId: DOC_ID,
    label: NW_UPDATE.label,
    source: NW_UPDATE.source,
    filename: SOURCE_DOCUMENT.filename,
    steps: NW_UPDATE.steps,
    found: found(SOURCE_DOCUMENT, NW_UPDATE_SECTIONS, NW_UPDATE_CHUNKS),
    returnHref: `/app/documents/${DOC_ID}?updates=1`,
  },
];

export function updateFor(folderId: string | null | undefined): FolderUpdateConfig | undefined {
  return CONFIGS.find((c) => c.folderId === folderId);
}

export const updatesHref = (folderId: string) => `/app/brochures/updates?folder=${encodeURIComponent(folderId)}`;
