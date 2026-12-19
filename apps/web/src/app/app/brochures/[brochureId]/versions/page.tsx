import type { Metadata } from "next";
import { VersionsScreen } from "@/components/features/studio/versions/VersionsScreen";

export const metadata: Metadata = { title: "Versions" };

export default async function VersionsPage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return <VersionsScreen brochureId={decodeURIComponent(brochureId)} />;
}
