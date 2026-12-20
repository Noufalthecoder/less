import { Access, LandingFooter } from "@/components/landing/Access";
import { Architecture } from "@/components/landing/Architecture";
import { AskContent } from "@/components/landing/AskContent";
import { Demo } from "@/components/landing/Demo";
import { Evidence } from "@/components/landing/Evidence";
import { Furrow } from "@/components/landing/Furrow";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Nav } from "@/components/landing/Nav";
import { Preloader } from "@/components/landing/Preloader";
import { PricingTeaser } from "@/components/landing/PricingTeaser";
import { Problem } from "@/components/landing/Problem";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { Product } from "@/components/landing/Product";
import { Versions } from "@/components/landing/Versions";

/**
 * LESS. landing page (editorial, neutral). Flow follows the landing blueprint:
 * hero → problem → product → how it works → stakeholder demo → Furrow AI → ask → versions → evidence →
 * architecture → pricing → request access.
 */
export function HomePage() {
  return (
    <div className="lp-root min-h-dvh overflow-x-clip bg-lp-canvas text-lp-ink antialiased">
      <Preloader />
      <SmoothScroll />
      <Nav />
      <main id="main">
        <Hero />
        <Problem />
        <Product />
        <HowItWorks />
        <Demo />
        <Furrow />
        <AskContent />
        <Versions />
        <Evidence />
        <Architecture />
        <PricingTeaser />
        <Access />
      </main>
      <LandingFooter />
    </div>
  );
}
