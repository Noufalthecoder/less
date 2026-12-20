"use client";

import * as React from "react";
import { encodeQr, qrPath } from "../lib/qr";

/** Scannable QR code (own encoder, byte mode / level M) rendered as crisp SVG. */
export function QrCode({ value, size = 168, label, className }: { value: string; size?: number; label: string; className?: string }) {
  const { path, n } = React.useMemo(() => {
    const m = encodeQr(value);
    return { path: qrPath(m, 4), n: m.length + 8 };
  }, [value]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${n} ${n}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill="#151823" />
    </svg>
  );
}

/** SVG markup for download. */
export function qrSvgMarkup(value: string, px = 512): string {
  const m = encodeQr(value);
  const n = m.length + 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${qrPath(m, 4)}" fill="#151823"/></svg>`;
}
