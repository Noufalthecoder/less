"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

// ------------------------------------------------------------------ button

export const btn = cva(
  "inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-lx-ink text-white hover:bg-lx-ink/90",
        accent: "bg-lx-accent-ink text-white hover:bg-[#a8320f]",
        outline: "border border-lx-line bg-white text-lx-ink hover:border-[#e6d6b8] hover:bg-lx-canvas",
        ghost: "text-lx-ink hover:bg-lx-cream/70",
        danger: "border border-[#f5c2b8] bg-white text-[#9c2a12] hover:bg-[#fff1ee]",
        subtle: "bg-lx-cream/70 text-lx-ink hover:bg-lx-cream",
      },
      size: {
        sm: "h-7 px-2.5",
        md: "h-8 px-3",
        lg: "h-10 px-4 text-sm",
        icon: "size-7 p-0",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface BtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof btn> {}

export const Btn = React.forwardRef<HTMLButtonElement, BtnProps>(({ className, variant, size, type, ...props }, ref) => (
  <button ref={ref} type={type ?? "button"} className={cn(btn({ variant, size }), className)} {...props} />
));
Btn.displayName = "Btn";

// ------------------------------------------------------------------ tabs

export function Tabs<T extends string>({
  value,
  onChange,
  items,
  label,
  className,
  idBase,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: React.ReactNode; badge?: React.ReactNode }[];
  label: string;
  className?: string;
  idBase: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 border-b border-lx-line px-2", className)}>
      {items.map((it, i) => {
        const selected = it.value === value;
        return (
          <button
            key={it.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${idBase}-tab-${it.value}`}
            aria-selected={selected}
            aria-controls={`${idBase}-panel-${it.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(it.value)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const next = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
              onChange(items[next]!.value);
              refs.current[next]?.focus();
            }}
            className={cn(
              "relative -mb-px inline-flex h-10 items-center gap-1.5 border-b-2 px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:bg-lx-cream/60",
              selected ? "border-lx-accent-ink text-lx-ink" : "border-transparent text-lx-muted hover:text-lx-ink",
            )}
          >
            {it.label}
            {it.badge}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idBase, value, children, className }: { idBase: string; value: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={`${idBase}-panel-${value}`} aria-labelledby={`${idBase}-tab-${value}`} className={className}>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ switch

export function Switch({
  checked,
  onChange,
  label,
  description,
  id,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  id: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-[13.5px] font-medium text-lx-ink">
          {label}
        </label>
        {description && (
          <p id={`${id}-desc`} className="mt-0.5 text-[12.5px] leading-5 text-lx-muted">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent-ink/40 focus-visible:ring-offset-2 disabled:opacity-50",
          checked ? "bg-lx-ink" : "bg-[#e4dccb]",
        )}
      >
        <span className={cn("inline-block size-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ confirm dialog

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  confirmVariant = "accent",
  onConfirm,
  confirmDisabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  children?: React.ReactNode;
  confirmLabel: string;
  confirmVariant?: BtnProps["variant"];
  onConfirm: () => void;
  confirmDisabled?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lx-ink/25 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-lx-line bg-white p-5 shadow-[0_24px_60px_-20px_rgba(30,25,20,0.35)] focus:outline-none">
          <DialogPrimitive.Title className="text-[15px] font-semibold text-lx-ink">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1.5 text-[13px] leading-5 text-lx-muted">{description}</DialogPrimitive.Description>
          {children && <div className="mt-4">{children}</div>}
          <div className="mt-5 flex justify-end gap-2">
            <DialogPrimitive.Close asChild>
              <Btn variant="outline">Cancel</Btn>
            </DialogPrimitive.Close>
            <Btn
              variant={confirmVariant}
              disabled={confirmDisabled}
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </Btn>
          </div>
          <DialogPrimitive.Close className="absolute right-3 top-3 rounded p-1 text-lx-muted hover:bg-lx-cream/60 hover:text-lx-ink" aria-label="Close">
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// ------------------------------------------------------------------ misc

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-lx-line bg-white px-1 font-mono text-[10.5px] text-lx-muted">{children}</kbd>;
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h3 className={cn("text-[11px] font-semibold uppercase tracking-[0.08em] text-lx-muted", className)}>{children}</h3>;
}
