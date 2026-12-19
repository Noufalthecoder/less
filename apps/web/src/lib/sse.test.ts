import { describe, expect, it } from "vitest";
import { readChatStream, SSEParser, toChatEvent } from "./sse";
import type { ChatStreamEvent } from "./types";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
}

async function collect(chunks: string[]): Promise<ChatStreamEvent[]> {
  const out: ChatStreamEvent[] = [];
  for await (const ev of readChatStream(streamOf(chunks))) out.push(ev);
  return out;
}

const FULL = [
  'event: meta\ndata: {"conversation_id":"c1","message_id":"m1"}\n\n',
  'event: token\ndata: {"text":"Hello"}\n\n',
  'event: token\ndata: {"text":" world"}\n\n',
  'event: citations\ndata: {"items":[{"chunk_id":"k1","document_id":"d1","page_number":3,"section":"Fees","quote":"₹4,50,000"}]}\n\n',
  'event: done\ndata: {"grounded":true,"unsupported":false}\n\n',
].join("");

describe("SSEParser", () => {
  it("parses complete messages", () => {
    const p = new SSEParser();
    const msgs = p.push('event: token\ndata: {"text":"a"}\n\n');
    expect(msgs).toEqual([{ event: "token", data: '{"text":"a"}' }]);
  });

  it("handles messages split across arbitrary chunk boundaries", () => {
    const p = new SSEParser();
    const out = [];
    for (const ch of FULL) out.push(...p.push(ch)); // one character at a time
    expect(out.map((m) => m.event)).toEqual(["meta", "token", "token", "citations", "done"]);
  });

  it("supports CRLF line endings, comments and multi-line data", () => {
    const p = new SSEParser();
    const msgs = p.push(": keep-alive\r\nevent: token\r\ndata: line1\r\ndata: line2\r\n\r\n");
    expect(msgs).toEqual([{ event: "token", data: "line1\nline2" }]);
  });

  it("handles a CRLF split between chunks", () => {
    const p = new SSEParser();
    const a = p.push('event: token\r\ndata: {"text":"x"}\r');
    const b = p.push("\n\r\n");
    expect([...a, ...b]).toEqual([{ event: "token", data: '{"text":"x"}' }]);
  });

  it("defaults the event name to 'message' and flushes a trailing message", () => {
    const p = new SSEParser();
    expect(p.push("data: hi")).toEqual([]);
    expect(p.flush()).toEqual([{ event: "message", data: "hi" }]);
  });

  it("strips exactly one leading space from field values", () => {
    const p = new SSEParser();
    expect(p.push("data:  two\n\n")).toEqual([{ event: "message", data: " two" }]);
  });
});

describe("toChatEvent", () => {
  it("ignores unknown events and malformed JSON", () => {
    expect(toChatEvent({ event: "ping", data: "{}" })).toBeNull();
    expect(toChatEvent({ event: "token", data: "{not json" })).toBeNull();
  });

  it("returns typed events", () => {
    expect(toChatEvent({ event: "error", data: '{"message":"boom"}' })).toEqual({
      event: "error",
      data: { message: "boom" },
    });
  });
});

describe("readChatStream", () => {
  it("yields typed events from a byte stream", async () => {
    const events = await collect([FULL.slice(0, 37), FULL.slice(37, 120), FULL.slice(120)]);
    expect(events).toHaveLength(5);
    const text = events.flatMap((e) => (e.event === "token" ? [e.data.text] : [])).join("");
    expect(text).toBe("Hello world");
    const cit = events.find((e) => e.event === "citations");
    expect(cit?.event === "citations" && cit.data.items[0]?.quote).toBe("₹4,50,000");
    expect(events.at(-1)).toEqual({ event: "done", data: { grounded: true, unsupported: false } });
  });

  it("decodes multi-byte UTF-8 characters split across chunks", async () => {
    const bytes = new TextEncoder().encode('event: token\ndata: {"text":"₹"}\n\n');
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        // Split inside the 3-byte rupee sign.
        const cut = bytes.indexOf(0xe2) + 1;
        c.enqueue(bytes.slice(0, cut));
        c.enqueue(bytes.slice(cut));
        c.close();
      },
    });
    const out: ChatStreamEvent[] = [];
    for await (const e of readChatStream(stream)) out.push(e);
    expect(out).toEqual([{ event: "token", data: { text: "₹" } }]);
  });

  it("emits a final event that lacks a trailing blank line", async () => {
    const events = await collect(['event: done\ndata: {"grounded":false,"unsupported":true}']);
    expect(events).toEqual([{ event: "done", data: { grounded: false, unsupported: true } }]);
  });
});
