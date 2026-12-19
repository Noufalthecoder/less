import { Lock, Server } from "lucide-react";
import { MockFrame, Section } from "./primitives";
import { Reveal } from "./Reveal";

export const STACK = [
  { role: "Answers", model: "qwen2.5 · 7B", note: "Grounded chat with citations" },
  { role: "Translation", model: "gemma3 · 4B", note: "Multilingual reader answers" },
  { role: "Classification", model: "llama3.2 · 3B", note: "Friction & intent labelling" },
  { role: "Embeddings", model: "bge-m3", note: "Hierarchical retrieval" },
  { role: "Runtime", model: "Ollama", note: "Local model serving" },
  { role: "Storage", model: "Postgres + pgvector", note: "Documents, blocks, vectors" },
];

export function OpenSource() {
  return (
    <Section
      id="open-source"
      tone="paper"
      eyebrow="06 / Open source"
      title="Open source. Runs on your machine."
      lede="LESS. runs on open-weight models served locally. Your proposals, contracts and pricing stay on hardware you control."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Reveal>
          <MockFrame label="less.config · local stack">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-sm">
                <caption className="sr-only">Local models and services used by LESS.</caption>
                <thead className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-4 py-3 font-medium">Job</th>
                    <th scope="col" className="px-4 py-3 font-medium">Runs on</th>
                    <th scope="col" className="hidden px-4 py-3 font-medium sm:table-cell">Used for</th>
                  </tr>
                </thead>
                <tbody>
                  {STACK.map((s) => (
                    <tr key={s.role} className="border-b border-border last:border-0">
                      <th scope="row" className="px-4 py-3 font-medium text-ink">{s.role}</th>
                      <td className="px-4 py-3 font-mono text-xs text-lx">{s.model}</td>
                      <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">{s.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </MockFrame>
        </Reveal>
        <Reveal delay={120} className="flex flex-col gap-4">
          <div className="rounded-xl border border-ink bg-ink p-6 text-white">
            <Lock className="size-5" aria-hidden />
            <p className="mt-4 text-2xl font-semibold tracking-tight">No document leaves your infrastructure.</p>
            <p className="mt-2 text-sm text-white/75">
              Parsing, retrieval, answers and analytics all run on your own machines. No third-party AI API in the loop.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-6">
            <Server className="size-5 text-lx" aria-hidden />
            <p className="mt-4 text-base font-semibold text-ink">Privacy by design</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Reader signals are anonymous by default and treated as friction signals, not proof of confusion.
            </p>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
