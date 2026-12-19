import { Users } from "lucide-react";
import { roleById, TINT } from "@/components/home/roles";
import { cn } from "@/lib/utils";

/**
 * Stakeholder chip for a brochure (ZenoHosp: CEO / Product Manager / Developer). Same warm tints
 * as the landing page roles; without a role it reads "All stakeholders".
 */
export function StakeholderChip({ roleId, label, size = "sm", className }: { roleId?: string; label?: string; size?: "xs" | "sm"; className?: string }) {
  const r = roleId ? roleById(roleId) : undefined;
  const tint = TINT[r?.tint ?? "cream"];
  const Icon = r?.icon ?? Users;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full font-medium",
        size === "xs" ? "px-1.5 py-px text-[10.5px] leading-4" : "px-2 py-0.5 text-xs",
        tint.bg,
        tint.ink,
        className,
      )}
    >
      <Icon aria-hidden className={size === "xs" ? "size-3" : "size-3.5"} />
      {label ?? r?.title ?? "All stakeholders"}
    </span>
  );
}
