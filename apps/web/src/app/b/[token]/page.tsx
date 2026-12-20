import type { Metadata } from "next";
import { parseRoleParam } from "@/components/reader/personalize";
import { ShareReader } from "@/components/reader/ShareReader";
import { SimReader } from "@/components/reader/SimReader";
import { ZhCommonReader } from "@/components/reader/ZhCommonReader";
import { ZhReader } from "@/components/reader/ZhReader";
import { ZH_COMMON_TOKEN } from "@/lib/sim/zenohosp/constants";
import { isSimToken, zhRoleForToken } from "@/lib/sim/reader-fixture";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const zh = zhRoleForToken(token);
  const title = token === ZH_COMMON_TOKEN ? "ZenoHosp" : zh ? (zh.id === "general" ? "ZenoHosp — General brochure" : `ZenoHosp for the ${zh.label}`) : "Proposal";
  return { title, robots: { index: false, follow: false } };
}

export default async function SharePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  if (token === ZH_COMMON_TOKEN) return <ZhCommonReader />;
  const zhRole = zhRoleForToken(token);
  if (zhRole) return <ZhReader role={zhRole} preview={query.preview === "1"} />;
  if (isSimToken(token)) {
    const role = query.role === "other" ? "other" : parseRoleParam(query.role);
    return <SimReader initialRole={role} />;
  }
  return <ShareReader token={token} />;
}
