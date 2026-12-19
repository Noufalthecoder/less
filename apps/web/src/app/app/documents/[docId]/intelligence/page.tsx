import type { Metadata } from "next";

import { IntelligencePage } from "@/components/features/intelligence/DocumentPages";

export const metadata: Metadata = { title: "Document intelligence" };

export default async function DocumentIntelligenceRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return <IntelligencePage docId={decodeURIComponent(docId)} />;
}
