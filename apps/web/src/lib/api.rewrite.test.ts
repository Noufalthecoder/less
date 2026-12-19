import { afterEach, describe, expect, it, vi } from "vitest";
import { readRewriteStream, type RewriteStreamEvent, streamRewrite, toRewriteEvent } from "./api";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
}

async function collect(chunks: string[]): Promise<RewriteStreamEvent[]> {
  const out: RewriteStreamEvent[] = [];
  for await (const ev of readRewriteStream(streamOf(chunks))) out.push(ev);
  return out;
}

const DONE = {
  text: "Implementation costs INR 1,20,000 one-time.",
  checks: { numbers_preserved: true, dates_preserved: true, currency_preserved: true, commitments_preserved: true, missing: [], added: [] },
};
const BODY = [
  'event: token\ndata: {"text":"Implementation"}\n\n',
  'event: token\ndata: {"text":" costs INR 1,20,000"}\n\n',
  `event: done\ndata: ${JSON.stringify(DONE)}\n\n`,
].join("");

afterEach(() => vi.unstubAllGlobals());

describe("rewrite SSE client", () => {
  it("parses tokens then done with checks", async () => {
    const evs = await collect([BODY]);
    expect(evs.map((e) => e.event)).toEqual(["token", "token", "done"]);
    const done = evs[2]!;
    expect(done.event === "done" && done.data.checks.numbers_preserved).toBe(true);
  });

  it("handles messages split across arbitrary chunk boundaries (incl. multi-byte ₹)", async () => {
    const withRupee = BODY.replace("INR 1,20,000", "₹1,20,000");
    const bytes = new TextEncoder().encode(withRupee);
    const enc: ReadableStream<Uint8Array> = new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
        c.close();
      },
    });
    const out: RewriteStreamEvent[] = [];
    for await (const ev of readRewriteStream(enc)) out.push(ev);
    const text = out.filter((e) => e.event === "token").map((e) => (e.event === "token" ? e.data.text : "")).join("");
    expect(text).toBe("Implementation costs ₹1,20,000");
  });

  it("surfaces errors and drops malformed/unknown events", () => {
    expect(toRewriteEvent({ event: "error", data: '{"message":"Model unavailable"}' })).toEqual({
      event: "error",
      data: { message: "Model unavailable" },
    });
    expect(toRewriteEvent({ event: "token", data: "not json" })).toBeNull();
    expect(toRewriteEvent({ event: "meta", data: "{}" })).toBeNull();
    expect(toRewriteEvent({ event: "done", data: '{"text":"x"}' })).toBeNull();
  });

  it("normalises partial checks from the server", () => {
    const ev = toRewriteEvent({ event: "done", data: '{"text":"x","checks":{"numbers_preserved":false,"missing":["₹1,20,000"]}}' });
    expect(ev).toEqual({
      event: "done",
      data: {
        text: "x",
        checks: {
          numbers_preserved: false,
          dates_preserved: false,
          currency_preserved: false,
          commitments_preserved: undefined,
          missing: ["₹1,20,000"],
          added: [],
        },
      },
    });
  });

  it("posts to /rewrite with default preserve list", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(streamOf([BODY]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const out: RewriteStreamEvent[] = [];
    for await (const ev of streamRewrite({ text: "a", instruction: "Simplify" })) out.push(ev);
    expect(out).toHaveLength(3);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/rewrite$/);
    expect(JSON.parse(String(init.body))).toEqual({ preserve: ["numbers", "dates", "commitments"], text: "a", instruction: "Simplify" });
  });
});
