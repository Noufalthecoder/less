import { EditorialHeadline } from "./brand/EditorialHeadline";
import { LessMark } from "./brand/LessMark";
import { PrimaryCta } from "./hero/HeroCtas";
import { Glow, Reveal } from "./motion";

/** Closing statement on a solid orange-red panel, inset from the page edges. */
export function FinalCta() {
  return (
    <section id="start" className="relative px-3 py-16 sm:px-5 md:px-8 md:py-24">
      <div className="relative isolate mx-auto max-w-[1440px] overflow-hidden rounded-[1.75rem] bg-lx-accent text-white shadow-[0_50px_100px_-60px_rgba(150,40,10,0.7)] md:rounded-[2.75rem]">
        {/* restrained warmth: a brighter bloom top-right, red depth bottom-left, a hint of butter light */}
        <div aria-hidden className="absolute inset-0 -z-10">
          <Glow className="top-[-30%] right-[-10%] h-[90%] w-[60%]" color="rgba(255,106,61,0.9)" />
          <Glow className="bottom-[-40%] left-[-15%] h-[90%] w-[60%]" color="rgba(215,38,30,0.55)" />
          <Glow className="top-[10%] left-[35%] h-[40%] w-[30%]" color="rgba(255,233,168,0.18)" />
        </div>
        {/* faint grid, masked to the centre */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-70 [mask-image:radial-gradient(ellipse_70%_60%_at_40%_45%,black,transparent)]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
        {/* oversized mark, drifting off the edge */}
        <LessMark
          bare
          className="pointer-events-none absolute top-[50%] right-[-11rem] -z-10 hidden -translate-y-1/2 rotate-[14deg] text-[36rem] opacity-[0.14] mix-blend-screen md:block"
        />

        <div className="px-6 py-14 sm:px-10 sm:py-16 md:px-14 md:py-24 lg:px-20 lg:py-28">
          <Reveal y={10} className="mb-9 flex items-center gap-3 font-mono text-xs font-semibold tracking-[0.18em] text-white uppercase md:mb-12">
            <span>(08)</span>
            <span aria-hidden className="h-px w-8 bg-white/60" />
            Begin
          </Reveal>

          <EditorialHeadline
            className="text-[clamp(1.7rem,7.4vw,7rem)] leading-[0.94] font-semibold tracking-[-0.055em] text-white"
            dotClassName="text-lx-butter"
            lines={[{ text: "Make every document" }, { text: "mean more.", className: "md:pl-[2.2em]" }]}
          />

          <div className="mt-10 grid gap-10 md:mt-14 md:grid-cols-12">
            <Reveal delay={0.2} className="md:col-span-7 md:col-start-5 lg:col-span-5 lg:col-start-6">
              <div className="flex gap-5">
                <span aria-hidden className="w-px shrink-0 bg-gradient-to-b from-white via-lx-butter/70 to-transparent" />
                <div>
                  <p className="text-lg leading-relaxed font-medium text-white md:text-xl">
                    Bring your documents, audiences, and intelligence together in one living experience.
                  </p>
                  <div className="mt-8 md:mt-9">
                    <PrimaryCta href="/documents" variant="light">
                      Start with LESS.
                    </PrimaryCta>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
