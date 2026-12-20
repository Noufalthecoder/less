/** Shared in-page anchors (Navbar + Footer). Section ids are owned by the section components. */
export const NAV_LINKS = [
  { label: "Product", href: "#understand" },
  { label: "Intelligence", href: "#personalize" },
  { label: "Studio", href: "#studio" },
  { label: "Furrow AI", href: "#furrow" },
  { label: "Use Cases", href: "#experience" },
] as const;

/** Smooth-scroll to an in-page anchor, leaving room for the floating navbar. */
export function scrollToHash(href: string, reduce: boolean): boolean {
  if (!href.startsWith("#")) return false;
  const el = document.getElementById(href.slice(1));
  if (!el) return false;
  const top = el.getBoundingClientRect().top + window.scrollY - 88;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  history.replaceState(null, "", href);
  return true;
}
