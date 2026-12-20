"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";
import { PitchTour } from "@/components/sim/PitchTour";
import { TopBarSlotProvider } from "@/components/sim/ui/TopBarActions";
import { useSimHydrated } from "@/lib/sim/store";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/** Product shell for /app/*: sidebar (drawer below lg), top bar with breadcrumb + actions slot, pitch tour. */
export function AppShell({ children }: { children: React.ReactNode }) {
  useSimHydrated();
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <TopBarSlotProvider>
      <div className="min-h-dvh bg-lx-canvas text-lx-ink">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-lx-line bg-[#EEEFF4] lg:block">
          <Sidebar />
        </aside>

        <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lx-ink/25 lg:hidden" />
            <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-lx-line bg-[#EEEFF4] shadow-xl focus:outline-none lg:hidden">
              <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
              <Sidebar onNavigate={() => setMenuOpen(false)} />
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div className="flex min-h-dvh flex-col lg:pl-60">
          <TopBar onOpenMenu={() => setMenuOpen(true)} />
          <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
        <PitchTour showWhenInactive={false} />
      </div>
    </TopBarSlotProvider>
  );
}
