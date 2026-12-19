import { Users } from "lucide-react";
import { ROLES, TINT } from "@/components/home/roles";
import { ROLE_LABEL } from "@/lib/sim/seed/stakeholders";
import type { StakeholderRoleId } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

/** Any role id known to the product: the six proposal stakeholders or a landing role (e.g. "dev"). */
export type RoleChipRole = StakeholderRoleId | (string & {});

/** Role metadata (icon) and warm tint classes, shared with the landing page's ROLES (same ids). */
export function roleTint(role: RoleChipRole | undefined) {
  const r = role ? ROLES.find((x) => x.id === role) : undefined;
  return { role: r, tint: TINT[r?.tint ?? "cream"] };
}

/**
 * The one stakeholder chip of the product, with the role's warm tint (consistent with the landing
 * page). Without a role it reads "All stakeholders".
 */
export function RoleChip({
  role,
  size = "sm",
  showIcon = true,
  label,
  className,
}: {
  role?: RoleChipRole;
  size?: "xs" | "sm";
  showIcon?: boolean;
  /** Override text (defaults to the role label, e.g. "CFO"). */
  label?: string;
  className?: string;
}) {
  const { role: r, tint } = roleTint(role);
  const Icon = r?.icon ?? (role ? undefined : Users);
  const text = label ?? (role ? (ROLE_LABEL[role as StakeholderRoleId] ?? r?.title ?? role) : "All stakeholders");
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
      {showIcon && Icon && <Icon aria-hidden className={size === "xs" ? "size-3" : "size-3.5"} />}
      {text}
    </span>
  );
}
