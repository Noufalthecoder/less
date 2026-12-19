import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Container } from "./primitives";
import { Reveal } from "./Reveal";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-heading" className="bg-ink py-24 text-white md:py-32">
      <Container>
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 id="cta-heading" className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl md:text-6xl">
            Less to read. More to decide.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">
            Open the sample proposal and ask it anything — or bring your own document.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/demo"
              className={`${focus} inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-6 text-sm font-medium text-ink hover:bg-lx-soft`}
            >
              Try the live demo <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/documents"
              className={`${focus} inline-flex h-11 items-center justify-center gap-2 rounded-md border border-white/30 px-6 text-sm font-medium text-white hover:border-white`}
            >
              Upload a document
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
