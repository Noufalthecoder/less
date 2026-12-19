import { ROLES, TINT } from "@/components/home/roles";
import { ROLE_LABEL } from "@/lib/sim/seed/stakeholders";
import type { StakeholderRoleId } from "@/lib/sim/types";
import { cn } from "@/lib/utils";

/** Role metadata (icon) and warm tint classes, shared with the landing page's ROLES (same ids). */
export function roleTint(role: StakeholderRoleId) {
  const r = ROLES.find((x) => x.id === role);
  return { role: r, tint: TINT[r?.tint ?? "cream"] };
}

/** Stakeholder chip with the role's warm tint (consistent with the landing page). */
export function RoleChip({
  role,
  size = "sm",
  showIcon = true,
  label,
  className,
}: {
  role: StakeholderRoleId;
  size?: "xs" | "sm";
  showIcon?: boolean;
  /** Override text (defaults to the role label, e.g. "CFO"). */
  label?: string;
  className?: string;
}) {
  const { role: r, tint } = roleTint(role);
  const Icon = r?.icon;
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
      {label ?? ROLE_LABEL[role]}
    </span>
  );
}
