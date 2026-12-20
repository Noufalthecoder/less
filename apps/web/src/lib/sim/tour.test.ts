import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { TOUR_STEPS } from "./tour";

const APP = join(__dirname, "../../app");

/** Resolve a URL path to an App Router page file (literal segment, else a [param] dir). */
function routeExists(url: string): boolean {
  const segs = url.split("?")[0]!.split("/").filter(Boolean);
  let dir = APP;
  for (const seg of segs) {
    if (existsSync(join(dir, seg))) {
      dir = join(dir, seg);
      continue;
    }
    const dyn = readdirSync(dir, { withFileTypes: true }).find((d) => d.isDirectory() && /^\[[^.\]]+\]$/.test(d.name));
    if (!dyn) return false;
    dir = join(dir, dyn.name);
  }
  return ["page.tsx", "page.ts"].some((f) => existsSync(join(dir, f)));
}

describe("pitch tour", () => {
  it("has 9 steps with unique ids", () => {
    expect(TOUR_STEPS).toHaveLength(9);
    expect(new Set(TOUR_STEPS.map((s) => s.id)).size).toBe(9);
  });

  it("uses the merged Furrow AI Analysis tab, not the old Intelligence / Friction routes", () => {
    for (const s of TOUR_STEPS) expect(s.route).not.toMatch(/\/(intelligence|friction)(\?|$)/);
    expect(TOUR_STEPS.some((s) => /\/furrow(\?|$)/.test(s.route))).toBe(true);
  });

  it.each(TOUR_STEPS.map((s) => [s.id, s.route]))("step %s route %s exists as a page", (_id, route) => {
    expect(routeExists(route)).toBe(true);
  });
});
