/** Two panels part around a falling line and dot (~1s). CSS-only; hidden for reduced motion. */
export function Preloader() {
  return (
    <div className="lp-pre" aria-hidden>
      <div className="lp-pre-half lp-pre-l" />
      <div className="lp-pre-half lp-pre-r" />
      <div className="lp-pre-line" />
      <div className="lp-pre-dot" />
    </div>
  );
}
