import type { Metadata } from "next";
import { BrochuresList } from "@/components/features/studio/BrochuresList";

export const metadata: Metadata = { title: "Brochures" };

export default function BrochuresPage() {
  return <BrochuresList />;
}
