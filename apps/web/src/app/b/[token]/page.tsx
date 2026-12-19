import type { Metadata } from "next";
import { parseRoleParam } from "@/components/reader/personalize";
import { ShareReader } from "@/components/reader/ShareReader";
import { SimReader } from "@/components/reader/SimReader";
import { isSimToken } from "@/lib/sim/reader-fixture";

export const metadata: Metadata = {
  title: "Proposal",
  robots: { index: false, follow: false },
};

export default async function SharePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  if (isSimToken(token)) {
    const role = query.role === "other" ? "other" : parseRoleParam(query.role);
    return <SimReader initialRole={role} />;
  }
  return <ShareReader token={token} />;
}
