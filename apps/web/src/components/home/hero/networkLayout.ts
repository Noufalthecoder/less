/**
 * Hand-tuned, deliberately irregular coordinates for the stakeholder network.
 * Units are SVG user units inside a fixed-aspect stage (desktop 1000×600, mobile 1000×1320);
 * HTML nodes are positioned with the same numbers as percentages, so everything scales together.
 */

export type NodeSize = "lg" | "md" | "sm";
/** Horizontal direction the panel extends in, optionally opening above the node. */
export type PanelSide = "left" | "right" | "above-right";

export interface NodePlacement {
  id: string;
  x: number;
  y: number;
  size: NodeSize;
  /** Curvature of the link from the document (signed, in user units). */
  bend: number;
  /** Parallax depth multiplier. */
  depth: number;
  /** Float loop duration (s) and phase offset (s). */
  float: [number, number];
  /** Which side of the node the context panel opens on (desktop). */
  side: PanelSide;
}

export interface StageLayout {
  w: number;
  h: number;
  doc: { x: number; y: number };
  nodes: NodePlacement[];
  /** Faint secondary links between stakeholders. */
  web: [string, string, number][];
}

export const DESKTOP: StageLayout = {
  w: 1000,
  h: 600,
  doc: { x: 512, y: 300 },
  nodes: [
    { id: "ceo", x: 268, y: 92, size: "lg", bend: -70, depth: 1.2, float: [7.2, 0], side: "left" },
    { id: "cto", x: 742, y: 70, size: "md", bend: 60, depth: 0.8, float: [8.4, 1.3], side: "right" },
    { id: "cfo", x: 866, y: 232, size: "lg", bend: -40, depth: 1.1, float: [6.6, 2.1], side: "left" },
    { id: "dev", x: 912, y: 416, size: "sm", bend: 55, depth: 0.6, float: [9.1, 0.7], side: "left" },
    { id: "pm", x: 160, y: 300, size: "md", bend: 50, depth: 1.0, float: [7.8, 3.2], side: "left" },
    { id: "ops", x: 312, y: 506, size: "sm", bend: -45, depth: 0.7, float: [8.8, 1.8], side: "left" },
    { id: "legal", x: 548, y: 560, size: "sm", bend: 70, depth: 0.9, float: [7.4, 2.6], side: "above-right" },
    { id: "procurement", x: 760, y: 520, size: "md", bend: -60, depth: 1.15, float: [6.9, 0.4], side: "left" },
    { id: "marketing", x: 92, y: 132, size: "sm", bend: 40, depth: 0.55, float: [9.6, 2.9], side: "right" },
    { id: "sales", x: 86, y: 470, size: "sm", bend: -50, depth: 0.65, float: [8.1, 1.1], side: "right" },
  ],
  web: [
    ["marketing", "ceo", 26],
    ["marketing", "pm", -30],
    ["pm", "sales", 34],
    ["sales", "ops", -24],
    ["ops", "legal", 30],
    ["legal", "procurement", -28],
    ["procurement", "dev", 22],
    ["dev", "cfo", -26],
    ["cfo", "cto", 30],
  ],
};

/** Compact cluster for phones: six stakeholders around the document. */
export const MOBILE: StageLayout = {
  w: 1000,
  h: 1320,
  doc: { x: 520, y: 650 },
  nodes: [
    { id: "ceo", x: 330, y: 95, size: "md", bend: -60, depth: 0, float: [7.2, 0], side: "right" },
    { id: "procurement", x: 200, y: 255, size: "sm", bend: 50, depth: 0, float: [6.9, 0.4], side: "left" },
    { id: "cto", x: 790, y: 185, size: "md", bend: 60, depth: 0, float: [8.4, 1.3], side: "left" },
    { id: "pm", x: 235, y: 1055, size: "md", bend: 50, depth: 0, float: [7.8, 3.2], side: "right" },
    { id: "cfo", x: 800, y: 1025, size: "md", bend: -50, depth: 0, float: [6.6, 2.1], side: "left" },
    { id: "legal", x: 610, y: 1225, size: "sm", bend: 40, depth: 0, float: [7.4, 2.6], side: "right" },
  ],
  web: [
    ["ceo", "procurement", 30],
    ["pm", "legal", -30],
    ["ceo", "cto", -40],
    ["legal", "cfo", 30],
  ],
};

/** Quadratic bezier between two points, bowed perpendicular to the chord by `bend`. */
export function curve(a: { x: number; y: number }, b: { x: number; y: number }, bend: number): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * bend;
  const cy = my + (dx / len) * bend;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}
