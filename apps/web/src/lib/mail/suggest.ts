/**
 * Email drafts for sending a published brochure to stakeholders, written from the brochure's own
 * content: the pages tagged for the stakeholder's role, their headings and their key figures.
 * Deterministic (no model call), so every figure in a draft is one the brochure already states.
 */
import type { Block, Page } from "@/lib/types";

export type SuggestionStyle = "concise" | "detailed" | "executive";

export const SUGGESTION_STYLES: { value: SuggestionStyle; label: string; hint: string }[] = [
  { value: "concise", label: "Concise", hint: "Short intro, the sections to start with and the link" },
  { value: "detailed", label: "Detailed", hint: "One line per recommended section" },
  { value: "executive", label: "Executive", hint: "Headline figures and a clear next step" },
];

export interface DraftInput {
  brochureTitle: string;
  /** Who sends it ("ZenoHosp"). */
  company: string;
  /** Who it is for ("Meridian Multispeciality Hospital"); optional. */
  recipientOrg?: string;
  /** Stakeholder role label as used in page role_tags ("CFO"). */
  role: string;
  pages: Page[];
  link: string;
  senderName: string;
  /** First recipient's email, for the greeting. */
  recipientEmail?: string;
}

export interface EmailDraft {
  subject: string;
  text: string;
}

export interface Figure {
  label: string;
  value: string;
}

const strip = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .trim();

function clip(s: string, max: number) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…").trim();
}

/** "priya.k@northwind.in" -> "Priya" (null when the local part doesn't look like a name). */
export function nameFromEmail(email?: string): string | null {
  const local = email?.split("@")[0]?.split(/[._+-]/)[0] ?? "";
  if (!/^[a-z]{2,}$/i.test(local) || /^(info|admin|hello|team|sales|support|contact|office|mail|no)$/i.test(local)) return null;
  return local[0]!.toUpperCase() + local.slice(1).toLowerCase();
}

/** Pages written first for this role, in brochure order; the opening pages when none are tagged. */
export function pagesForRole(pages: Page[], role: string): Page[] {
  const sorted = [...pages].sort((a, b) => a.order - b.order);
  const tagged = sorted.filter((p) => p.role_tags.some((t) => t.toLowerCase() === role.toLowerCase()));
  return tagged.length ? tagged : sorted.slice(0, 3);
}

function figure(b: Block): Figure | null {
  if (b.type !== "metric") return null;
  const value = [b.content.value, b.content.unit].filter(Boolean).join(" ");
  return { label: b.content.label, value };
}

/** Key figures from the given pages (metric blocks), first occurrence of each label. */
export function keyFigures(pages: Page[], max = 4): Figure[] {
  const seen = new Set<string>();
  const out: Figure[] = [];
  for (const p of pages)
    for (const b of p.blocks) {
      const f = figure(b);
      if (f && !seen.has(f.label.toLowerCase())) {
        seen.add(f.label.toLowerCase());
        out.push(f);
      }
    }
  return out.slice(0, max);
}

/** One sentence that says what a page covers: its first heading, else its first paragraph. */
export function pageSummary(p: Page, max = 140): string {
  const heading = p.blocks.find((b) => b.type === "heading");
  if (heading?.type === "heading" && heading.content.text.trim()) return clip(heading.content.text.trim(), max);
  const text = p.blocks.find((b) => b.type === "text");
  if (text?.type === "text") return clip(strip(text.content.html), max);
  return p.title;
}

function list(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const article = (role: string) => (/^[aeiou]/i.test(role) || /^(CEO|CFO|CTO)$/.test(role) ? "an" : "a");

export function draftEmail(style: SuggestionStyle, d: DraftInput): EmailDraft {
  const rolePages = pagesForRole(d.pages, d.role);
  const titles = rolePages.slice(0, 3).map((p) => p.title);
  const figures = keyFigures(rolePages.length ? rolePages : d.pages);
  const name = nameFromEmail(d.recipientEmail);
  const hi = `Hi ${name ?? "there"},`;
  const forOrg = d.recipientOrg ? ` for ${d.recipientOrg}` : "";
  const figLines = figures.map((f) => `• ${f.label}: ${f.value}`).join("\n");
  const sign = `Best regards,\n${d.senderName}\n${d.company}`;
  const asking = "You can select any section and ask a question; every answer cites the source document.";

  if (style === "detailed") {
    const lines = rolePages.slice(0, 5).map((p) => `• ${p.title} — ${pageSummary(p)}`);
    return {
      subject: `${d.brochureTitle}: the ${d.role} view`,
      text: [
        hi,
        "",
        `${d.company} has published an interactive version of “${d.brochureTitle}”${forOrg}. It opens on the sections that matter most to ${article(d.role)} ${d.role}:`,
        "",
        ...lines,
        ...(figures.length ? ["", "Figures you’ll find inside:", figLines] : []),
        "",
        `Open the brochure: ${d.link}`,
        asking,
        "",
        sign,
      ].join("\n"),
    };
  }

  if (style === "executive") {
    const top = figures.slice(0, 3);
    return {
      subject: top.length ? `${d.brochureTitle} — ${top[0]!.label.toLowerCase()}: ${top[0]!.value}` : `${d.brochureTitle} — summary for the ${d.role}`,
      text: [
        hi,
        "",
        `In short: “${d.brochureTitle}”${forOrg}${titles.length ? `, with ${list(titles.map((t) => t.toLowerCase()))} up front for you` : ""}.`,
        ...(top.length ? ["", ...top.map((f) => `• ${f.label}: ${f.value}`)] : []),
        "",
        `The full brochure is here: ${d.link}`,
        "If it’s useful, I can walk you through it in a 15-minute call this week.",
        "",
        sign,
      ].join("\n"),
    };
  }

  return {
    subject: `${d.brochureTitle} — ready for you to review`,
    text: [
      hi,
      "",
      `Here is “${d.brochureTitle}”${forOrg}${titles.length ? `, starting with ${list(titles)}` : ""}.`,
      ...(figures.length ? ["", figLines] : []),
      "",
      d.link,
      asking,
      "",
      sign,
    ].join("\n"),
  };
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain-text draft as simple HTML: paragraphs, bullet lists, links made clickable. */
export function textToHtml(text: string): string {
  const linkify = (s: string) => escapeHtml(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`);
  return text
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      if (lines.every((l) => l.startsWith("• "))) return `<ul>${lines.map((l) => `<li>${linkify(l.slice(2))}</li>`).join("")}</ul>`;
      return `<p>${lines.map(linkify).join("<br>")}</p>`;
    })
    .join("\n");
}

const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;
export const isEmail = (s: string) => EMAIL_RE.test(s.trim());

/** Split "a@x.com, b@y.com; c@z.com" into trimmed addresses (invalid ones included, for validation). */
export function parseEmails(s: string): string[] {
  return [...new Set(s.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean))];
}
