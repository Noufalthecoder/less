import type { Metadata } from "next";
import { SimSettings } from "@/components/sim/settings/Settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SimSettings />;
}
