import type { Metadata } from "next";
import { DocumentsHome } from "@/components/documents/DocumentsHome";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage() {
  return <DocumentsHome />;
}
