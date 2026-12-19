import type { Metadata } from "next";

import { PricingPage } from "@/components/pricing/PricingPage";

export const metadata: Metadata = {
  title: "Pricing",
  description: "LESS. plans for individuals, teams and organisations. Start free.",
};

export default function Page() {
  return <PricingPage />;
}
