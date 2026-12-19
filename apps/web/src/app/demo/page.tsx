import type { Metadata } from "next";
import { DemoReader } from "@/components/reader/DemoReader";

export const metadata: Metadata = { title: "Demo brochure" };

export default function DemoPage() {
  return <DemoReader />;
}
