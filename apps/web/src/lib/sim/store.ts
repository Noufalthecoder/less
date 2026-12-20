"use client";

/**
 * Mutable demo state for the LESS. simulation (zustand + persist, localStorage key "less-sim-v1").
 *
 * The STORE ONLY HOLDS DELTAS on top of the immutable seed (`@/lib/sim/seed`): uploads, drafts,
 * user-saved versions, publish overrides, live reader questions, rewrite/finding decisions and
 * the pitch-tour state. Use the hooks at the bottom (useDocuments, useBrochureVersions, …) to get
 * seed + deltas merged; they are memoised and safe to call in render.
 *
 * SSR: the store is created with `skipHydration`. Server and first client render see the initial
 * (seed-only) state; `useSimHydrated()` rehydrates from localStorage after mount and returns true
 * once done. Gate anything that depends on persisted deltas on it to avoid hydration mismatch.
 * State also re-syncs across tabs (reader tab → analytics tab) via the `storage` event.
 */
import * as React from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import type { Page } from "@/lib/types";
import { FOLDERS, defaultPublishSettings, seedVersionsFor, simBrochureFor, type BrochureFolder } from "./registry";
import { AUTHOR, BUYER, DOC_ID } from "./constants";
import {
  BROCHURE_ID,
  PUBLISH_SETTINGS,
  QUESTIONS,
  REWRITE_PROPOSALS,
  SHARE_PATH,
  SOURCE_DOCUMENT,
} from "./seed";
import type {
  BrochureVersion,
  ConnectionState,
  ConnectorId,
  DocumentOrigin,
  DocumentStatus,
  FindingStatus,
  PublishSettings,
  ReaderFeedback,
  ReaderQuestion,
  RewriteProposal,
  RewriteStatus,
  SimBrochure,
  UploadedDocumentMeta,
} from "./types";
import { cleanClient, ZH_AUTHOR, ZH_DOC_ID, ZH_FOLDER_ID, ZH_ROLES, zhBrochureName, type ZhRoleId } from "./zenohosp/constants";
import { whatsNewPage, ZH_UPDATE } from "./zenohosp/updates";
import { ZH_SOURCE_DOCUMENT } from "./zenohosp/source";
import { NW_UPDATE, nwWhatsNewPage } from "./seed/update";

export const SIM_STORAGE_KEY = "less-sim-v1";
/** Bump when the persisted shape changes; older persisted state is discarded. */
// 3: client renamed to SRM Hospitals; older saved drafts still carry the previous names.
export const SIM_STORE_VERSION = 3;

// ------------------------------------------------------------------ state

export interface BrochureDraft {
  brochureId: string;
  /** Version the draft started from. */
  basedOnVersion: number;
  pages: Page[];
  updatedAt: string;
  /** Human-readable edit log for the change summary when saving a version. */
  edits: { at: string; pageId: string; blockId?: string; summary: string; via: "manual" | "prompt" | "rewrite" }[];
}

/** A product update fetched for a folder ("Create new version"); applied once the next version is generated. */
export interface FolderUpdateState {
  fetchedAt: string;
  appliedAt?: string;
}

export interface TourState {
  active: boolean;
  step: number; // 0-based
  cardOpen: boolean;
}

/** Progress through the ZenoHosp flow (upload → Furrow AI run → generate). */
export interface ZenoHospState {
  /** Set when zenohosp-brochure.pdf is uploaded (the document then appears in Documents). */
  uploadedAt?: string;
  /** Set when the simulated Furrow AI agent run finishes. */
  analysedAt?: string;
  /** Set when the author generates brochures; only these roles' brochures appear in the folder. */
  generation?: { roles: ZhRoleId[]; keywords: string[]; at: string; /** Client (usually a hospital) captured in the Generate dialog. */ client?: string };
  /** "Create new version": product update fetched (outline shows New markers) and, once generated, applied as v2. */
  update?: { fetchedAt: string; appliedAt?: string };
}

export interface PublishEvent {
  brochureId: string;
  version: number;
  at: string;
}

export interface SimData {
  /** Documents added during the demo (upload or simulated connector import). Seed doc is not here. */
  uploads: UploadedDocumentMeta[];
  connections: Partial<Record<ConnectorId, ConnectionState>>;
  /** Unsaved Studio edits per brochure. */
  drafts: Record<string, BrochureDraft>;
  /** Versions saved during the demo (v3, v4…), per brochure. Seed v1/v2 are not here. */
  userVersions: Record<string, BrochureVersion[]>;
  /** Publish settings per brochure (initialised from seed). */
  publish: Record<string, PublishSettings>;
  /** Reader questions captured live (from /b/northwind) during the demo. */
  liveQuestions: ReaderQuestion[];
  /** Feedback overrides for any question (seed or live), by question id. */
  feedbackOverrides: Record<string, { feedback: ReaderFeedback; unresolved: boolean }>;
  rewriteStatus: Record<string, RewriteStatus>;
  findingStatus: Record<string, FindingStatus>;
  tour: TourState;
  zenohosp: ZenoHospState;
  /** SRM Hospitals "Create new version" update (ZenoHosp keeps its own in `zenohosp.update`). */
  nwUpdate?: FolderUpdateState;
  /** Every publish during the demo, newest last (for "Published 2 min ago"). */
  publishLog: PublishEvent[];
}

export interface SimActions {
  // documents & connectors
  addUpload(meta: { filename: string; mimeType: string; sizeBytes: number; title?: string; origin?: DocumentOrigin }): UploadedDocumentMeta;
  setUploadStatus(id: string, status: DocumentStatus): void;
  removeUpload(id: string): void;
  connect(id: ConnectorId): void;
  disconnect(id: ConnectorId): void;
  // studio
  /** Start (or return) a draft from the latest version. */
  ensureDraft(brochureId: string): BrochureDraft;
  updateDraftPage(brochureId: string, page: Page, summary: string, via?: BrochureDraft["edits"][number]["via"]): void;
  setDraftPages(brochureId: string, pages: Page[], summary: string): void;
  discardDraft(brochureId: string): void;
  /** Save the draft as a new version (status "draft" until published). Returns the version number. */
  saveVersion(brochureId: string, label?: string): number | null;
  publishVersion(brochureId: string, version: number): void;
  updatePublishSettings(brochureId: string, patch: Partial<PublishSettings>): void;
  // reader
  recordQuestion(q: Omit<ReaderQuestion, "origin" | "id" | "askedAt"> & { id?: string; askedAt?: string }): ReaderQuestion;
  setQuestionFeedback(questionId: string, feedback: ReaderFeedback): void;
  // furrow & rewrites
  setRewriteStatus(id: string, status: RewriteStatus): void;
  /** Apply a rewrite proposal's `after` block into the brochure draft and mark it applied. */
  applyRewrite(id: string): void;
  setFindingStatus(id: string, status: FindingStatus): void;
  // tour
  startTour(step?: number): void;
  stopTour(): void;
  setTourStep(step: number): void;
  setTourCardOpen(open: boolean): void;
  // zenohosp flow
  zhMarkUploaded(): void;
  zhMarkAnalysed(): void;
  /** Record the Generate choices; the selected roles' brochures appear in the ZenoHosp folder. */
  zhGenerate(input: { roles: ZhRoleId[]; keywords: string[]; update?: boolean; client?: string }): void;
  /** Fetch the product update; the document overview then marks new sections. */
  zhFetchUpdates(): void;
  /** SRM Hospitals: fetch the product update; the overview then marks new sections. */
  nwFetchUpdates(): void;
  /** SRM Hospitals: write the next version (latest pages + "What's new") as a draft. Returns its number. */
  nwApplyUpdate(): number | null;
  // reset
  resetDemo(): void;
}

export type SimState = SimData & SimActions & { _hydrated: boolean };

export function initialSimData(): SimData {
  return {
    uploads: [],
    connections: {},
    drafts: {},
    userVersions: {},
    publish: { [BROCHURE_ID]: structuredClone(PUBLISH_SETTINGS) },
    liveQuestions: [],
    feedbackOverrides: {},
    rewriteStatus: {},
    findingStatus: {},
    tour: { active: false, step: 0, cardOpen: true },
    zenohosp: {},
    publishLog: [],
  };
}

const now = () => new Date().toISOString();
const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** All versions (seed + user) for a brochure, sorted ascending. Pure. */
export function allVersions(s: Pick<SimData, "userVersions" | "publish">, brochureId: string): BrochureVersion[] {
  const seed = seedVersionsFor(brochureId);
  const live = s.publish[brochureId]?.liveVersion ?? defaultPublishSettings(brochureId).liveVersion;
  return [...seed, ...(s.userVersions[brochureId] ?? [])]
    .map((v) => ({
      ...v,
      status: (v.version === live ? "published" : v.status === "draft" ? "draft" : v.publishedAt ? "superseded" : "draft") as BrochureVersion["status"],
    }))
    .sort((a, b) => a.version - b.version);
}

export const useSimStore = create<SimState>()(
  persist(
    (set, get) => ({
      ...initialSimData(),
      _hydrated: false,

      addUpload({ filename, mimeType, sizeBytes, title, origin = "upload" }) {
        const meta: UploadedDocumentMeta = {
          id: uid("doc"),
          title: title ?? filename.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "),
          filename,
          mimeType,
          sizeBytes,
          origin,
          status: "processing",
          uploadedAt: now(),
        };
        set((s) => ({ uploads: [meta, ...s.uploads] }));
        return meta;
      },
      setUploadStatus(id, status) {
        set((s) => ({ uploads: s.uploads.map((u) => (u.id === id ? { ...u, status } : u)) }));
      },
      removeUpload(id) {
        set((s) => ({ uploads: s.uploads.filter((u) => u.id !== id) }));
      },
      connect(id) {
        set((s) => ({ connections: { ...s.connections, [id]: { status: "connected", connectedAt: now(), simulated: true } } }));
      },
      disconnect(id) {
        set((s) => ({ connections: { ...s.connections, [id]: { status: "disconnected", simulated: true } } }));
      },

      ensureDraft(brochureId) {
        const existing = get().drafts[brochureId];
        if (existing) return existing;
        const versions = allVersions(get(), brochureId);
        const latest = versions[versions.length - 1];
        const draft: BrochureDraft = {
          brochureId,
          basedOnVersion: latest?.version ?? 0,
          pages: structuredClone(latest?.pages ?? []),
          updatedAt: now(),
          edits: [],
        };
        set((s) => ({ drafts: { ...s.drafts, [brochureId]: draft } }));
        return draft;
      },
      updateDraftPage(brochureId, page, summary, via = "manual") {
        const d = get().ensureDraft(brochureId);
        const pages = d.pages.some((p) => p.id === page.id) ? d.pages.map((p) => (p.id === page.id ? page : p)) : [...d.pages, page];
        set((s) => ({
          drafts: { ...s.drafts, [brochureId]: { ...d, pages, updatedAt: now(), edits: [...d.edits, { at: now(), pageId: page.id, summary, via }] } },
        }));
      },
      setDraftPages(brochureId, pages, summary) {
        const d = get().ensureDraft(brochureId);
        set((s) => ({
          drafts: { ...s.drafts, [brochureId]: { ...d, pages, updatedAt: now(), edits: [...d.edits, { at: now(), pageId: "*", summary, via: "manual" }] } },
        }));
      },
      discardDraft(brochureId) {
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[brochureId];
          return { drafts };
        });
      },
      saveVersion(brochureId, label) {
        const d = get().drafts[brochureId];
        if (!d) return null;
        const versions = allVersions(get(), brochureId);
        const next = (versions[versions.length - 1]?.version ?? 0) + 1;
        const base = versions.find((v) => v.version === d.basedOnVersion) ?? versions[versions.length - 1];
        const v: BrochureVersion = {
          brochureId,
          version: next,
          label: label ?? `v${next} — Edited in Studio`,
          status: "draft",
          createdAt: now(),
          author: "You",
          documentId: base?.documentId ?? simBrochureFor(brochureId)?.documentId ?? SOURCE_DOCUMENT.id,
          changeSummary: d.edits.length ? d.edits.map((e) => e.summary) : ["No changes recorded"],
          pages: structuredClone(d.pages),
        };
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[brochureId];
          return { drafts, userVersions: { ...s.userVersions, [brochureId]: [...(s.userVersions[brochureId] ?? []), v] } };
        });
        return next;
      },
      publishVersion(brochureId, version) {
        set((s) => {
          const list = (s.userVersions[brochureId] ?? []).map((v) => (v.version === version ? { ...v, status: "published" as const, publishedAt: v.publishedAt ?? now() } : v));
          const current = s.publish[brochureId] ?? structuredClone(defaultPublishSettings(brochureId));
          return {
            userVersions: { ...s.userVersions, [brochureId]: list },
            publish: { ...s.publish, [brochureId]: { ...current, liveVersion: version } },
            publishLog: [...s.publishLog, { brochureId, version, at: now() }],
          };
        });
      },
      updatePublishSettings(brochureId, patch) {
        set((s) => {
          const current = s.publish[brochureId] ?? structuredClone(defaultPublishSettings(brochureId));
          return { publish: { ...s.publish, [brochureId]: { ...current, ...patch } } };
        });
      },

      recordQuestion(q) {
        const full: ReaderQuestion = { ...q, id: q.id ?? uid("q_live"), askedAt: q.askedAt ?? now(), origin: "live" };
        set((s) => ({ liveQuestions: [...s.liveQuestions.filter((x) => x.id !== full.id), full] }));
        return full;
      },
      setQuestionFeedback(questionId, feedback) {
        const unresolved = feedback === "not_helpful" || feedback === "unclear";
        set((s) => {
          const isLive = s.liveQuestions.some((q) => q.id === questionId);
          if (isLive) {
            return {
              liveQuestions: s.liveQuestions.map((q) => (q.id === questionId ? { ...q, feedback, unresolved: q.unresolved || unresolved } : q)),
            };
          }
          const seed = QUESTIONS.find((q) => q.id === questionId);
          return { feedbackOverrides: { ...s.feedbackOverrides, [questionId]: { feedback, unresolved: (seed?.unresolved ?? false) || unresolved } } };
        });
      },

      setRewriteStatus(id, status) {
        set((s) => ({ rewriteStatus: { ...s.rewriteStatus, [id]: status } }));
      },
      applyRewrite(id) {
        const p = REWRITE_PROPOSALS.find((r) => r.id === id);
        if (!p) return;
        const d = get().ensureDraft(p.brochureId);
        const page = d.pages.find((pg) => pg.id === p.pageId);
        if (page) {
          const has = page.blocks.some((b) => b.id === p.blockId);
          const blocks = has ? page.blocks.map((b) => (b.id === p.blockId ? structuredClone(p.after) : b)) : [...page.blocks, structuredClone(p.after)];
          get().updateDraftPage(p.brochureId, { ...page, blocks }, `Applied rewrite: ${p.instruction}`, "rewrite");
        }
        set((s) => ({
          rewriteStatus: { ...s.rewriteStatus, [id]: "applied" },
          findingStatus: p.findingId ? { ...s.findingStatus, [p.findingId]: "resolved" } : s.findingStatus,
        }));
      },
      setFindingStatus(id, status) {
        set((s) => ({ findingStatus: { ...s.findingStatus, [id]: status } }));
      },

      startTour(step = 0) {
        set({ tour: { active: true, step, cardOpen: true } });
      },
      stopTour() {
        set((s) => ({ tour: { ...s.tour, active: false } }));
      },
      setTourStep(step) {
        set((s) => ({ tour: { ...s.tour, step } }));
      },
      setTourCardOpen(open) {
        set((s) => ({ tour: { ...s.tour, cardOpen: open } }));
      },

      zhMarkUploaded() {
        set((s) => ({ zenohosp: { ...s.zenohosp, uploadedAt: s.zenohosp.uploadedAt ?? now() } }));
      },
      zhMarkAnalysed() {
        set((s) => ({ zenohosp: { ...s.zenohosp, uploadedAt: s.zenohosp.uploadedAt ?? now(), analysedAt: now() } }));
      },
      zhGenerate({ roles, keywords, update, client }) {
        set((s) => {
          const at = now();
          const prev = s.zenohosp.generation?.roles ?? [];
          // A new client replaces the stored one; a new version without a client keeps it.
          const forClient = cleanClient(client ?? "") || s.zenohosp.generation?.client || BUYER;
          if (!update || !s.zenohosp.update) {
            return { zenohosp: { ...s.zenohosp, generation: { roles: [...new Set(roles)], keywords, at, client: forClient } } };
          }
          // New version: each picked brochure gets v1 + a "What's new" page, saved as the next version (v2).
          const userVersions = { ...s.userVersions };
          for (const role of new Set(roles)) {
            const id = ZH_ROLES.find((r) => r.id === role)!.brochureId;
            const versions = allVersions(s, id);
            const base = versions[0]?.pages ?? [];
            if (versions.some((v) => v.label.includes(ZH_UPDATE.label))) continue;
            const version = (versions.at(-1)?.version ?? 0) + 1;
            userVersions[id] = [
              ...(userVersions[id] ?? []),
              {
                brochureId: id,
                version,
                label: `v${version} — ${ZH_UPDATE.label}`,
                status: "draft",
                createdAt: at,
                author: ZH_AUTHOR.name,
                documentId: ZH_DOC_ID,
                changeSummary: [`Added “What’s new” from the ${ZH_UPDATE.label}`, ...(keywords.length ? [`Keywords: ${keywords.join(", ")}`] : [])],
                pages: [...base, whatsNewPage(role, base.length + 1)],
              },
            ];
          }
          return {
            userVersions,
            zenohosp: {
              ...s.zenohosp,
              generation: { roles: [...new Set([...prev, ...roles])], keywords, at, client: forClient },
              update: { ...s.zenohosp.update, appliedAt: at },
            },
          };
        });
      },
      zhFetchUpdates() {
        set((s) => ({ zenohosp: { ...s.zenohosp, update: { fetchedAt: now() } } }));
      },

      nwFetchUpdates() {
        set({ nwUpdate: { fetchedAt: now() } });
      },
      nwApplyUpdate() {
        const s = get();
        if (!s.nwUpdate || s.nwUpdate.appliedAt) return null;
        const versions = allVersions(s, BROCHURE_ID);
        const latest = versions.at(-1);
        const base = latest?.pages ?? [];
        const version = (latest?.version ?? 0) + 1;
        const at = now();
        set({
          userVersions: {
            ...s.userVersions,
            [BROCHURE_ID]: [
              ...(s.userVersions[BROCHURE_ID] ?? []),
              {
                brochureId: BROCHURE_ID,
                version,
                label: `v${version} — ${NW_UPDATE.label}`,
                status: "draft",
                createdAt: at,
                author: AUTHOR.name,
                documentId: DOC_ID,
                changeSummary: [`Added “What’s new” from the ${NW_UPDATE.label}`, "Pricing and terms blocks unchanged"],
                pages: [...base, nwWhatsNewPage(base.length + 1)],
              },
            ],
          },
          nwUpdate: { ...s.nwUpdate, appliedAt: at },
        });
        return version;
      },

      resetDemo() {
        set((s) => ({ ...initialSimData(), tour: s.tour }));
      },
    }),
    {
      name: SIM_STORAGE_KEY,
      version: SIM_STORE_VERSION,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s): SimData => ({
        uploads: s.uploads,
        connections: s.connections,
        drafts: s.drafts,
        userVersions: s.userVersions,
        publish: s.publish,
        liveQuestions: s.liveQuestions,
        feedbackOverrides: s.feedbackOverrides,
        rewriteStatus: s.rewriteStatus,
        findingStatus: s.findingStatus,
        tour: s.tour,
        zenohosp: s.zenohosp,
        nwUpdate: s.nwUpdate,
        publishLog: s.publishLog,
      }),
      // Different version → start fresh from the seed.
      migrate: () => initialSimData() as unknown as SimState,
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<SimData>) }),
      onRehydrateStorage: () => () => {
        useSimStore.setState({ _hydrated: true });
      },
    },
  ),
);

// ------------------------------------------------------------------ hydration

let storageListener = false;

/** Await before mutating the store outside React (e.g. in a ReaderBackend) so seeds are not clobbered. */
export async function ensureSimHydrated(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!useSimStore.persist.hasHydrated()) await useSimStore.persist.rehydrate();
}

/** Rehydrates from localStorage once on the client; true when persisted state is loaded. */
export function useSimHydrated(): boolean {
  const hydrated = useSimStore((s) => s._hydrated);
  React.useEffect(() => {
    if (!useSimStore.persist.hasHydrated()) void useSimStore.persist.rehydrate();
    if (!storageListener && typeof window !== "undefined") {
      storageListener = true;
      window.addEventListener("storage", (e) => {
        if (e.key === SIM_STORAGE_KEY) void useSimStore.persist.rehydrate();
      });
    }
  }, []);
  return hydrated;
}

// ------------------------------------------------------------------ merged selectors (hooks)

export interface DocumentListItem {
  id: string;
  title: string;
  filename: string;
  origin: DocumentOrigin;
  status: DocumentStatus;
  uploadedAt: string;
  pageCount: number | null;
  sizeBytes: number;
  isSeed: boolean;
}

/** Seed document + demo uploads, newest first. */
export function useDocuments(): DocumentListItem[] {
  const uploads = useSimStore((s) => s.uploads);
  const zhUploadedAt = useSimStore((s) => s.zenohosp.uploadedAt);
  const zhAnalysedAt = useSimStore((s) => s.zenohosp.analysedAt);
  return React.useMemo(
    () => [
      ...(zhUploadedAt
        ? [
            {
              id: ZH_SOURCE_DOCUMENT.id,
              title: ZH_SOURCE_DOCUMENT.title,
              filename: ZH_SOURCE_DOCUMENT.filename,
              origin: ZH_SOURCE_DOCUMENT.origin,
              status: (zhAnalysedAt ? "analysed" : "processing") as DocumentStatus,
              uploadedAt: zhUploadedAt,
              pageCount: ZH_SOURCE_DOCUMENT.pageCount,
              sizeBytes: ZH_SOURCE_DOCUMENT.sizeBytes,
              isSeed: true,
            },
          ]
        : []),
      ...uploads.map((u) => ({ ...u, pageCount: null, isSeed: false })),
      {
        id: SOURCE_DOCUMENT.id,
        title: SOURCE_DOCUMENT.title,
        filename: SOURCE_DOCUMENT.filename,
        origin: SOURCE_DOCUMENT.origin,
        status: SOURCE_DOCUMENT.status,
        uploadedAt: SOURCE_DOCUMENT.uploadedAt,
        pageCount: SOURCE_DOCUMENT.pageCount,
        sizeBytes: SOURCE_DOCUMENT.sizeBytes,
        isSeed: true,
      },
    ],
    [uploads, zhUploadedAt, zhAnalysedAt],
  );
}

/** Seed + user versions for a brochure (ascending), with `status` reflecting the live version. */
export function useBrochureVersions(brochureId: string = BROCHURE_ID): BrochureVersion[] {
  const { userVersions, publish } = useSimStore(useShallow((s) => ({ userVersions: s.userVersions, publish: s.publish })));
  return React.useMemo(() => allVersions({ userVersions, publish }, brochureId), [userVersions, publish, brochureId]);
}

/** The version currently served at the share link. */
export function useLiveVersion(brochureId: string = BROCHURE_ID): BrochureVersion | undefined {
  const versions = useBrochureVersions(brochureId);
  const live = useSimStore((s) => s.publish[brochureId]?.liveVersion);
  return versions.find((v) => v.version === live) ?? versions[versions.length - 1];
}

/** Pages to show in Studio: the draft if one exists, else the latest version. Not a draft until `ensureDraft`. */
export function useStudioPages(brochureId: string = BROCHURE_ID): { pages: Page[]; isDraft: boolean; basedOnVersion: number } {
  const draft = useSimStore((s) => s.drafts[brochureId]);
  const versions = useBrochureVersions(brochureId);
  return React.useMemo(() => {
    if (draft) return { pages: draft.pages, isDraft: true, basedOnVersion: draft.basedOnVersion };
    const latest = versions[versions.length - 1];
    return { pages: latest?.pages ?? [], isDraft: false, basedOnVersion: latest?.version ?? 0 };
  }, [draft, versions]);
}

export function usePublishSettings(brochureId: string = BROCHURE_ID): PublishSettings {
  const p = useSimStore((s) => s.publish[brochureId]);
  return React.useMemo(() => p ?? defaultPublishSettings(brochureId), [p, brochureId]);
}

/** Seed questions (with feedback overrides) + live questions. Optionally filter by version. */
export function useReaderQuestions(brochureId: string = BROCHURE_ID, version?: number): ReaderQuestion[] {
  const { live, overrides } = useSimStore(useShallow((s) => ({ live: s.liveQuestions, overrides: s.feedbackOverrides })));
  return React.useMemo(() => {
    const seed = QUESTIONS.map((q) => (overrides[q.id] ? { ...q, ...overrides[q.id] } : q));
    return [...seed, ...live].filter((q) => q.brochureId === brochureId && (version === undefined || q.version === version));
  }, [live, overrides, brochureId, version]);
}

/** Rewrite proposals with their current status. */
export function useRewriteProposals(brochureId: string = BROCHURE_ID): RewriteProposal[] {
  const status = useSimStore((s) => s.rewriteStatus);
  return React.useMemo(
    () => REWRITE_PROPOSALS.filter((r) => r.brochureId === brochureId).map((r) => ({ ...r, status: status[r.id] ?? r.status })),
    [status, brochureId],
  );
}

/** Author decision for a Furrow AI finding ("open" unless set). `FrictionFinding.resolvedInVersion` says where the seed fixed it. */
export function useFindingStatus(): (findingId: string) => FindingStatus {
  const status = useSimStore((s) => s.findingStatus);
  return React.useCallback((id: string) => status[id] ?? "open", [status]);
}

// ------------------------------------------------------------------ folders & ZenoHosp

export function useZenoHosp(): ZenoHospState {
  return useSimStore((s) => s.zenohosp);
}

/** True between "Create new version" (update fetched) and generating v2. */
/** The "Create new version" update for a folder: fetched (New markers) and/or applied (next version written). */
export function useFolderUpdate(folderId: string): { fetched: boolean; applied: boolean } {
  return useSimStore(
    useShallow((s) => {
      const u = folderId === ZH_FOLDER_ID ? s.zenohosp.update : folderId === "northwind" ? s.nwUpdate : undefined;
      return { fetched: !!u, applied: !!u?.appliedAt };
    }),
  );
}

export function useZhPendingUpdate(): boolean {
  return useSimStore((s) => !!s.zenohosp.update && !s.zenohosp.update.appliedAt);
}

export interface FolderBrochure {
  brochure: SimBrochure;
  versions: BrochureVersion[];
  /** Latest version (draft or published). */
  latest: BrochureVersion | undefined;
  /** Version at the share link, 0 = not published yet. */
  liveVersion: number;
  hasDraft: boolean;
}

export interface FolderView extends BrochureFolder {
  brochures: FolderBrochure[];
  updatedAt: string | undefined;
}

/**
 * Brochure folders with the brochures currently visible in each. ZenoHosp brochures only appear
 * for the roles chosen in `zhGenerate`; an empty folder is omitted.
 */
export function useFolders(): FolderView[] {
  const { userVersions, publish, drafts, generation } = useSimStore(
    useShallow((s) => ({ userVersions: s.userVersions, publish: s.publish, drafts: s.drafts, generation: s.zenohosp.generation })),
  );
  return React.useMemo(() => {
    const visible = (id: string) => {
      const role = ZH_ROLES.find((r) => r.brochureId === id);
      return !role || !!generation?.roles.includes(role.id);
    };
    return FOLDERS.map((f) => {
      const brochures = f.brochureIds.filter(visible).map((id): FolderBrochure => {
        const versions = allVersions({ userVersions, publish }, id);
        return {
          brochure: simBrochureFor(id)!,
          versions,
          latest: versions[versions.length - 1],
          liveVersion: publish[id]?.liveVersion ?? defaultPublishSettings(id).liveVersion,
          hasDraft: !!drafts[id],
        };
      });
      const dates = brochures.flatMap((b) => b.versions.map((v) => v.publishedAt ?? v.createdAt));
      if (f.id === ZH_FOLDER_ID && generation) dates.push(generation.at);
      // Stored as <product>_<client>, e.g. "ZenoHosp_SRM Hospitals".
      const name = f.id === ZH_FOLDER_ID ? zhBrochureName(generation?.client || BUYER) : f.name;
      return { ...f, name, brochures, updatedAt: dates.sort().at(-1) };
    }).filter((f) => f.brochures.length > 0);
  }, [userVersions, publish, drafts, generation]);
}


// Dev-only handle for screenshot/e2e scripts: window.__lessSim.getState().zhGenerate({...}).
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __lessSim?: typeof useSimStore }).__lessSim = useSimStore;
}

/**
 * Where "Open live reader" goes: the brochures generated most recently (opened as a preview, so
 * they show before they are published), otherwise the sample proposal.
 */
export function useLiveReaderHref(): string {
  const hydrated = useSimHydrated();
  const roles = useSimStore((s) => s.zenohosp.generation?.roles);
  const first = hydrated && roles?.length ? ZH_ROLES.find((r) => roles.includes(r.id)) : undefined;
  return first ? `/b/${first.shareToken}?preview=1` : SHARE_PATH;
}
