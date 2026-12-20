import { SeaBento } from "@/components/sea/Bento";
import { SeaCta, SeaFooter, SeaPricing } from "@/components/sea/Closing";
import { SeaFlow } from "@/components/sea/Flow";
import { SeaHero } from "@/components/sea/Hero";
import { SeaLenses } from "@/components/sea/Lenses";
import { SeaNav } from "@/components/sea/Nav";
import { WaveDivider } from "@/components/sea/Waves";

const FOAM = "#f5fbfc";
const WHITE = "#ffffff";

/**
 * LESS. landing page — "sea" design: light foam, visual-first sections, a living wave surface at every section edge.
 * hero → how it works → stakeholder lenses → features → pricing → call to action.
 * Mostly server components; card animations are CSS (transform/opacity) and start only when in view; waves share one
 * requestAnimationFrame loop and only update while on screen.
 */
export function HomePage() {
  return (
    <div className="sea-root min-h-dvh overflow-x-clip bg-sea-foam text-sea-ink antialiased">
      <noscript>
        <style>{`.sea-rv{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <SeaNav />
      <main id="main">
        <SeaHero />
        <SeaFlow />
        <WaveDivider from={FOAM} to={WHITE} />
        <SeaLenses />
        <WaveDivider from={WHITE} to={FOAM} tint="#0f9ab3" />
        <SeaBento />
        <WaveDivider from={FOAM} to={WHITE} />
        <SeaPricing />
        <SeaCta />
      </main>
      <SeaFooter />
    </div>
  );
}
