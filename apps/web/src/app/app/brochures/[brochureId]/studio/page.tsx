import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioWorkspace } from "@/components/features/studio/StudioWorkspace";

export const metadata: Metadata = { title: "Studio" };

export default async function StudioPage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return (
    <Suspense fallback={null}>
      <StudioWorkspace brochureId={decodeURIComponent(brochureId)} />
    </Suspense>
  );
}
