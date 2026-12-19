import { AlertCircle, Loader2 } from "lucide-react";

export function LoadingScreen({ label = "Loading…" }: { label?: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground" aria-busy="true">
      <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> {label}
    </main>
  );
}

export function ErrorScreen({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center" role="alert">
      <AlertCircle className="size-6 text-destructive" aria-hidden />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </main>
  );
}
