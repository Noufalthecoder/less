import type { Metadata } from "next";
import { Suspense } from "react";

import { FetchingUpdates } from "@/components/features/generate/FetchingUpdates";

export const metadata: Metadata = { title: "Fetching new data" };

/**
 * /app/brochures/updates?folder=<id> — "Create new version": fetch new data for the folder's source, then back to
 * the document overview with New markers. `&step=generate` writes the next version (SRM Hospitals) and opens the folder.
 */
export default function UpdatesPage() {
  return (
    <Suspense fallback={null}>
      <FetchingUpdates />
    </Suspense>
  );
}
