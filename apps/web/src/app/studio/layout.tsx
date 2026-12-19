import { AppNav } from "@/components/shell/AppNav";

export default function StudioLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <AppNav />
      {children}
    </>
  );
}
