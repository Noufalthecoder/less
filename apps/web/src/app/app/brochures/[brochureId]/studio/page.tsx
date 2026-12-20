import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { StudioWorkspace } from "@/components/features/studio/StudioWorkspace";
import { BROCHURE_ID } from "@/lib/sim/constants";

export const metadata: Metadata = { title: "Studio" };

/**
 * Classic Studio for the SRM Hospitals proposal (Furrow AI findings deep-link with ?finding=).
 * Other brochures edit in place on their preview page (?mode=edit).
 */
export default async function StudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ brochureId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ brochureId: raw }, query] = await Promise.all([params, searchParams]);
  const brochureId = decodeURIComponent(raw);
  if (brochureId !== BROCHURE_ID) {
    const page = typeof query.page === "string" ? `&page=${encodeURIComponent(query.page)}` : "";
    redirect(`/app/brochures/${encodeURIComponent(brochureId)}?mode=edit${page}`);
  }
  return (
    <Suspense fallback={null}>
      <StudioWorkspace brochureId={brochureId} />
    </Suspense>
  );
}
