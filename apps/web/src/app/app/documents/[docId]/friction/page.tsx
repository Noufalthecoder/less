import type { Metadata } from "next";
import { Suspense } from "react";

import { FrictionPage } from "@/components/features/intelligence/DocumentPages";

export const metadata: Metadata = { title: "Source friction" };

export default async function DocumentFrictionRoute({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return (
    <Suspense fallback={null}>
      <FrictionPage docId={decodeURIComponent(docId)} />
    </Suspense>
  );
}
