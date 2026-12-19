import type { Metadata } from "next";
import { CollectiveView } from "@/components/features/analytics/collective/CollectiveView";

export const metadata: Metadata = { title: "Collective intelligence" };

export default async function CollectivePage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return <CollectiveView brochureId={decodeURIComponent(brochureId)} />;
}
