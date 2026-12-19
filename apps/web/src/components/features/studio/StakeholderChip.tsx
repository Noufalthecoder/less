import { RoleChip } from "@/components/sim/ui/RoleChip";

/** Brochure stakeholder chip: the shared RoleChip; without a role it reads "All stakeholders". */
export function StakeholderChip({ roleId, label, size = "sm", className }: { roleId?: string; label?: string; size?: "xs" | "sm"; className?: string }) {
  return <RoleChip role={roleId} label={label} size={size} className={className} />;
}
