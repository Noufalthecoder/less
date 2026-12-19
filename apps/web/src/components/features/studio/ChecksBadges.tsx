import { Check, X } from "lucide-react";
import type { RewriteChecks } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Row {
  key: string;
  ok: boolean;
  okLabel: string;
  badLabel: string;
}

/** Deterministic preservation checks after an AI edit (✓ numbers preserved / ✗ changed "₹1,20,000"). */
export function ChecksBadges({ checks, className }: { checks: RewriteChecks; className?: string }) {
  const rows: Row[] = [
    { key: "numbers", ok: checks.numbers_preserved, okLabel: "Numbers preserved", badLabel: "Numbers changed" },
    { key: "currency", ok: checks.currency_preserved, okLabel: "Currency preserved", badLabel: "Currency changed" },
    { key: "dates", ok: checks.dates_preserved, okLabel: "Dates preserved", badLabel: "Dates changed" },
  ];
  if (checks.commitments_preserved !== undefined)
    rows.push({ key: "commitments", ok: checks.commitments_preserved, okLabel: "Commitments kept", badLabel: "Commitment wording changed" });

  return (
    <div className={cn("space-y-2", className)}>
      <ul className="flex flex-wrap gap-1.5" aria-label="Validation checks">
        {rows.map((r) => (
          <li
            key={r.key}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-medium",
              r.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-[#f5c2b8] bg-[#fff1ee] text-[#9c2a12]",
            )}
          >
            {r.ok ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
            {r.ok ? r.okLabel : r.badLabel}
          </li>
        ))}
      </ul>
      {(checks.missing.length > 0 || checks.added.length > 0) && (
        <dl className="space-y-1 rounded-md border border-[#f5c2b8] bg-[#fff7f5] px-3 py-2 text-[12px] leading-5 text-[#7a2410]">
          {checks.missing.length > 0 && (
            <div className="flex flex-wrap gap-x-1.5">
              <dt className="font-semibold">Missing or changed:</dt>
              <dd className="flex flex-wrap gap-1">
                {checks.missing.map((m) => (
                  <code key={m} className="rounded bg-white px-1 font-mono text-[11.5px] ring-1 ring-[#f5c2b8]">
                    {m}
                  </code>
                ))}
              </dd>
            </div>
          )}
          {checks.added.length > 0 && (
            <div className="flex flex-wrap gap-x-1.5">
              <dt className="font-semibold">Not in the original:</dt>
              <dd className="flex flex-wrap gap-1">
                {checks.added.map((m) => (
                  <code key={m} className="rounded bg-white px-1 font-mono text-[11.5px] ring-1 ring-[#f5c2b8]">
                    {m}
                  </code>
                ))}
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}
