import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Outfit } from "next/font/google";
import "./globals.css";

// Primary sans. Swap this one definition for a licensed Gilroy (next/font/local) later.
const sans = Outfit({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-brand-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "LESS. — Less content to navigate. More clarity to decide.", template: "%s · LESS." },
  description:
    "LESS. turns PDF, DOCX and PPTX documents into one live, interactive link — with grounded, cited answers for every reader. Open source, runs on local models.",
  applicationName: "LESS.",
  openGraph: {
    title: "LESS. — Turn every document into a conversation.",
    description: "One source. Every audience. Grounded answers with citations. Open source and local-first.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-background text-foreground">{children}</body>
    </html>
  );
}
