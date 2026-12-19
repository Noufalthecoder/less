import type { Metadata } from "next";

import { FetchingUpdates } from "@/components/features/generate/FetchingUpdates";

export const metadata: Metadata = { title: "Fetching updates" };

/** /app/brochures/updates — "Create new version" for the ZenoHosp folder, then back to the document. */
export default function UpdatesPage() {
  return <FetchingUpdates />;
}
