import { ArrowDown, ArrowRight, RotateCcw } from "lucide-react";
import { Section } from "./primitives";
import { Reveal } from "./Reveal";

export const FLOW = [
  { verb: "Connect", name: "Upload", detail: "PDF, DOCX, PPTX" },
  { verb: "Understand", name: "LESS Intelligence", detail: "Evidence, stakeholders, gaps" },
  { verb: "Create", name: "LESS Studio", detail: "Generate, edit, approve" },
  { verb: "Publish", name: "One live link", detail: "Role-based entry paths" },
  { verb: "Interact", name: "Reader experience", detail: "Click-to-ask, cited answers" },
  { verb: "Improve", name: "Furrow", detail: "Friction → suggested rewrites" },
];

export function FlowDiagram() {
  return (
    <Section
      id="flow"
      eyebrow="03 / The loop"
      title="Not a pipeline. A loop."
      lede="Most tools stop at publish. LESS. keeps going: what readers ask, and where they stall, flows back into the Studio as the next version."
    >
      <Reveal>
        <div role="group" aria-label="LESS. product flow">
          <ol className="grid gap-0 md:grid-cols-6 md:gap-3">
            {FLOW.map((s, i) => (
              <li key={s.verb} className="flex flex-col items-stretch md:flex-row md:items-center">
                <div
                  className={
                    "flex-1 rounded-xl border bg-white p-4 " +
                    (s.verb === "Improve" || s.verb === "Create" ? "border-lx" : "border-border")
                  }
                >
                  <p className="font-mono text-[10px] uppercase tracking-wider text-lx">
                    {String(i + 1).padStart(2, "0")} · {s.verb}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">{s.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{s.detail}</p>
                </div>
                {i < FLOW.length - 1 && (
                  <span className="flex justify-center py-1.5 text-muted-foreground md:hidden" aria-hidden>
                    <ArrowDown className="size-4" />
                  </span>
                )}
                {i < FLOW.length - 1 && (
                  <span className="-mr-3 hidden w-3 justify-center text-muted-foreground md:flex" aria-hidden>
                    <ArrowRight className="size-3" />
                  </span>
                )}
              </li>
            ))}
          </ol>

          {/* Return path: Improve → Studio */}
          <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-dashed border-lx bg-lx-soft/50 px-4 py-2 text-xs font-medium text-lx-strong md:hidden">
            <RotateCcw className="size-3.5" aria-hidden /> Furrow feeds the next version back into LESS Studio
          </div>
          <div className="relative mt-0 hidden h-10 md:grid md:grid-cols-6 md:gap-3">
            <div className="col-start-3 col-end-7 mx-[calc(50%/4)] flex items-end">
              <div className="relative h-8 w-full rounded-b-xl border-x border-b border-dashed border-lx">
                <span className="absolute -bottom-2.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 bg-white px-2 text-xs font-medium text-lx-strong">
                  <RotateCcw className="size-3.5" aria-hidden /> back to Studio
                </span>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}
