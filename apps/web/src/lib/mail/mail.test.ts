import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Page } from "@/lib/types";
import { getMailStatus, sendStakeholderEmails } from "./actions";
import { draftEmail, isEmail, keyFigures, nameFromEmail, pagesForRole, parseEmails, textToHtml } from "./suggest";

const pages: Page[] = [
  {
    id: "p1",
    title: "Overview",
    order: 1,
    role_tags: ["CEO"],
    blocks: [
      { id: "h", type: "heading", content: { text: "Resolve routine queries automatically", level: 1 }, source_chunk_ids: [], locked: false },
      { id: "m", type: "metric", content: { label: "Tickets per month", value: "38,000" }, source_chunk_ids: [], locked: false },
    ],
  },
  {
    id: "p2",
    title: "Pricing",
    order: 2,
    role_tags: ["CFO", "Procurement"],
    blocks: [
      { id: "t", type: "text", content: { html: "<p>Year-1 total is <strong>₹1.2 crore</strong>.</p>" }, source_chunk_ids: [], locked: true },
      { id: "m2", type: "metric", content: { label: "Year-1 total", value: "₹1.2", unit: "crore" }, source_chunk_ids: [], locked: true },
    ],
  },
];

const base = { brochureTitle: "AI Support Proposal", company: "ZenoHosp", recipientOrg: "Meridian", pages, link: "https://x.test/b/northwind?role=cfo", senderName: "Karthi" };

describe("email suggestions from brochure content", () => {
  it("uses the pages tagged for the role, and their figures", () => {
    expect(pagesForRole(pages, "cfo").map((p) => p.id)).toEqual(["p2"]);
    expect(keyFigures(pagesForRole(pages, "CFO"))).toEqual([{ label: "Year-1 total", value: "₹1.2 crore" }]);
    const d = draftEmail("detailed", { ...base, role: "CFO", recipientEmail: "priya.k@northwind.in" });
    expect(d.text).toContain("Hi Priya,");
    expect(d.text).toContain("• Pricing — Year-1 total is ₹1.2 crore.");
    expect(d.text).toContain("• Year-1 total: ₹1.2 crore");
    expect(d.text).toContain(base.link);
    expect(d.subject).toBe("AI Support Proposal: the CFO view");
  });

  it("falls back to the opening pages for an untagged role", () => {
    expect(pagesForRole(pages, "Legal").map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("every style includes the link and only figures from the brochure", () => {
    for (const style of ["concise", "detailed", "executive"] as const) {
      const d = draftEmail(style, { ...base, role: "CEO" });
      expect(d.text).toContain(base.link);
      expect(d.text).toContain("Hi there,");
      const numbers = d.text.match(/\d[\d,.]*/g) ?? [];
      for (const n of numbers) expect(["38,000", "1.2", "15"]).toContain(n);
    }
  });

  it("parses and validates addresses, greets by name only when it looks like one", () => {
    expect(parseEmails(" a@x.io, b@y.com;a@x.io  c ")).toEqual(["a@x.io", "b@y.com", "c"]);
    expect(isEmail("c")).toBe(false);
    expect(nameFromEmail("info@x.com")).toBeNull();
    expect(nameFromEmail("ravi_s@x.com")).toBe("Ravi");
  });

  it("renders text as safe HTML with links and bullet lists", () => {
    expect(textToHtml("Hi <b>,\n\n• one\n• two\n\nhttps://x.test/a")).toBe(
      '<p>Hi &lt;b&gt;,</p>\n<ul><li>one</li><li>two</li></ul>\n<p><a href="https://x.test/a">https://x.test/a</a></p>',
    );
  });
});

describe("sending through Twilio SendGrid", () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env.SENDGRID_API_KEY = "SG.test";
    process.env.MAIL_FROM = "author@lumen.test";
    process.env.MAIL_FROM_NAME = "Karthi";
  });
  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllGlobals();
  });

  const msg = { id: "CFO", to: ["cfo@northwind.in"], subject: "Hello", text: "Body", html: "<p>Body</p>" };

  it("reports whether it is configured", async () => {
    expect(await getMailStatus()).toEqual({ configured: true, from: "author@lumen.test", fromName: "Karthi" });
    delete process.env.SENDGRID_API_KEY;
    expect((await getMailStatus()).configured).toBe(false);
  });

  it("posts one email per stakeholder with CC (minus To duplicates) and the key server-side", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal("fetch", fetch);
    const { results } = await sendStakeholderEmails({ cc: ["lead@lumen.test", "cfo@northwind.in"], replyTo: "kavya@lumen.test", messages: [msg, { ...msg, id: "CEO", to: ["ceo@northwind.in"] }] });
    expect(results).toEqual([{ id: "CFO", ok: true }, { id: "CEO", ok: true }]);
    expect(fetch).toHaveBeenCalledTimes(2);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.sendgrid.com/v3/mail/send");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer SG.test");
    const body = JSON.parse(String(init.body));
    expect(body.personalizations).toEqual([{ to: [{ email: "cfo@northwind.in" }], cc: [{ email: "lead@lumen.test" }] }]);
    expect(body.from).toEqual({ email: "author@lumen.test", name: "Karthi" });
    expect(body.reply_to).toEqual({ email: "kavya@lumen.test" });
    expect(body.content.map((c: { type: string }) => c.type)).toEqual(["text/plain", "text/html"]);
  });

  it("returns SendGrid's error per stakeholder and keeps going", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ errors: [{ message: "The from address does not match a verified Sender Identity." }] }), { status: 403 }))
        .mockResolvedValueOnce(new Response(null, { status: 202 })),
    );
    const { results } = await sendStakeholderEmails({ cc: [], messages: [msg, { ...msg, id: "CEO" }] });
    expect(results[0]).toMatchObject({ id: "CFO", ok: false });
    expect(results[0]!.error).toMatch(/verified sender/i);
    expect(results[1]).toEqual({ id: "CEO", ok: true });
  });

  it("rejects invalid input before calling SendGrid", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { results } = await sendStakeholderEmails({ cc: [], messages: [{ ...msg, to: ["not-an-email"] }] });
    expect(results[0]!.error).toMatch(/not a valid email/);
    await expect(sendStakeholderEmails({ cc: ["bad"], messages: [msg] })).rejects.toThrow(/not a valid email/);
    await expect(sendStakeholderEmails({ cc: [], messages: Array.from({ length: 21 }, () => msg) })).rejects.toThrow(/At most 20/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("explains how to set it up when the key is missing", async () => {
    delete process.env.SENDGRID_API_KEY;
    await expect(sendStakeholderEmails({ cc: [], messages: [msg] })).rejects.toThrow(/SENDGRID_API_KEY/);
  });
});
