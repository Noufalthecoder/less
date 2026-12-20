import type { Metadata } from "next";
import { LiveDocument } from "@/components/live/LiveDocument";

export const metadata: Metadata = { title: "Document" };

export default async function LiveDocumentPage({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return <LiveDocument docId={docId} />;
}
