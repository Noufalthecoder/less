import type { Metadata } from "next";
import { FolderView } from "@/components/features/studio/folders/FolderView";
import { FOLDERS } from "@/lib/sim/registry";

export async function generateMetadata({ params }: { params: Promise<{ folderId: string }> }): Promise<Metadata> {
  const { folderId } = await params;
  return { title: FOLDERS.find((f) => f.id === decodeURIComponent(folderId))?.name ?? "Folder" };
}

export default async function FolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  return <FolderView folderId={decodeURIComponent(folderId)} />;
}
