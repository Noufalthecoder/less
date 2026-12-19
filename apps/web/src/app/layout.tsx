import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

// Geist Sans + Geist Mono (OFL) everywhere.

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
  themeColor: "#f5f4ef",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh bg-background text-foreground">{children}</body>
    </html>
  );
}
