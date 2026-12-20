"use client";

import { Building2, Check, Plus, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useMemo, useState } from "react";

import { Dialog } from "@/components/sim/ui/Dialog";
import { SimButton } from "@/components/sim/ui/Button";
import { roleTint } from "@/components/sim/ui/RoleChip";
import type { StakeholderRoleId } from "@/lib/sim/types";
import { useSimStore, useZhPendingUpdate } from "@/lib/sim/store";
import { BUYER } from "@/lib/sim/constants";
import { cleanClient, ZH_DOC_ID, ZH_PAGE_COUNT, ZH_ROLES, zhBrochureName, type ZhRoleId } from "@/lib/sim/zenohosp/constants";
import { ZH_UPDATE, ZH_UPDATE_CHUNKS } from "@/lib/sim/zenohosp/updates";
import { cn } from "@/lib/utils";

import { generatingHref, keywordsFor } from "./params";

const GenerateCtx = createContext<(() => void) | null>(null);

/** Mounts the ZenoHosp Generate dialog once per document; any child can open it with `useOpenGenerate()`. */
export function GenerateProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const openDialog = useMemo(
    () => () => {
      setSession((n) => n + 1); // fresh selection every time it opens
      setOpen(true);
    },
    [],
  );
  return (
    <GenerateCtx.Provider value={openDialog}>
      {children}
      <GenerateDialog key={session} open={open} onOpenChange={setOpen} />
    </GenerateCtx.Provider>
  );
}

export function useOpenGenerate(): (() => void) | null {
  return useContext(GenerateCtx);
}

/** Top-bar "Generate brochure" button that opens the dialog. */
export function GenerateButton() {
  const open = useOpenGenerate();
  return (
    <SimButton size="sm" variant="primary" onClick={() => open?.()}>
      <Sparkles aria-hidden /> <span className="hidden sm:inline">Generate brochure</span>
      <span className="sm:hidden">Generate</span>
    </SimButton>
  );
}

const ALL: ZhRoleId[] = ZH_ROLES.map((r) => r.id);
const TINT_KEY: Record<ZhRoleId, StakeholderRoleId> = { ceo: "ceo", pm: "pm", dev: "dev" as StakeholderRoleId, general: "ops" };

function GenerateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const update = useZhPendingUpdate();
  // The client is usually a hospital; a new version starts from the one already stored.
  // SRM Hospitals is filled in by default, so nobody has to type it for the demo.
  const storedClient = useSimStore((s) => s.zenohosp.generation?.client || BUYER);
  const [client, setClient] = useState(storedClient);
  const [clientTouched, setClientTouched] = useState(false);
  const clientName = cleanClient(client);
  const [roles, setRoles] = useState<ZhRoleId[]>(ALL);
  const [keywords, setKeywords] = useState<string[]>(() => keywordsFor(ALL));
  const [draft, setDraft] = useState("");

  const toggle = (id: ZhRoleId) => {
    const on = roles.includes(id);
    const next = on ? roles.filter((r) => r !== id) : ALL.filter((r) => r === id || roles.includes(r));
    setRoles(next);
    const role = ZH_ROLES.find((r) => r.id === id)!;
    if (on) {
      // Drop this role's suggestions unless another selected role also suggests them; keep custom keywords.
      const stillSuggested = new Set(keywordsFor(next));
      setKeywords((k) => k.filter((w) => !role.keywords.includes(w) || stillSuggested.has(w)));
    } else {
      setKeywords((k) => [...k, ...role.keywords.filter((w) => !k.includes(w))]);
    }
  };

  const addKeyword = () => {
    const w = draft.replace(/,/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
    if (w && !keywords.some((k) => k.toLowerCase() === w.toLowerCase())) setKeywords((k) => [...k, w]);
    setDraft("");
  };

  const n = roles.length;
  const ready = n > 0 && !!clientName;
  const summary = !clientName
    ? "Enter the client hospital"
    : n === 0
      ? "Choose at least one stakeholder"
      : `${zhBrochureName(clientName)} · ${n} brochure${n > 1 ? "s" : ""} · ${n > 1 ? "one per stakeholder" : `for the ${ZH_ROLES.find((r) => r.id === roles[0])!.label}`} · ${update ? `v2: v1 + ${ZH_UPDATE_CHUNKS.length} new passages` : `from ${ZH_PAGE_COUNT} pages`}`;

  const submit = () => {
    if (!ready) {
      setClientTouched(true);
      return;
    }
    onOpenChange(false);
    router.push(generatingHref({ doc: ZH_DOC_ID, roles, keywords, update, client: clientName }));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={update ? "Generate v2 with the product update" : "Generate stakeholder brochures"}
      description={
        update
          ? `LESS. keeps each brochure’s v1 pages and adds what’s new from the ${ZH_UPDATE.label}. Saved as v2; v1 stays as it is.`
          : "LESS. writes one interactive brochure per reader from the 17-page ZenoHosp brochure. Every claim links back to its page."
      }
      footer={
        <>
          <p className="mr-auto text-[12.5px] text-lx-muted" aria-live="polite">
            {summary}
          </p>
          <SimButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </SimButton>
          <SimButton variant="accent" onClick={submit} disabled={!ready}>
            <Sparkles aria-hidden /> {update ? `Generate v2${n > 1 ? ` · ${n} brochures` : ""}` : n > 1 ? `Generate ${n} brochures` : "Generate brochure"}
          </SimButton>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-6"
      >
        <div>
          <label htmlFor="zh-client" className="text-[13.5px] font-semibold text-lx-ink">
            Client
          </label>
          <p className="mt-0.5 text-[12.5px] text-lx-muted">The hospital you are pitching to. Saved as {zhBrochureName(clientName || "<client>")}.</p>
          <div
            className={cn(
              "mt-3 flex h-10 items-center gap-2 rounded-xl border bg-white px-3 focus-within:ring-2 focus-within:ring-lx-accent/40",
              clientTouched && !clientName ? "border-red-300" : "border-lx-line",
            )}
          >
            <Building2 className="size-4 shrink-0 text-lx-muted" aria-hidden />
            <input
              id="zh-client"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              onBlur={() => setClientTouched(true)}
              placeholder="e.g. SRM Hospitals"
              autoComplete="organization"
              autoFocus
              required
              maxLength={80}
              aria-invalid={clientTouched && !clientName}
              aria-describedby={clientTouched && !clientName ? "zh-client-error" : undefined}
              className="h-full w-full min-w-0 bg-transparent text-[14px] text-lx-ink placeholder:text-lx-muted/70 focus:outline-none"
              data-testid="generate-client"
            />
          </div>
          {clientTouched && !clientName && (
            <p id="zh-client-error" className="mt-1.5 text-[12px] text-red-600">
              Enter the client&apos;s name to generate.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="text-[13.5px] font-semibold text-lx-ink">Who is this for?</legend>
          <p className="mt-0.5 text-[12.5px] text-lx-muted">Each stakeholder gets their own brochure, in the order they read.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {ZH_ROLES.map((r) => {
              const on = roles.includes(r.id);
              const { role: meta, tint } = roleTint(TINT_KEY[r.id]);
              const Icon = meta?.icon;
              return (
                <button
                  key={r.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(r.id)}
                  className={cn(
                    "relative flex items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40 sm:flex-col sm:gap-2",
                    on ? "border-lx-ink/70 bg-white" : "border-lx-line bg-lx-canvas/60 hover:bg-white [&>span:not(:first-child)]:opacity-70",
                  )}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tint.bg, tint.ink)} aria-hidden>
                    {Icon && <Icon className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1 sm:pr-0">
                    <span className="block text-[14px] font-semibold text-lx-ink">{r.label}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-lx-muted sm:mt-1">{r.lens}</span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-md border sm:absolute sm:top-3 sm:right-3",
                      on ? "border-lx-ink bg-lx-ink text-white" : "border-lx-line bg-white text-transparent",
                    )}
                  >
                    <Check className="size-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-[13.5px] font-semibold text-lx-ink">Keywords to emphasise</legend>
          <p className="mt-0.5 text-[12.5px] text-lx-muted">Suggested from each stakeholder. Remove any, or add your own.</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-lx-line bg-white p-2.5">
            {keywords.map((k) => (
              <span key={k} className="inline-flex h-7 items-center gap-1 rounded-full bg-lx-cream pr-1 pl-2.5 text-[12.5px] font-medium text-lx-ink">
                {k}
                <button
                  type="button"
                  onClick={() => setKeywords((all) => all.filter((x) => x !== k))}
                  aria-label={`Remove ${k}`}
                  className="grid size-5 place-items-center rounded-full text-lx-muted hover:bg-white hover:text-lx-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            ))}
            <label className="flex min-w-[160px] flex-1 items-center gap-1.5 pl-1">
              <Plus className="size-3.5 shrink-0 text-lx-muted" aria-hidden />
              <span className="sr-only">Add a keyword</span>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addKeyword();
                  } else if (e.key === "Backspace" && !draft && keywords.length) {
                    setKeywords((k) => k.slice(0, -1));
                  }
                }}
                onBlur={() => draft.trim() && addKeyword()}
                placeholder="Add a keyword, press Enter"
                className="h-7 w-full min-w-0 bg-transparent text-[13px] text-lx-ink placeholder:text-lx-muted/70 focus:outline-none"
              />
            </label>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
