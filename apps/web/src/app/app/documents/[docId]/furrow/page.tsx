import type { Metadata } from "next";
import { Suspense } from "react";

import { FurrowPage } from "@/components/features/intelligence/DocumentPages";

export const metadata: Metadata = { title: "Furrow AI analysis" };

export default async function DocumentFurrowRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return (
    <Suspense fallback={null}>
      <FurrowPage docId={decodeURIComponent(docId)} />
    </Suspense>
  );
}
