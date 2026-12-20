import { redirect } from "next/navigation";

/** Intelligence and Friction are now one tab: Furrow AI Analysis. Keeps ?finding= for old links. */
export default async function LegacyDocumentTabRoute({
  params,
  searchParams,
}: {
  params: Promise<{ docId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { docId } = await params;
  const { finding } = await searchParams;
  const id = Array.isArray(finding) ? finding[0] : finding;
  redirect(`/app/documents/${encodeURIComponent(decodeURIComponent(docId))}/furrow${id ? `?finding=${encodeURIComponent(id)}` : ""}`);
}
