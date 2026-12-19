"use client";

import * as React from "react";
import { ErrorScreen, LoadingScreen } from "@/components/StatusScreen";
import { api, ApiError, httpReaderBackend } from "@/lib/api";
import type { ShareResponse } from "@/lib/types";
import { ReaderExperience } from "./ReaderExperience";

type State = { kind: "loading" } | { kind: "error"; message: string; notFound: boolean } | { kind: "ready"; share: ShareResponse };

export function ShareReader({ token }: { token: string }) {
  const [state, setState] = React.useState<State>({ kind: "loading" });

  React.useEffect(() => {
    let cancelled = false;
    api
      .getShare(token)
      .then((share) => !cancelled && setState({ kind: "ready", share }))
      .catch((e: unknown) => {
        if (cancelled) return;
        const notFound = e instanceof ApiError && e.status === 404;
        setState({ kind: "error", notFound, message: e instanceof Error ? e.message : "Unknown error" });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state.kind === "loading") return <LoadingScreen label="Opening brochure…" />;
  if (state.kind === "error") {
    return state.notFound ? (
      <ErrorScreen title="Link not found" message="This brochure link is invalid or has been withdrawn." />
    ) : (
      <ErrorScreen title="Couldn't open this brochure" message={state.message} />
    );
  }
  return <ReaderExperience share={state.share} shareToken={token} backend={httpReaderBackend} />;
}
