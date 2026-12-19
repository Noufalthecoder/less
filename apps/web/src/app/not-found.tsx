import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">The link may have expired or been mistyped.</p>
      <Link href="/" className="text-sm underline underline-offset-4">
        Go home
      </Link>
    </main>
  );
}
