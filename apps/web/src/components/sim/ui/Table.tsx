import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Table styles for data lists. Wrap in <Section flush> for edge-to-edge tables.
 *
 *   <Table><THead><TR><TH>Page</TH><TH align="right">Views</TH></TR></THead>
 *     <TBody><TR><TD>Pricing</TD><TD align="right" numeric>12</TD></TR></TBody></Table>
 */
export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full border-collapse text-left text-sm", className)} {...props} />
    </div>
  );
}

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("bg-lx-canvas/70", className)} {...props} />;
}

export function TBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("[&>tr:last-child]:border-0", className)} {...props} />;
}

export function TR({ className, interactive, ...props }: React.HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return <tr className={cn("border-b border-lx-line", interactive && "cursor-pointer transition-colors hover:bg-lx-canvas/60", className)} {...props} />;
}

type Align = "left" | "right" | "center";
const alignCls = (a?: Align) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");

export function TH({ className, align, ...props }: Omit<React.ThHTMLAttributes<HTMLTableCellElement>, "align"> & { align?: Align }) {
  return (
    <th
      scope="col"
      className={cn("whitespace-nowrap px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-lx-muted first:pl-5 last:pr-5", alignCls(align), className)}
      {...props}
    />
  );
}

export function TD({ className, align, numeric, ...props }: Omit<React.TdHTMLAttributes<HTMLTableCellElement>, "align"> & { align?: Align; numeric?: boolean }) {
  return <td className={cn("px-4 py-3 align-top text-lx-ink first:pl-5 last:pr-5", numeric && "tabular-nums", alignCls(align), className)} {...props} />;
}
