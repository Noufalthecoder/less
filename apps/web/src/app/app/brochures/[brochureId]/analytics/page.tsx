import type { Metadata } from "next";
import { AnalyticsReport } from "@/components/features/analytics/AnalyticsReport";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  return <AnalyticsReport brochureId={decodeURIComponent(brochureId)} />;
}
