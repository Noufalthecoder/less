import type { Metadata } from "next";
import { PublishScreen } from "@/components/features/studio/publish/PublishScreen";

export const metadata: Metadata = { title: "Publish" };

export default async function PublishPage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return <PublishScreen brochureId={decodeURIComponent(brochureId)} />;
}
