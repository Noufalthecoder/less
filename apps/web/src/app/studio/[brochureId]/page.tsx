import { redirect } from "next/navigation";
import { BROCHURE_ID } from "@/lib/sim/constants";

/** Legacy route — the product now lives under /app. "demo" maps to the seed brochure. */
export default async function StudioRedirect({ params }: { params: Promise<{ brochureId: string }> }) {
  const { brochureId } = await params;
  const id = brochureId === "demo" ? BROCHURE_ID : brochureId;
  redirect(`/app/brochures/${encodeURIComponent(id)}/studio`);
}
