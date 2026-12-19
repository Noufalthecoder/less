# Landing animation breakdown (reference: sumslab.com)

Source material, read only and never modified:

- `screen-capture.webm`: a 1920×1080, 60 fps scroll-through, 46.9 s long. Frames were pulled with
  `ffmpeg -i screen-capture.webm -vf fps=1` for the whole capture, plus `fps=4` for the transition windows below.
- The Enrichr extraction (`enrich/`): `analysis/scroll-motion.json`, `REBUILD.md` (animations, easings, durations) and the
  12 motion frames.

LESS. borrows the **motion language and section rhythm** of the reference. It does not borrow the reference's code,
3D assets, shaders or copy. Every word on the page comes from `LESS_Landing_Page_Blueprint.md`. Every colour comes
from the existing `lp-*` palette (canvas `#f5f4ef`, ink `#191b18`, accent `#657765`, dark `#191b18`).

## Global systems

| System | Reference | LESS. implementation |
|---|---|---|
| Smooth scroll | Lenis drives the native scroll, with a damped wheel | `lenis` in `landing/SmoothScroll.tsx`; turned off under reduced motion |
| Pinned scenes | `div.pin > div.stage`: a sticky stage inside a tall section, with progress measured from 0 to 1 against the section | `landing/scene.tsx`, where `Scene` exposes a `progress` MotionValue |
| The thread | One accent line with a dot at its tip runs from section to section, splits into rays and ends in a circle | `Thread` (line + pulsing tip dot, in `landing/scene.tsx`); it joins hero → statement → burst → evidence → architecture → CTA |
| 3D blocks | three.js cubes (hero, cash, sheets, architecture) | CSS 3D isometric cubes (`landing/cubes.tsx`); no WebGL |
| Easing | `cubic-bezier(.2,.7,.2,1)` for reveals, `(.6,0,.2,1)` for moves, `(.7,0,.2,1)` for the curtain, `(.3,1.6,.5,1)` for pops | Same curves, written in `landing/scene.tsx` (`EASE_OUT`, `EASE_MOVE`, `EASE_POP`) |
| Durations | Most transitions run 0.25 s; reveals run 0.6 s; the curtain runs 0.7 s with a 0.25 s delay | Same |
| Pulse | The dot ring scales from 1 to 3.4 and fades over 1.8 s, looping | `.lp-pulse` |

## Timeline

| t (s) | Section | What moves | Trigger | Timing / easing |
|---|---|---|---|---|
| 0.00–1.0 | Preloader | Two dark halves slide apart while a line drops with a dot at its tip | load | 0.7 s at `(.7,0,.2,1)` after a 0.25 s delay; the line takes 0.55 s |
| 0.00–3.0 | Hero | A field of small tumbling cubes drifts in from the left and settles into 3 block clusters between the two halves of the headline. A crop-mark bracket and a data tag sit on the middle cluster | time (loop) | continuous |
| 1.00–1.25, 2.75 | Hero | The letters of the second headline line, and of the IN/OUT labels, **scramble**: each letter jumps to a random offset and rotation, then snaps back | time loop every ~4 s, and on scroll | ~0.3 s out, then back at `(.3,1.6,.5,1)` |
| 1.25 | Hero → statement | The dot after the headline drops a line downward. **The thread starts here** | scroll | linked to scroll |
| 3.25–3.75 | Statement | A large paragraph fills **word by word from muted to ink**, with one accent phrase. The thread comes in from the top, bends, and fans into rays | scroll | linked to scroll |
| 4.0–7.5 | Burst (pinned) | A cube hangs from the thread like a pendulum (rotating) and **breaks apart**. The fragments fly out to labelled positions along an arc, rays draw from a hub dot to each fragment, and dots travel along the rays. The copy is split to the left and right of the hub | scroll (pinned ≈3 screens) | fragments move at `(.6,0,.2,1)`; the rays draw from 0 to 1 |
| 7.5–7.75 | Evidence (enter) | The panel comes in **tilted in isometric 3D** (rotateX ≈55°, rotateZ ≈−35°) and **lays flat** | scroll | linked to scroll |
| 8–12 | Evidence (pinned) | A 5-level address stepper. **Scroll advances the active row** (accent left border); the big value, fields and right-hand copy (`n / 5`) swap | scroll (pinned ≈5 screens) | swap 0.25 s |
| 13–16 | Evidence (exit) | The panel **shrinks to the centre**. "Connects to" source labels with dots come in on the left and an outcome list comes in on the right | scroll | linked to scroll |
| 17–18 | CTA circle | A ringed accent circle hangs on the thread, which grows down to it as you scroll | scroll | linked to scroll |
| 18–19.75 | Words converge | A large headline starts **scattered word by word across the viewport** and **converges** into its two-line position as you scroll | scroll (pinned) | linked to scroll |
| 19.75–20.75 | Hub | A central cube rises; satellite clusters appear around it, joined by rays carrying dots; a vertical side label; a **bottom stepper whose progress line fills** through the 5–6 steps, with a typed caption in a box with an accent left border | scroll | linked to scroll |
| 21–23.5 | Ask | Two windows **scale from .74 to 1, sliding in from the sides**; a graph path lights up; an accent circle sits between the windows | scroll | linked to scroll |
| 23.75–24.25 | Light → dark | The light section's bottom edge **pulls down into a drip** around the thread, then the dark section takes over | scroll | linked to scroll |
| 24.25–25.25 | Architecture title | A two-line title is offset (line 2 indented) over thin concentric rings. **Cubes rise from below and assemble** into a 3×3×3 block | scroll | linked to scroll |
| 25.5–31.25 | Architecture morph (pinned) | One block of 27 cubes **morphs** between states: assembled → split into two clusters joined by an accent edge → stacked layered slabs → a flat grid with **one accent cube lifted** on a pin. The copy alternates left and right, numbered | scroll (pinned ≈6 screens) | each morph takes about 0.25 of a step at `(.6,0,.2,1)` |
| 32–38 | Stats | Numbers count up and a 100-cell grid fills with accent | scroll | **Not used**: the blueprint has no metrics, so none were invented |
| 41–41.75 | Integrations | Labelled cards; rays from each card **converge** into a cube under the thread | scroll | linked to scroll |
| 42–42.5 | Timeline | Day / Week steps sit along the thread with dots | scroll | linked to scroll |
| 42.5–43.25 | Final CTA | The thread's end dot **grows into a circle that floods the viewport** with the accent colour, then the title rises and the form underline draws | scroll (pinned) | clip-path circle radius goes from 0 to 150% |

## Mapping to LESS. content (blueprint copy only)

| Reference scene | LESS. section | Content used |
|---|---|---|
| Hero (particles → clusters, letter scramble) | Hero | "Less content. More decisions." The clusters are CEO / Product / Engineering. IN = one source document; OUT = three decision journeys |
| Statement fill | Problem | The problem lead paragraph; the accent phrase is "the decision each person needs to make" |
| Pendulum burst | Product | The source cube breaks into *claims, capabilities, evidence, risks, requirements*; the side copy is the product lead split in two |
| Address stepper | Evidence | Claim / Page / Passage / Source / Version; "Connects to" = proposal.pdf · product-brief.docx · deck.pptx; outcomes = the trust points |
| Word convergence + hub + stepper | How it works | "One source. A better journey." across 6 steps (Upload → Publish) |
| Ask windows | Ask about this content | (already built) |
| Drip + cube morph | Architecture | States = conceptual flow: Source files → Structured knowledge → Evidence retrieval → Stakeholder experience |
| Converging cards | Architecture deploy | Cloud workspace / Private deployment / Model flexibility |
| Accent flood CTA | Request access | "Make every document count." |

## Accessibility and fallbacks

- `prefers-reduced-motion`: there is no Lenis, no pinning and no scroll-linked transforms. Every scene renders its final,
  static layout, and the scramble and pulse loops stop.
- Below `lg`, scenes render the stacked static layout. Pinned stages are desktop only.
- Each stepper is still usable from the keyboard: clicking a level scrolls the pinned scene to that level.
