import { act, renderHook } from "@testing-library/react";
import { allVersions, useFolders, useSimStore } from "../store";
import { ZH_ROLES, isZenoHospFile } from "./constants";
import { ZH_PAGES, ZH_SEED_VERSIONS } from "./brochures";
import { ZH_CHUNKS_BY_ID } from "./source";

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
});
