import { cn } from "@/lib/utils";

import { FinalCta } from "./FinalCta";
import { Footer } from "./Footer";
import { Hero } from "./Hero";
import { Navbar } from "./Navbar";
import { Collective } from "./sections/Collective";
import { Experience } from "./sections/Experience";
import { FurrowShowcase } from "./sections/FurrowShowcase";
import { Personalize } from "./sections/Personalize";
import { StudioShowcase } from "./sections/StudioShowcase";
import { Understand } from "./sections/Understand";

/**
 * LESS. landing page. Narrative order:
 * hero network → understand → personalize → studio → furrow → reader experience → collective → CTA.
 */
export function HomePage() {
  return (
    <div
      className={cn("min-h-dvh overflow-x-clip bg-lx-canvas text-lx-ink antialiased")}
    >
      <Navbar />
      <main id="main">
        <Hero />
        <Understand />
        <Personalize />
        <StudioShowcase />
        <FurrowShowcase />
        <Experience />
        <Collective />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
