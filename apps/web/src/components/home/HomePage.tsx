import { Architecture } from "@/components/landing/Architecture";
import { Hero } from "@/components/landing/Hero";
import { Product } from "@/components/landing/Product";
import { SeaCta, SeaFooter, SeaPricing } from "@/components/sea/Closing";
import { SeaLenses } from "@/components/sea/Lenses";
import { SeaNav } from "@/components/sea/Nav";
import { WaveDivider } from "@/components/sea/Waves";

const FOAM = "#f5fbfc";
const WHITE = "#ffffff";
const DEEP = "#0b3d5c";

/**
 * LESS. landing page — "sea" design: the isometric cube scenes (components/landing, re-skinned in sea colours via
 * `.sea-root` in globals.css) set on a light foam page, with a living wave surface at every section edge.
 * hero (cube cloud) → product (source block bursts into parts) → stakeholder lenses → under the surface (cube morph)
 * → pricing → call to action. No scroll pop-in; waves share one rAF loop and only update while on screen.
 */
export function HomePage() {
  return (
    <div className="sea-root min-h-dvh overflow-x-clip bg-sea-foam text-sea-ink antialiased">
      <SeaNav />
      <main id="main">
        <Hero />
        <WaveDivider from={FOAM} to={FOAM} />
        <Product />
        <WaveDivider from={FOAM} to={WHITE} />
        <SeaLenses />
        <Architecture />
        <WaveDivider from={DEEP} to={WHITE} tint="#3cc6d9" />
        <SeaPricing />
        <SeaCta />
      </main>
      <SeaFooter />
    </div>
  );
}
