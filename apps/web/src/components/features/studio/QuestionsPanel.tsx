"use client";

import { ArrowUpRight, Check, Copy, MessageCircleQuestion, PenTool } from "lucide-react";
import * as React from "react";
import { boardHref } from "@/components/sim/shell/nav";
import { ROLE_LABEL } from "@/lib/sim/seed/stakeholders";
import { useReaderQuestions } from "@/lib/sim/store";
import type { Page } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Studio "Questions" tab: what readers asked about this brochure (unanswered first), and the
 * brochure's live board in Boards (medraw). The author opens it presenting; the invite link puts
 * a colleague on the same board, following the author's view.
 */
export function QuestionsPanel({
  brochureId,
  boardTitle,
  pages,
  onOpenPage,
}: {
  brochureId: string;
  boardTitle: string;
  pages: Page[];
  onOpenPage: (pageId: string) => void;
}) {
  const questions = useReaderQuestions(brochureId);
  const sorted = React.useMemo(
    () => [...questions].sort((a, b) => Number(b.unresolved) - Number(a.unresolved) || b.askedAt.localeCompare(a.askedAt)),
    [questions],
  );
  const open = questions.filter((q) => q.unresolved).length;
  const pageTitle = (id: string) => pages.find((p) => p.id === id)?.title;
  const [copied, setCopied] = React.useState(false);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(boardHref(boardTitle, "follow"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the link is still visible to copy by hand */
    }
  };

  return (
    <div className="space-y-5 p-5">
      <section aria-labelledby="board-card" className="rounded-xl border border-lx-line bg-lx-canvas/60 p-4">
        <h3 id="board-card" className="flex items-center gap-2 text-[13.5px] font-semibold text-lx-ink">
          <PenTool className="size-4 text-lx-accent-ink" aria-hidden /> Discuss on a board
        </h3>
        <p className="mt-1 text-[12.5px] leading-5 text-lx-muted">
          One live whiteboard for this brochure. You open it presenting; anyone with the invite joins the same board and follows your view.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={boardHref(boardTitle, "present")}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lx-ink px-3 text-[12.5px] font-medium text-white hover:bg-lx-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
          >
            Open board <ArrowUpRight className="size-3.5" aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <button
            type="button"
            onClick={copyInvite}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-lx-line bg-white px-3 text-[12.5px] font-medium text-lx-ink hover:bg-lx-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
          >
            {copied ? <Check className="size-3.5 text-emerald-600" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            {copied ? "Invite copied" : "Copy invite link"}
          </button>
        </div>
        <p role="status" className="sr-only">
          {copied ? "Invite link copied" : ""}
        </p>
      </section>

      <section aria-labelledby="questions-head">
        <div className="flex items-baseline justify-between">
          <h3 id="questions-head" className="text-[13.5px] font-semibold text-lx-ink">
            Reader questions
          </h3>
          <span className="text-[12px] text-lx-muted">
            {questions.length} asked{open ? ` · ${open} not answered` : ""}
          </span>
        </div>
        {sorted.length === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed border-lx-line px-3 py-4 text-center text-[12.5px] text-lx-muted">
            No questions yet. Readers&apos; questions from the live link show up here.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {sorted.map((q) => (
              <li key={q.id} className={cn("rounded-lg border bg-white p-3", q.unresolved ? "border-amber-300" : "border-lx-line")}>
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-lx-muted">
                  <MessageCircleQuestion className="size-3.5" aria-hidden />
                  {q.role ? ROLE_LABEL[q.role] : "Reader"}
                  {q.unresolved && <span className="rounded-full bg-amber-50 px-1.5 py-px text-[10.5px] text-amber-800 ring-1 ring-amber-200 ring-inset">Not answered</span>}
                </p>
                <p className="mt-1 text-[13px] leading-5 text-lx-ink">{q.text}</p>
                {pageTitle(q.pageId) && (
                  <button type="button" onClick={() => onOpenPage(q.pageId)} className="mt-1.5 text-[12px] font-medium text-lx-accent-ink hover:underline">
                    Go to {pageTitle(q.pageId)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
