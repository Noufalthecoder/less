import { ArrowRight, Upload } from "lucide-react";
import Link from "next/link";
import { HeroHeadline } from "./HeroHeadline";
import { HeroMock } from "./HeroMock";
import { Container, StatChip } from "./primitives";
import { Reveal } from "./Reveal";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx focus-visible:ring-offset-2";

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      <div className="lx-grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
      <Container className="relative grid gap-12 pt-16 pb-20 md:pt-24 md:pb-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-lx">One source · every audience</p>
          <HeroHeadline
            id="hero-heading"
            text="Turn every document into a conversation."
            accent={["conversation"]}
            className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl md:text-6xl"
          />
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Upload one proposal. Every reader gets their own path through it — and every answer comes back with the
            page it came from.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/demo"
              className={`${focus} inline-flex h-11 items-center justify-center gap-2 rounded-md bg-ink px-5 text-sm font-medium text-white transition-colors hover:bg-lx-strong`}
            >
              Try the live demo <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/documents"
              className={`${focus} inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-white px-5 text-sm font-medium text-ink transition-colors hover:border-ink`}
            >
              <Upload className="size-4" aria-hidden /> Upload a document
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-2" aria-label="At a glance">
            <li><StatChip k="In" v="PDF · DOCX · PPTX" /></li>
            <li><StatChip k="Out" v="one live link" /></li>
            <li><StatChip k="Runs" v="local models" /></li>
          </ul>
        </div>
        <Reveal delay={200}>
          <HeroMock />
        </Reveal>
      </Container>
    </section>
  );
}
