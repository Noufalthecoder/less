import type { Metadata } from "next";
import { LiveStudio } from "@/components/live/LiveStudio";

export const metadata: Metadata = { title: "Studio" };

export default async function LiveStudioPage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return <LiveStudio brochureId={brochureId} />;
}
