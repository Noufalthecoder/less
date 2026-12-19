import { AppNav } from "@/components/shell/AppNav";

export default function DemoLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <AppNav />
      <div style={{ "--reader-h": "calc(100dvh - 3.5rem)" } as React.CSSProperties}>{children}</div>
    </>
  );
}
