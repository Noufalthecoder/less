import type { Metadata } from "next";
import { AppShell } from "@/components/sim/shell/AppShell";

export const metadata: Metadata = {
  title: { default: "Lumen Support AI", template: "%s · LESS." },
  robots: { index: false, follow: false },
};

export default function ProductLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <AppShell>{children}</AppShell>;
}
