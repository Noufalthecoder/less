import type { Metadata } from "next";
import { Suspense } from "react";
import { BrochureView } from "@/components/features/studio/preview/BrochureView";
import { simBrochureFor } from "@/lib/sim/registry";

export async function generateMetadata({ params }: { params: Promise<{ brochureId: string }> }): Promise<Metadata> {
  const { brochureId } = await params;
  return { title: simBrochureFor(decodeURIComponent(brochureId))?.title ?? "Brochure" };
}

/** Preview of a brochure; `?mode=edit&page=<id>` switches to the Studio in place. */
export default async function BrochurePage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return (
    <Suspense fallback={null}>
      <BrochureView brochureId={decodeURIComponent(brochureId)} />
    </Suspense>
  );
}
