"use client";

import Link from "next/link";
import * as React from "react";
import { createMockReaderBackend } from "@/lib/fixtures/mock-backend";
import { createLiveDemoBackend, DEMO_LIVE } from "@/lib/fixtures/live-backend";
import { demoShare } from "@/lib/fixtures/demo-brochure";
import { ReaderExperience } from "./ReaderExperience";

export function DemoReader() {
  const backend = React.useMemo(
    () => (DEMO_LIVE ? createLiveDemoBackend(demoShare.brochure) : createMockReaderBackend()),
    [],
  );
  return (
    <ReaderExperience
      share={demoShare}
      shareToken="demo"
      backend={backend}
      banner={
        <div className="bg-muted px-4 py-1.5 text-center text-xs text-muted-foreground">
          <span
            className={
              DEMO_LIVE
                ? "mr-2 rounded-full bg-emerald-600 px-2 py-0.5 font-medium text-white"
                : "mr-2 rounded-full bg-foreground/10 px-2 py-0.5 font-medium text-foreground"
            }
          >
            {DEMO_LIVE ? "Live · qwen2.5" : "Simulated"}
          </span>
          {DEMO_LIVE ? "Demo mode: sample brochure, live grounded answers." : "Demo mode: sample data and simulated answers."}{" "}
          <Link href="/" className="underline underline-offset-2">
            Back to LESS.
          </Link>
        </div>
      }
    />
  );
}
