import type { ChatStreamEvent } from "./types";

const KNOWN_EVENTS = new Set(["meta", "token", "citations", "done", "error"]);

export interface RawSSEMessage {
  event: string;
  data: string;
}

/**
 * Incremental parser for `text/event-stream` bodies.
 * Feed it arbitrary chunks (they may split lines or messages anywhere);
 * it returns each complete message once its terminating blank line arrives.
 */
export class SSEParser {
  private buffer = "";
  private event = "";
  private dataLines: string[] = [];

  push(chunk: string): RawSSEMessage[] {
    this.buffer += chunk;
    const out: RawSSEMessage[] = [];
    let idx: number;
    while ((idx = this.findLineEnd()) !== -1) {
      const line = this.buffer.slice(0, idx);
      const skip = this.buffer[idx] === "\r" && this.buffer[idx + 1] === "\n" ? 2 : 1;
      this.buffer = this.buffer.slice(idx + skip);
      const msg = this.processLine(line);
      if (msg) out.push(msg);
    }
    return out;
  }

  /** Flush a trailing message that wasn't followed by a blank line. */
  flush(): RawSSEMessage[] {
    const out: RawSSEMessage[] = [];
    if (this.buffer.length > 0) {
      const msg = this.processLine(this.buffer);
      this.buffer = "";
      if (msg) out.push(msg);
    }
    const last = this.dispatch();
    if (last) out.push(last);
    return out;
  }

  private findLineEnd(): number {
    const n = this.buffer.indexOf("\n");
    const r = this.buffer.indexOf("\r");
    if (r === -1) return n;
    if (n === -1) {
      // A lone trailing \r may be the first half of \r\n; wait for more input.
      return r === this.buffer.length - 1 ? -1 : r;
    }
    return Math.min(n, r);
  }

  private processLine(line: string): RawSSEMessage | null {
    if (line === "") return this.dispatch();
    if (line.startsWith(":")) return null; // comment / keep-alive
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") this.event = value;
    else if (field === "data") this.dataLines.push(value);
    return null;
  }

  private dispatch(): RawSSEMessage | null {
    if (this.dataLines.length === 0 && this.event === "") return null;
    const msg = { event: this.event || "message", data: this.dataLines.join("\n") };
    this.event = "";
    this.dataLines = [];
    return msg;
  }
}

/** Convert a raw SSE message into a typed chat event; returns null for unknown/malformed messages. */
export function toChatEvent(msg: RawSSEMessage): ChatStreamEvent | null {
  if (!KNOWN_EVENTS.has(msg.event)) return null;
  try {
    const data: unknown = msg.data ? JSON.parse(msg.data) : {};
    if (typeof data !== "object" || data === null) return null;
    return { event: msg.event, data } as ChatStreamEvent;
  } catch {
    return null;
  }
}

/** Read a streaming body and yield typed chat events. */
export async function* readChatStream(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = new SSEParser();
  try {
    while (true) {
      if (signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      for (const msg of parser.push(decoder.decode(value, { stream: true }))) {
        const ev = toChatEvent(msg);
        if (ev) yield ev;
      }
    }
    for (const msg of parser.push(decoder.decode())) {
      const ev = toChatEvent(msg);
      if (ev) yield ev;
    }
    for (const msg of parser.flush()) {
      const ev = toChatEvent(msg);
      if (ev) yield ev;
    }
  } finally {
    reader.releaseLock();
  }
}
