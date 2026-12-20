import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Page } from "@/lib/types";
import { __resetTranslationCache, collectSegments, translatePages, translateSegments } from "./translate";

/** Fake endpoint: "<lang>:" + text, line by line, in Google's response shape. */
function fakeGoogle() {
  const queries: string[] = [];
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const q = new URLSearchParams(String(init?.body)).get("q")!;
    const tl = new URL(url).searchParams.get("tl")!;
    queries.push(q);
    const out = q
      .split("\n")
      .map((l) => `${tl}:${l}`)
      .join("\n");
    return new Response(JSON.stringify([[[out, q]]]), { status: 200 });
  });
  return { fn, queries };
}

const page = (over: Partial<Page> = {}): Page => ({
  id: "pg_1",
  title: "Pricing",
  order: 1,
  role_tags: [],
  blocks: [
    { id: "b1", type: "heading", content: { text: "Plans", level: 2 }, source_chunk_ids: [], locked: false },
    { id: "b2", type: "text", content: { html: "<p>We cut <strong>tickets</strong> fast.</p>" }, source_chunk_ids: [], locked: false },
    { id: "b3", type: "metric", content: { label: "Deflection", value: "35%", unit: "weeks" }, source_chunk_ids: [], locked: true },
    { id: "b4", type: "chart", content: { kind: "bar", title: "Volume", data: [{ label: "Email", value: 3 }] }, source_chunk_ids: [], locked: false },
  ],
  ...over,
});

describe("brochure translation", () => {
  let google: ReturnType<typeof fakeGoogle>;
  beforeEach(() => {
    __resetTranslationCache();
    google = fakeGoogle();
    vi.stubGlobal("fetch", google.fn);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("collects text segments, splitting HTML into text nodes and skipping numbers", () => {
    const segs = collectSegments([page()]);
    expect(segs).toEqual(expect.arrayContaining(["Pricing", "Plans", "We cut", "tickets", "fast.", "Deflection", "weeks", "Volume", "Email"]));
    expect(segs).not.toContain("35%");
  });

  it("translates every field, keeps ids, tags and numbers", async () => {
    const pages = [page()];
    await translateSegments(collectSegments(pages), "ml");
    const [t] = translatePages(pages, "ml");
    expect(t!.id).toBe("pg_1");
    expect(t!.title).toBe("ml:Pricing");
    const [h, x, m, c] = t!.blocks;
    expect(h!.type === "heading" && h!.content.text).toBe("ml:Plans");
    expect(x!.type === "text" && x!.content.html).toBe("<p>ml:We cut <strong>ml:tickets</strong> ml:fast.</p>");
    expect(m!.type === "metric" && [m!.content.label, m!.content.value, m!.content.unit]).toEqual(["ml:Deflection", "35%", "ml:weeks"]);
    expect(c!.type === "chart" && c!.content.data[0]).toEqual({ label: "ml:Email", value: 3 });
    expect(google.fn).toHaveBeenCalledTimes(1); // one batched request
  });

  it("only re-translates text that was edited", async () => {
    await translateSegments(collectSegments([page()]), "hi");
    google.queries.length = 0;
    const edited = page({ title: "Pricing & plans" });
    await translateSegments(collectSegments([edited]), "hi");
    expect(google.queries).toEqual(["Pricing & plans"]);
    expect(translatePages([edited], "hi")[0]!.title).toBe("hi:Pricing & plans");
  });

  it("English is returned untouched without any request", async () => {
    const pages = [page()];
    await translateSegments(collectSegments(pages), "en");
    expect(translatePages(pages, "en")).toBe(pages);
    expect(google.fn).not.toHaveBeenCalled();
  });

  it("retries a throttled request, then reports a readable error", async () => {
    const failing = vi.fn(async () => new Response("", { status: 429 }));
    vi.stubGlobal("fetch", failing);
    await expect(translateSegments(["Hello"], "ta")).rejects.toThrow(/temporarily blocking/);
    expect(failing).toHaveBeenCalledTimes(3); // first try + 2 retries
  });

  it("recovers when a retry succeeds (throttled reply looks like a network error)", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (++calls === 1) throw new TypeError("Failed to fetch");
      return google.fn(url, init);
    }));
    await translateSegments(["Hello", "World"], "ta");
    expect(translatePages([page({ title: "Hello" })], "ta")[0]!.title).toBe("ta:Hello");
  });

  it("keeps successful batches when another batch fails", async () => {
    const big = Array.from({ length: 200 }, (_, i) => `Sentence number ${i} about the rollout plan`);
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (++calls > 1) return new Response("", { status: 500 });
      return google.fn(url, init);
    }));
    await expect(translateSegments(big, "hi")).rejects.toThrow();
    expect(translatePages([page({ title: big[0]! })], "hi")[0]!.title).toBe(`hi:${big[0]}`);
  });
});
