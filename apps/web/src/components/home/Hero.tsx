import { EditorialHeadline } from "./brand/EditorialHeadline";
import { GhostCta, PrimaryCta } from "./hero/HeroCtas";
import { StakeholderNetwork } from "./hero/StakeholderNetwork";
import { Reveal } from "./motion";

/**
 * Hero: an asymmetric, magazine-set headline with a side note and a thin orange-red rule,
 * then the stakeholder intelligence network bleeding wide beneath it.
 */
export function Hero() {
  return (
    <section id="top" className="relative overflow-x-clip pt-28 pb-6 md:pt-36 md:pb-12">
      {/* warm wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-[radial-gradient(60%_55%_at_72%_8%,rgba(255,244,217,0.95),transparent_70%),radial-gradient(40%_40%_at_8%_30%,rgba(255,231,214,0.6),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-[1320px] px-6 md:px-10">
        <Reveal y={10} className="mb-8 flex items-center justify-between font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase md:mb-12">
          <span className="flex items-center gap-2.5">
            <span className="size-1.5 rounded-full bg-lx-accent" />
            Document intelligence
          </span>
          <span className="hidden sm:inline">(00) — One source, many readers</span>
        </Reveal>

        <div className="relative">
          <EditorialHeadline
            as="h1"
            inView={false}
            className="text-[11.2vw] md:text-[10.4vw] lg:text-[clamp(5rem,9.4vw,7.5rem)] leading-[0.9] font-semibold tracking-[-0.06em]"
            lines={[
              { text: "One source." },
              { text: "Every audience.", className: "md:pl-[0.9em] lg:pl-[1.35em]" },
              { text: "More clarity.", className: "md:pl-[2.1em] lg:pl-[3.1em]" },
            ]}
          />

          {/* side note, set beside the short first line */}
          <Reveal delay={0.7} className="mt-10 max-w-md md:mt-12 lg:absolute lg:top-[0.6rem] lg:right-0 lg:mt-0 lg:w-[20.5rem]">
            <div className="flex gap-5">
              <span aria-hidden className="w-px shrink-0 bg-gradient-to-b from-lx-accent via-lx-coral to-transparent" />
              <p className="text-[1.05rem] leading-relaxed text-lx-muted md:text-[1.075rem]">
                Turn static business documents into intelligent, interactive experiences tailored to every stakeholder{" "}
                <span className="text-lx-ink">— without changing a single fact.</span>
              </p>
            </div>
          </Reveal>

          {/* actions, tucked into the indent of the last line */}
          <Reveal
            delay={0.85}
            className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 lg:absolute lg:bottom-[0.35rem] lg:left-0 lg:mt-0 lg:w-[21rem] lg:flex-col lg:items-start"
          >
            <PrimaryCta href="/documents">Transform your document</PrimaryCta>
            <GhostCta href="/demo" className="lg:pl-1">Explore the platform</GhostCta>
          </Reveal>
        </div>
      </div>

      {/* the signature network, wider than the text column */}
      <div className="relative mx-auto mt-12 max-w-[1480px] px-4 sm:px-6 md:mt-10 lg:-mt-12 lg:px-10">
        <StakeholderNetwork />
        <div className="mx-auto mt-6 hidden max-w-[1320px] items-end justify-between px-2 md:px-10 font-mono text-[11px] tracking-[0.18em] text-lx-muted uppercase sm:flex lg:-mt-2">
          <span className="flex items-center gap-3">
            <span className="text-lx-accent-ink">IN</span> / one document
          </span>
          <span className="hidden text-lx-muted/80 lg:inline">Hover a stakeholder to see their view</span>
          <span className="flex items-center gap-3">
            <span className="text-lx-accent-ink">OUT</span> / every audience
          </span>
        </div>
      </div>
    </section>
  );
}
