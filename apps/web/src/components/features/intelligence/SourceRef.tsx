"use client";

import { useRouter } from "next/navigation";

import { EvidenceChip } from "@/components/sim/ui/EvidenceChip";

import { passageHref } from "./data";

/**
 * Evidence chip for Document Intelligence: hover / focus shows the exact source quote
 * (shared <EvidenceChip/>); click opens the passage in the document viewer.
 */
export function SourceRef({ docId, chunkId, className }: { docId: string; chunkId: string; className?: string }) {
  const router = useRouter();
  return <EvidenceChip chunkId={chunkId} className={className} onClick={() => router.push(passageHref(docId, chunkId))} />;
}
