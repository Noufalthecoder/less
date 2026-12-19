import { Cpu, Lock, ShieldCheck } from "lucide-react";
import { PageHeader, Pill, Section, Table, TBody, TD, TH, THead, TR } from "@/components/sim/ui";
import { WORKSPACE } from "@/lib/sim/seed";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
    <dt className="text-[13px] text-lx-muted">{label}</dt>
    <dd className="text-[13px] font-medium text-lx-ink">{children}</dd>
  </div>
);

/** Workspace settings: privacy-first defaults (blueprint §13, §19). Read-only in the simulation. */
export function SimSettings() {
  const p = WORKSPACE.privacy;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Settings" title="Workspace & privacy" description="Where your content is processed, which models run, and how long reader data is kept." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Section title="Models" description="All inference runs on your own infrastructure. No document content is sent to external AI APIs." badge={<Pill tone="success">Local</Pill>} flush>
          <Table>
            <THead>
              <TR>
                <TH>Task</TH>
                <TH>Model</TH>
                <TH>Runtime</TH>
              </TR>
            </THead>
            <TBody>
              {p.models.map((m) => (
                <TR key={m.task}>
                  <TD>{m.task}</TD>
                  <TD className="font-mono text-[12.5px]">{m.model}</TD>
                  <TD className="text-lx-muted">{m.runtime}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Section>

        <Section title="Reader data & retention">
          <dl className="divide-y divide-lx-line">
            <Row label="Reader tracking">{p.readerTracking === "pseudonymous" ? "Pseudonymous (role only)" : "Anonymous"}</Row>
            <Row label="Interaction events kept for">{p.eventRetentionDays} days</Row>
            <Row label="Raw voice audio">{p.rawAudioRetention ? "Stored" : "Never stored"}</Row>
            <Row label="Unresolved questions">Shared with the author, reader is told</Row>
            <Row label="Cross-customer caching">Disabled</Row>
          </dl>
        </Section>
      </div>

      <Section title="Workspace">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="flex gap-3">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-lx-muted" aria-hidden />
            <div>
              <p className="text-[13px] font-medium text-lx-ink">{WORKSPACE.name}</p>
              <p className="text-xs text-lx-muted">Plan: {WORKSPACE.plan}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Lock className="mt-0.5 size-4 shrink-0 text-lx-muted" aria-hidden />
            <div>
              <p className="text-[13px] font-medium text-lx-ink">Signed share links</p>
              <p className="text-xs text-lx-muted">Expiry and access set per brochure</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Cpu className="mt-0.5 size-4 shrink-0 text-lx-muted" aria-hidden />
            <div>
              <p className="text-[13px] font-medium text-lx-ink">Deployment</p>
              <p className="text-xs text-lx-muted">Local / private · hybrid available</p>
            </div>
          </div>
        </div>
        <div className="mt-5 border-t border-lx-line pt-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-lx-muted">Members</p>
          <ul className="flex flex-wrap gap-3">
            {WORKSPACE.members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-lg border border-lx-line px-2.5 py-1.5">
                <span aria-hidden className="grid size-6 place-items-center rounded-full bg-lx-cream text-[10px] font-semibold text-lx-ink">
                  {m.initials}
                </span>
                <span className="text-[13px] text-lx-ink">{m.name}</span>
                <span className="text-xs text-lx-muted">{m.title}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>
    </div>
  );
}
