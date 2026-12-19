import type { Metadata } from "next";
import { ShareReader } from "@/components/reader/ShareReader";

export const metadata: Metadata = {
  title: "Brochure",
  robots: { index: false, follow: false },
};

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ShareReader token={token} />;
}
