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
  themeColor: "#dff3f7",
};

/**
 * Browser extensions (wallets such as MetaMask, password managers…) inject their own scripts into every page.
 * When one of those fails, the failure is not ours, but it surfaces as an unhandled error on our window and
 * the dev overlay reports it as an app crash. This runs before any other script and drops errors whose stack
 * comes from an extension; real app errors are untouched.
 */
const IGNORE_EXTENSION_ERRORS = `(function(){var x=/(chrome|moz|safari-web)-extension:\\/\\//;function ext(e){try{return x.test(String((e&&e.stack)||"")+String((e&&e.cause&&e.cause.stack)||""))}catch(_){return false}}addEventListener("unhandledrejection",function(e){if(ext(e.reason)){e.preventDefault();e.stopImmediatePropagation()}},true);addEventListener("error",function(e){if(x.test(e.filename||"")||ext(e.error)){e.preventDefault();e.stopImmediatePropagation()}},true)})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: IGNORE_EXTENSION_ERRORS }} />
      </head>
      <body className="min-h-dvh bg-background text-foreground">{children}</body>
    </html>
  );
}
