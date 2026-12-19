import { act, renderHook } from "@testing-library/react";
import { allVersions, useFolders, useSimStore } from "../store";
import { ZH_ROLES, isZenoHospFile } from "./constants";
import { ZH_PAGES, ZH_SEED_VERSIONS } from "./brochures";
import { ZH_CHUNKS, ZH_CHUNKS_BY_ID, ZH_SOURCE_DOCUMENT } from "./source";
import { ZH_UPDATE_CHUNKS, ZH_UPDATE_SECTIONS, whatsNewPage, withUpdate } from "./updates";

const s = () => useSimStore.getState();

describe("ZenoHosp use case", () => {
  beforeEach(() => act(() => s().resetDemo()));

  it("recognises the sample file, including OS-renamed copies", () => {
    expect(isZenoHospFile("zenohosp-brochure.pdf")).toBe(true);
    expect(isZenoHospFile("zenohosp-brochure (1).pdf")).toBe(true);
    expect(isZenoHospFile("ZenoHosp — Brochure.pdf")).toBe(true);
    expect(isZenoHospFile("zenohosp-brochure.docx")).toBe(false);
    expect(isZenoHospFile("northwind.pdf")).toBe(false);
  });

  it("every brochure block cites an existing ZenoHosp source chunk", () => {
    for (const role of ZH_ROLES) {
      for (const page of ZH_PAGES[role.id]) {
        for (const b of page.blocks) {
          for (const id of b.source_chunk_ids) expect(ZH_CHUNKS_BY_ID[id], `${role.id}/${page.id}/${b.id} → ${id}`).toBeDefined();
        }
      }
    }
  });

  it("brochures start unpublished and only show in the folder once generated", () => {
    const { result } = renderHook(() => useFolders());
    expect(result.current.find((f) => f.id === "zenohosp")).toBeUndefined();
    act(() => s().zhGenerate({ roles: ["ceo", "dev"], keywords: ["One OS"] }));
    const folder = result.current.find((f) => f.id === "zenohosp")!;
    expect(folder.brochures.map((b) => b.brochure.id)).toEqual(["zenohosp-ceo", "zenohosp-dev"]);
    expect(folder.brochures.every((b) => b.liveVersion === 0 && b.latest?.status === "draft")).toBe(true);
  });

  it("release publishes v1 and records it", () => {
    act(() => s().publishVersion("zenohosp-pm", 1));
    expect(allVersions(s(), "zenohosp-pm").map((v) => [v.version, v.status])).toEqual([[1, "published"]]);
    expect(s().publish["zenohosp-pm"]?.sharePath).toBe("/b/zenohosp-pm");
    expect(s().publishLog.at(-1)).toMatchObject({ brochureId: "zenohosp-pm", version: 1 });
    expect(ZH_SEED_VERSIONS["zenohosp-pm"]).toHaveLength(1);
  });

  it("create new version: fetch updates, then generating writes v2 once and keeps v1", () => {
    act(() => s().zhGenerate({ roles: ["ceo", "pm"], keywords: [] }));
    act(() => s().zhFetchUpdates());
    // Plain generation (no update flag) never writes a version.
    expect(allVersions(s(), "zenohosp-ceo").map((v) => v.version)).toEqual([1]);
    act(() => s().zhGenerate({ roles: ["ceo", "dev"], keywords: ["One OS"], update: true }));
    const ceo = allVersions(s(), "zenohosp-ceo");
    expect(ceo.map((v) => v.version)).toEqual([1, 2]);
    expect(ceo[1]!.status).toBe("draft");
    expect(ceo[1]!.pages.at(-1)!.title).toBe("What’s new");
    expect(ceo[1]!.pages.slice(0, -1)).toEqual(ceo[0]!.pages);
    expect(allVersions(s(), "zenohosp-pm").map((v) => v.version)).toEqual([1]);
    expect(s().zenohosp.generation!.roles.sort()).toEqual(["ceo", "dev", "pm"]);
    expect(s().zenohosp.update!.appliedAt).toBeDefined();
    // Running it again does not stack a v3.
    act(() => s().zhGenerate({ roles: ["ceo"], keywords: [], update: true }));
    expect(allVersions(s(), "zenohosp-ceo")).toHaveLength(2);
  });

  it("the update merges into the source and every v2 citation resolves", () => {
    const { doc, chunks } = withUpdate(ZH_SOURCE_DOCUMENT, ZH_CHUNKS);
    expect(chunks).toHaveLength(ZH_CHUNKS.length + ZH_UPDATE_CHUNKS.length);
    for (const id of Object.keys(ZH_UPDATE_SECTIONS)) expect(doc.sections.some((x) => x.id === id)).toBe(true);
    expect(doc.pages.map((p) => p.number)).toContain(18);
    for (const role of ZH_ROLES)
      for (const b of whatsNewPage(role.id, 9).blocks) for (const id of b.source_chunk_ids) expect(ZH_CHUNKS_BY_ID[id]).toBeDefined();
  });
});
