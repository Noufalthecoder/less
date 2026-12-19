import { DocShell } from "@/components/features/intelligence/DocShell";

export default async function DocumentLayout({ children, params }: { children: React.ReactNode; params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  return <DocShell docId={decodeURIComponent(docId)}>{children}</DocShell>;
}
