import type { Metadata } from "next";
import { Suspense } from "react";

import { GeneratingRoute } from "@/components/features/generate/GeneratingScreen";

export const metadata: Metadata = { title: "Generating brochures" };

/** /app/brochures/generating?doc=zenohosp-brochure&roles=ceo,pm,dev&kw=… — ~10 s, then the ZenoHosp folder. */
export default function GeneratingPage() {
  return (
    <Suspense fallback={null}>
      <GeneratingRoute />
    </Suspense>
  );
}
