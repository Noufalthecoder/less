import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteNav } from "@/components/shell/SiteNav";
import { Audiences } from "./Audiences";
import { Evidence } from "./Evidence";
import { FinalCta } from "./FinalCta";
import { FlowDiagram } from "./FlowDiagram";
import { Furrow } from "./Furrow";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { OpenSource } from "./OpenSource";
import { StakeholderViews } from "./StakeholderViews";

export function LandingPage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="main" className="bg-white">
        <Hero />
        <Audiences />
        <Evidence />
        <FlowDiagram />
        <Furrow />
        <StakeholderViews />
        <OpenSource />
        <HowItWorks />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
