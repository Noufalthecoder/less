"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ReaderPreferences {
  role?: string;
  priorities: string[];
  language: string;
}

interface Props {
  title: string;
  roles: string[];
  priorities: string[];
  languages: Language[];
  busy?: boolean;
  onContinue: (prefs: ReaderPreferences) => void;
}

function Chip({ selected, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
        selected ? "border-brand bg-brand text-white" : "hover:bg-accent",
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function ReaderOnboarding({ title, roles, priorities, languages, busy, onContinue }: Props) {
  const [role, setRole] = React.useState<string | undefined>();
  const [picked, setPicked] = React.useState<string[]>([]);
  const [language, setLanguage] = React.useState(languages[0]?.code ?? "en");
  const titleId = React.useId();

  const toggle = (p: string) => setPicked((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]));

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl items-center px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <p className="text-xs font-medium uppercase tracking-wider text-brand">Interactive proposal</p>
          <CardTitle id={titleId} className="text-2xl leading-tight">
            {title}
          </CardTitle>
          <CardDescription>Tell us a little about you so we can highlight what matters. You can skip this.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {roles.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">What best describes your role?</legend>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => (
                  <Chip key={r} selected={role === r} onClick={() => setRole(role === r ? undefined : r)}>
                    {r}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          {priorities.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">What matters most? (pick any)</legend>
              <div className="flex flex-wrap gap-2">
                {priorities.map((p) => (
                  <Chip key={p} selected={picked.includes(p)} onClick={() => toggle(p)}>
                    {p}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <div>
            <label htmlFor="reader-language" className="mb-2 block text-sm font-medium">
              Language
            </label>
            <select
              id="reader-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-9 w-full max-w-xs rounded-md border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-muted-foreground">
            We record which sections you view and the questions you ask to help the author improve this document.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="brand" disabled={busy} onClick={() => onContinue({ role, priorities: picked, language })}>
              Continue
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => onContinue({ priorities: [], language })}>
              Skip
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
