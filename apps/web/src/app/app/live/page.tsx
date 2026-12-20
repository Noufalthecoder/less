import type { Metadata } from "next";
import { LiveHome } from "@/components/live/LiveHome";

export const metadata: Metadata = { title: "Live workspace" };

export default function LivePage() {
  return <LiveHome />;
}
