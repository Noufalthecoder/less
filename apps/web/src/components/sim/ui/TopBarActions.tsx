"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/**
 * Context-actions slot in the /app top bar. Any page can render
 *   <TopBarActions><SimButton>Share</SimButton></TopBarActions>
 * and the children are portalled into the top bar (right side). Renders nothing on the server.
 */
const SlotContext = React.createContext<HTMLElement | null>(null);
const SetSlotContext = React.createContext<(el: HTMLElement | null) => void>(() => {});

export function TopBarSlotProvider({ children }: { children: React.ReactNode }) {
  const [el, setEl] = React.useState<HTMLElement | null>(null);
  return (
    <SetSlotContext.Provider value={setEl}>
      <SlotContext.Provider value={el}>{children}</SlotContext.Provider>
    </SetSlotContext.Provider>
  );
}

/** Rendered once by the top bar; the portal target. */
export function TopBarSlotTarget({ className }: { className?: string }) {
  const setEl = React.useContext(SetSlotContext);
  return <div ref={setEl} className={className} />;
}

export function TopBarActions({ children }: { children: React.ReactNode }) {
  const el = React.useContext(SlotContext);
  return el ? createPortal(children, el) : null;
}
