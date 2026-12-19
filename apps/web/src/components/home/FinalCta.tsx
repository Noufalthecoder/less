import { EditorialHeadline } from "./brand/EditorialHeadline";
import { LessMark } from "./brand/LessMark";
import { PrimaryCta } from "./hero/HeroCtas";
import { Glow, Reveal } from "./motion";

/** Closing statement over a living lavender atmosphere. */
export function FinalCta() {
  return (
    <section id="start" className="relative isolate overflow-hidden py-28 md:py-40">
      {/* atmosphere */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#FCFBFF_0%,#F1ECFF_38%,#F6EEFF_70%,#FCFBFF_100%)]" />
      <div aria-hidden className="absolute inset-0 -z-10">
        <Glow className="top-[8%] left-[-8%] h-[70%] w-[55%]" color="rgba(185,162,255,0.55)" />
        <Glow className="top-[30%] right-[-10%] h-[70%] w-[50%]" color="rgba(245,182,230,0.45)" />
        <Glow className="bottom-[-20%] left-[30%] h-[60%] w-[45%]" color="rgba(255,231,214,0.8)" />
        <Glow className="top-[-10%] left-[45%] h-[45%] w-[30%]" color="rgba(220,238,255,0.85)" />
      </div>
      {/* faint grid, masked to the centre */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_60%_55%_at_50%_50%,black,transparent)] opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(124,58,237,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(124,58,237,0.07) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />
      {/* oversized mark, drifting off the edge */}
      <LessMark bare className="pointer-events-none absolute top-[48%] right-[-12rem] -z-10 hidden -translate-y-1/2 rotate-[14deg] text-[40rem] opacity-[0.16] md:block" />

      <div className="mx-auto max-w-[1320px] px-6 md:px-10">
        <Reveal y={10} className="mb-10 flex items-center gap-3 font-mono text-[11px] tracking-[0.18em] text-lx-violet uppercase md:mb-14">
          <span className="text-lx-lilac">(08)</span>
          <span aria-hidden className="h-px w-8 bg-lx-lilac/60" />
          Begin
        </Reveal>

        <EditorialHeadline
          className="text-[clamp(2.6rem,9vw,7.25rem)] leading-[0.92] font-semibold tracking-[-0.058em]"
          lines={[{ text: "Make every document" }, { text: "mean more.", className: "md:pl-[2.2em]" }]}
        />

        <div className="mt-12 grid gap-10 md:mt-16 md:grid-cols-12">
          <Reveal delay={0.2} className="md:col-span-6 md:col-start-5 lg:col-span-5 lg:col-start-6">
            <div className="flex gap-5">
              <span aria-hidden className="w-px shrink-0 bg-gradient-to-b from-lx-violet via-lx-lilac to-transparent" />
              <div>
                <p className="text-lg leading-relaxed text-lx-muted md:text-xl">
                  Bring your documents, audiences, and intelligence together in one living experience.
                </p>
                <div className="mt-9">
                  <PrimaryCta href="/documents">Start with LESS.</PrimaryCta>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
