import type { Metadata } from "next";
import { SimHome } from "@/components/sim/home/Home";

export const metadata: Metadata = { title: "Home" };

export default function AppHomePage() {
  return <SimHome />;
}
