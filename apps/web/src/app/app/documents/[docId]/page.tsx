import type { Metadata } from "next";
import { Suspense } from "react";

import { OverviewPage } from "@/components/features/intelligence/DocumentPages";

export const metadata: Metadata = { title: "Document overview" };

export default async function DocumentOverviewRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return (
    <Suspense fallback={null}>
      <OverviewPage docId={decodeURIComponent(docId)} />
    </Suspense>
  );
}
