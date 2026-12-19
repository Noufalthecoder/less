import type { Metadata } from "next";

import { DocumentsIndex } from "@/components/features/intelligence/DocumentsIndex";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage() {
  return <DocumentsIndex />;
}
