import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Product button. `primary` = ink fill (default call to action), `accent` = orange-red fill
 * (use at most once per screen, e.g. Publish), `outline` = white with hairline, `ghost` = text.
 */
export const simButton = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lx-accent/40 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-lx-ink text-white hover:bg-lx-ink/90",
        accent: "bg-lx-accent text-white hover:bg-lx-accent-ink",
        outline: "border border-lx-line bg-white text-lx-ink hover:bg-lx-canvas",
        ghost: "text-lx-ink hover:bg-lx-canvas",
        subtle: "bg-lx-cream text-lx-ink hover:bg-lx-butter/60",
      },
      size: {
        sm: "h-8 px-2.5 text-[13px]",
        md: "h-9 px-3.5",
        lg: "h-10 px-4",
        icon: "size-8",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface SimButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof simButton> {
  asChild?: boolean;
}

export const SimButton = React.forwardRef<HTMLButtonElement, SimButtonProps>(
  ({ className, variant, size, asChild, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} className={cn(simButton({ variant, size }), className)} {...(asChild ? {} : { type: type ?? "button" })} {...props} />;
  },
);
SimButton.displayName = "SimButton";
