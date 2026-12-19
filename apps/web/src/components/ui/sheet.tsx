"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

/** Modal sheet (used on mobile for the chat bottom sheet). */
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;

const sheetVariants = cva("fixed z-50 flex flex-col bg-background shadow-xl transition-transform", {
  variants: {
    side: {
      left: "inset-y-0 left-0 h-full w-full max-w-md border-r",
      right: "inset-y-0 right-0 h-full w-full max-w-md border-l",
      bottom: "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl border-t",
    },
  },
  defaultVariants: { side: "left" },
});

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof sheetVariants> {
  hideClose?: boolean;
}

export const SheetContent = React.forwardRef<React.ComponentRef<typeof DialogPrimitive.Content>, SheetContentProps>(
  ({ side, className, children, hideClose, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/30" />
      <DialogPrimitive.Content ref={ref} className={cn(sheetVariants({ side }), className)} {...props}>
        {children}
        {!hideClose && (
          <DialogPrimitive.Close
            className="absolute right-3 top-3 rounded-sm p-1 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Close"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
);
SheetContent.displayName = "SheetContent";

/** Non-modal docked panel (desktop chat panel). */
export function Panel({
  className,
  side = "left",
  ...props
}: React.HTMLAttributes<HTMLElement> & { side?: "left" | "right" }) {
  return (
    <aside
      className={cn("flex h-full flex-col bg-background", side === "left" ? "border-r" : "border-l", className)}
      {...props}
    />
  );
}
