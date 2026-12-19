import type { Metadata } from "next";
import { parseRoleParam } from "@/components/reader/personalize";
import { ShareReader } from "@/components/reader/ShareReader";
import { SimReader } from "@/components/reader/SimReader";
import { ZhReader } from "@/components/reader/ZhReader";
import { isSimToken, zhRoleForToken } from "@/lib/sim/reader-fixture";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const zh = zhRoleForToken(token);
  return { title: zh ? `ZenoHosp for the ${zh.label}` : "Proposal", robots: { index: false, follow: false } };
}

export default async function SharePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const zhRole = zhRoleForToken(token);
  if (zhRole) return <ZhReader role={zhRole} />;
  if (isSimToken(token)) {
    const role = query.role === "other" ? "other" : parseRoleParam(query.role);
    return <SimReader initialRole={role} />;
  }
  return <ShareReader token={token} />;
}
