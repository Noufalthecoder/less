"use client";

import * as React from "react";
import { LoadingScreen } from "@/components/StatusScreen";
import { createSimReaderBackend, buildSimShare, SIM_DEMO_LIVE } from "@/lib/sim/reader-fixture";
import { AUTHOR, BROCHURE_V2, BUYER, CHUNKS_BY_ID, DATES, OPS, PROPOSAL_SHORT_TITLE, SELLER, fmtDate } from "@/lib/sim/seed";
import { useLiveVersion, useSimHydrated } from "@/lib/sim/store";
import type { Citation, Page } from "@/lib/types";
import { useReaderActivityHydrated } from "./activity-store";
import { resolveBrochureCitation } from "./citations";
import type { ReaderRole } from "./personalize";
import { type ReaderBranding, ReaderExperience } from "./ReaderExperience";
import { createSimRecorder } from "./sim-recorder";

export const NORTHWIND_BRANDING: ReaderBranding = {
  sellerName: SELLER,
  sellerShort: SELLER.split(" ")[0]!,
  buyerName: BUYER,
  title: PROPOSAL_SHORT_TITLE,
  intro: `How ${SELLER} would take routine shipment, delivery and billing queries off ${BUYER}’s ${OPS.supportAgents}-agent support team — with pricing, rollout and evidence in one place.`,
  preparedBy: `${AUTHOR.name}, ${AUTHOR.title}`,
  meta: `Valid until ${fmtDate(DATES.quoteValidUntil)}`,
};

const resolveCitation = (c: Citation, pages: Page[]) => resolveBrochureCitation(c, pages, CHUNKS_BY_ID);

/** The SRM Hospitals proposal (seed brochure, live version from the sim store) as a buyer sees it. */
export function SimReader({ initialRole = null, banner }: { initialRole?: ReaderRole | null; banner?: React.ReactNode }) {
  const hydrated = useSimHydrated();
  const activityReady = useReaderActivityHydrated();
  const liveVersion = useLiveVersion();
  const version = hydrated ? (liveVersion ?? BROCHURE_V2) : BROCHURE_V2;
  const share = React.useMemo(() => buildSimShare(version), [version]);
  const backend = React.useMemo(() => createSimReaderBackend({ share }), [share]);
  const recorder = React.useMemo(() => createSimRecorder(share.brochure.version), [share.brochure.version]);

  if (!hydrated || !activityReady) return <LoadingScreen label="Opening proposal…" />;

  return (
    <ReaderExperience
      key={share.brochure.version}
      share={share}
      shareToken="northwind"
      backend={backend}
      branding={NORTHWIND_BRANDING}
      initialRole={initialRole}
      recorder={recorder}
      resolveCitation={resolveCitation}
      live={SIM_DEMO_LIVE}
      banner={banner}
    />
  );
}
