"use client";

import Link from "next/link";
import * as React from "react";
import { createMockReaderBackend } from "@/lib/fixtures/mock-backend";
import { demoShare } from "@/lib/fixtures/demo-brochure";
import { ReaderExperience } from "./ReaderExperience";

export function DemoReader() {
  const backend = React.useMemo(() => createMockReaderBackend(), []);
  return (
    <ReaderExperience
      share={demoShare}
      shareToken="demo"
      backend={backend}
      banner={
        <div className="bg-muted px-4 py-1.5 text-center text-xs text-muted-foreground">
          Demo mode: sample data and simulated answers.{" "}
          <Link href="/" className="underline underline-offset-2">
            Back to LESS.
          </Link>
        </div>
      }
    />
  );
}
