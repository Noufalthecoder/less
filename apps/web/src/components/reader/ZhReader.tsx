"use client";

import { Clock } from "lucide-react";
import * as React from "react";
import { LoadingScreen } from "@/components/StatusScreen";
import { buildZhShare, createSimReaderBackend, SIM_DEMO_LIVE, ZH_CANNED, zhCitationsFor } from "@/lib/sim/reader-fixture";
import { useBrochureVersions, usePublishSettings, useSimHydrated } from "@/lib/sim/store";
import { ZH_COMPANY, type ZhRole } from "@/lib/sim/zenohosp/constants";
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

/** /b/zenohosp-<role>: the live version of a ZenoHosp stakeholder brochure, or "Not published yet". */
export function ZhReader({ role }: { role: ZhRole }) {
  const hydrated = useSimHydrated();
  const settings = usePublishSettings(role.brochureId);
  const versions = useBrochureVersions(role.brochureId);
  const live = versions.find((v) => v.version === settings.liveVersion);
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
    />
  );
}
