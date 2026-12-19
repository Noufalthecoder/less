"use client";

import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import dynamic from "next/dynamic";
import { sanitizeHtml } from "@/lib/sanitize";
import type {
  Block,
  CalloutContent,
  HeadingContent,
  ImageContent,
  ListContent,
  MetricContent,
  TableContent,
  TextContent,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const ChartBlock = dynamic(() => import("./ChartBlock").then((m) => m.ChartBlock), {
  ssr: false,
  loading: () => <div className="h-64 w-full animate-pulse rounded-md bg-muted" aria-hidden />,
});

export function HeadingBlock({ content }: { content: HeadingContent }) {
  const Tag = (`h${content.level}` as const) satisfies "h1" | "h2" | "h3";
  const size =
    content.level === 1
      ? "text-3xl md:text-4xl font-semibold tracking-tight"
      : content.level === 2
        ? "text-2xl font-semibold tracking-tight"
        : "text-lg font-semibold";
  return <Tag className={size}>{content.text}</Tag>;
}

export function TextBlock({ content }: { content: TextContent }) {
  return (
    <div
      className="prose-block text-base leading-7 text-foreground/90"
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(content.html) }}
    />
  );
}

export function ListBlock({ content }: { content: ListContent }) {
  const Tag = content.ordered ? "ol" : "ul";
  return (
    <Tag className={cn("space-y-1.5 pl-5 leading-7", content.ordered ? "list-decimal" : "list-disc")}>
      {content.items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Tag>
  );
}

export function TableBlock({ content }: { content: TableContent }) {
  return (
    <div className="w-full overflow-x-auto rounded-md border">
      <table className="w-full border-collapse text-sm">
        {content.caption && (
          <caption className="caption-bottom px-3 py-2 text-left text-xs text-muted-foreground">
            {content.caption}
          </caption>
        )}
        <thead className="bg-muted/60">
          <tr>
            {content.columns.map((c, i) => (
              <th key={i} scope="col" className="px-3 py-2 text-left font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {content.rows.map((row, r) => (
            <tr key={r} className="border-t">
              {row.map((cell, c) => (
                <td key={c} className="px-3 py-2 align-top tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImageBlock({ content }: { content: ImageContent }) {
  return (
    <figure>
      {/* Arbitrary author-supplied hosts: plain <img> avoids next/image domain config. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={content.url} alt={content.alt} loading="lazy" className="w-full rounded-md border object-cover" />
      {content.caption && <figcaption className="mt-2 text-xs text-muted-foreground">{content.caption}</figcaption>}
    </figure>
  );
}

const CALLOUT = {
  info: { icon: Info, cls: "border-lx-line bg-lx-canvas text-lx-ink", label: "Note" },
  warning: { icon: AlertTriangle, cls: "border-amber-200 bg-amber-50 text-amber-900", label: "Warning" },
  success: { icon: CheckCircle2, cls: "border-emerald-200 bg-emerald-50 text-emerald-900", label: "Success" },
} as const;

export function CalloutBlock({ content }: { content: CalloutContent }) {
  const tone = CALLOUT[content.tone] ?? CALLOUT.info;
  const Icon = tone.icon;
  return (
    <div className={cn("flex gap-3 rounded-md border p-4", tone.cls)} role="note" aria-label={`${tone.label}: ${content.title}`}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="font-medium">{content.title}</p>
        <p className="mt-1 text-sm leading-6 opacity-90">{content.body}</p>
      </div>
    </div>
  );
}

export function MetricBlock({ content }: { content: MetricContent }) {
  return (
    <div className="rounded-md border p-5">
      <p className="text-sm text-muted-foreground">{content.label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-brand">
        {content.value}
        {content.unit && <span className="ml-1 text-base font-medium text-muted-foreground">{content.unit}</span>}
      </p>
      {content.note && <p className="mt-2 text-xs text-muted-foreground">{content.note}</p>}
    </div>
  );
}

export function BlockContent({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return <HeadingBlock content={block.content} />;
    case "text":
      return <TextBlock content={block.content} />;
    case "list":
      return <ListBlock content={block.content} />;
    case "table":
      return <TableBlock content={block.content} />;
    case "image":
      return <ImageBlock content={block.content} />;
    case "callout":
      return <CalloutBlock content={block.content} />;
    case "metric":
      return <MetricBlock content={block.content} />;
    case "chart":
      return <ChartBlock content={block.content} />;
    default: {
      const unknown: never = block;
      return <p className="text-sm text-muted-foreground">Unsupported block {(unknown as Block).type}</p>;
    }
  }
}

/** Short human-readable label for a block (used in context chips and aria labels). */
export function describeBlock(block: Block): string {
  switch (block.type) {
    case "heading":
      return block.content.text;
    case "text":
      return block.content.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    case "list":
      return block.content.items.join("; ");
    case "table":
      return block.content.caption ?? `Table: ${block.content.columns.join(", ")}`;
    case "image":
      return block.content.alt;
    case "callout":
      return block.content.title;
    case "metric":
      return `${block.content.label}: ${block.content.value}${block.content.unit ? ` ${block.content.unit}` : ""}`;
    case "chart":
      return block.content.title;
    default:
      return "Block";
  }
}

export const BLOCK_TYPE_LABEL: Record<Block["type"], string> = {
  heading: "Heading",
  text: "Paragraph",
  list: "List",
  table: "Table",
  image: "Image",
  callout: "Callout",
  metric: "Metric",
  chart: "Chart",
};
