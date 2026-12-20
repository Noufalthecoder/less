"use client";

import { Clock } from "lucide-react";
import * as React from "react";
import { LoadingScreen } from "@/components/StatusScreen";
import { buildZhShare, createSimReaderBackend, SIM_DEMO_LIVE, ZH_CANNED, zhCitationsFor } from "@/lib/sim/reader-fixture";
import { useBrochureVersions, usePublishSettings, useSimHydrated, useSimStore } from "@/lib/sim/store";
import { ZH_COMPANY, ZH_ROLES, type ZhRole } from "@/lib/sim/zenohosp/constants";
import { ZH_CHUNKS_BY_ID } from "@/lib/sim/zenohosp/source";
import type { Citation, Page } from "@/lib/types";
import { resolveBrochureCitation } from "./citations";
import { type ReaderBranding, ReaderExperience } from "./ReaderExperience";

const INTRO: Record<ZhRole["id"], string> = {
  ceo: "The business case first: where hospitals lose money, what one OS changes, and what the source doesn’t say yet. Every statement links to ZenoHosp’s brochure.",
  pm: "Modules and workflows first: how patients, orders, stock and invoices move between departments. Every statement links to ZenoHosp’s brochure.",
  dev: "Architecture first: subdomains, single login, data flows and records. Gaps in the source are marked. Every statement links to ZenoHosp’s brochure.",
  general: "The essentials for any reader: what ZenoHosp is, the modules it covers, how a patient moves through the hospital and what it costs to run. Every statement links to ZenoHosp’s brochure.",
};

const STARTERS: Record<ZhRole["id"], string[]> = {
  ceo: ["How does ZenoHosp stop revenue leakage?", "Which GST returns does it cover?"],
  pm: ["What happens between an OT case and the invoice?", "How does smart product routing work?"],
  dev: ["How does login work across modules?", "Does the brochure describe APIs or hosting?"],
  general: ["What is ZenoHosp in one paragraph?", "Which modules does it include?"],
};

const resolveCitation = (c: Citation, pages: Page[]) => resolveBrochureCitation(c, pages, ZH_CHUNKS_BY_ID);

/**
 * Strip above a preview: says it isn't published yet and links the brochures generated
 * together, so each one opens alongside the others.
 */
function PreviewBanner({ role, published }: { role: ZhRole; published: boolean }) {
  const generation = useSimStore((s) => s.zenohosp.generation);
  const together = ZH_ROLES.filter((r) => generation?.roles.includes(r.id));
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-900" data-testid="preview-banner">
      <span>
        <strong className="font-semibold">Preview</strong>
        {" · "}the brochure generated for {generation?.client ?? "your client"}
        {published ? "" : ", not published yet"}
      </span>
      {together.length > 1 && (
        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Brochures generated together">
          <span className="text-amber-800/80">Generated together:</span>
          {together.map((r) => (
            <a
              key={r.id}
              href={`/b/${r.shareToken}?preview=1`}
              aria-current={r.id === role.id ? "page" : undefined}
              className={
                r.id === role.id
                  ? "rounded-full bg-amber-900 px-2.5 py-0.5 font-medium text-white"
                  : "rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-medium text-amber-900 hover:border-amber-500"
              }
            >
              {r.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

/**
 * /b/zenohosp-<role>: the live version of a ZenoHosp stakeholder brochure, or "Not published yet".
 * With `preview` (?preview=1, from "Open live reader"), the newest generated version is shown even
 * before it is published.
 */
export function ZhReader({ role, preview = false }: { role: ZhRole; preview?: boolean }) {
  const hydrated = useSimHydrated();
  const settings = usePublishSettings(role.brochureId);
  const versions = useBrochureVersions(role.brochureId);
  const published = versions.find((v) => v.version === settings.liveVersion);
  const live = preview ? (versions.at(-1) ?? published) : published;
  const share = React.useMemo(() => (live ? buildZhShare(role, live) : null), [live, role]);
  const backend = React.useMemo(
    () =>
      share
        ? createSimReaderBackend({
            share,
            brochureId: role.brochureId,
            chunks: ZH_CHUNKS_BY_ID,
            canned: ZH_CANNED,
            citations: zhCitationsFor,
            groundWholeBrochure: true,
            fallbackText: "ZenoHosp’s brochure doesn’t say. I can send this question to the author so they can follow up.",
          })
        : null,
    [share, role.brochureId],
  );

  if (!hydrated) return <LoadingScreen label="Opening brochure…" />;

  if (!share || !backend) {
    return (
      <main className="grid min-h-dvh place-items-center bg-lx-canvas px-6 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-lx-cream text-lx-accent-ink">
            <Clock className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 text-[20px] font-semibold text-lx-ink">Not published yet</h1>
          <p className="mt-2 text-[14px] leading-6 text-lx-muted">
            {role.id === "general" ? `The general ${ZH_COMPANY} brochure` : `${ZH_COMPANY} for the ${role.label}`} hasn’t been released. Check back once the author publishes it.
          </p>
        </div>
      </main>
    );
  }

  const branding: ReaderBranding = {
    sellerName: ZH_COMPANY,
    sellerShort: ZH_COMPANY,
    buyerName: role.id === "general" ? "every reader" : `the ${role.label}`,
    title: share.brochure.title,
    intro: INTRO[role.id],
  };

  return (
    <ReaderExperience
      key={share.brochure.version}
      share={share}
      shareToken={role.shareToken}
      backend={backend}
      branding={branding}
      resolveCitation={resolveCitation}
      live={SIM_DEMO_LIVE}
      audience={{ label: role.label, intro: INTRO[role.id], starters: STARTERS[role.id] }}
      banner={preview ? <PreviewBanner role={role} published={!!published && published.version === live?.version} /> : undefined}
    />
  );
}
