import type { CSSProperties } from "react";

/**
 * Card-deck preloader (~2.4s, CSS-only so it plays from first paint, before hydration):
 * five stakeholder cards rise as a stack, fan out like a hand of cards, hold while the counter reaches 100,
 * then fly up as the orange curtain wipes away. Hidden for reduced motion.
 */
const CARDS = [
  { role: "CEO", tag: "ROI", dot: "#eb5027", x: "-300px", y: "34px", r: "-16deg" },
  { role: "Product", tag: "Roadmap", dot: "#f59e0b", x: "-150px", y: "8px", r: "-8deg" },
  { role: "Source", tag: "proposal.pdf", dot: "#2b1a12", x: "0px", y: "-6px", r: "0deg" },
  { role: "Engineering", tag: "Security", dot: "#ff6a3d", x: "150px", y: "8px", r: "8deg" },
  { role: "Sales", tag: "Pricing", dot: "#ff8fa3", x: "300px", y: "34px", r: "16deg" },
];

export function Preloader() {
  return (
    <div className="lp-pre" aria-hidden>
      <div className="lp-pre-bg" />
      <div className="lp-pre-stage">
        {CARDS.map((c, i) => (
          <div
            key={c.role}
            className={i === 2 ? "lp-pre-card lp-pre-card-main" : "lp-pre-card"}
            style={{ "--i": i, "--x": c.x, "--y": c.y, "--r": c.r, zIndex: i === 2 ? 10 : 5 - Math.abs(i - 2) } as CSSProperties}
          >
            <div className="lp-pre-card-head">
              <span className="lp-pre-card-dot" style={{ background: c.dot }} />
              <span className="lp-pre-card-role">{c.role}</span>
              <span className="lp-pre-card-tag">{c.tag}</span>
            </div>
            <span className="lp-pre-sk" style={{ width: "86%" }} />
            <span className="lp-pre-sk" style={{ width: "64%" }} />
            <div className="lp-pre-card-bars">
              {[42, 68, 50, 84, 60].map((h, j) => (
                <span key={j} style={{ height: `${h}%`, animationDelay: `${0.5 + i * 0.06 + j * 0.05}s` }} />
              ))}
            </div>
            <span className="lp-pre-sk" style={{ width: "72%" }} />
          </div>
        ))}
      </div>
      <div className="lp-pre-foot">
        <span className="lp-pre-word">
          LESS<span className="lp-pre-period">.</span>
        </span>
        <span className="lp-pre-count" />
      </div>
    </div>
  );
}
