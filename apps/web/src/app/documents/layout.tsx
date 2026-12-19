import { AppNav } from "@/components/shell/AppNav";

export default function DocumentsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-dvh bg-paper">
      <AppNav />
      {children}
    </div>
  );
}
