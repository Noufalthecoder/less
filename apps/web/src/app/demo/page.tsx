import { redirect } from "next/navigation";

/** The demo reader is the seed SRM Hospitals proposal. Keeps ?role= when present. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await searchParams;
  const r = Array.isArray(role) ? role[0] : role;
  redirect(r ? `/b/northwind?role=${encodeURIComponent(r)}` : "/b/northwind");
}
