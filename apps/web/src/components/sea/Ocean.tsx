"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A real ocean surface, rendered live in a WebGL fragment shader.
 *
 * The water is a height field built from a few dozen travelling swells (each one drags the next, so crests
 * bunch up and sharpen the way wind waves do). Every pixel casts a ray from a camera floating just above the
 * surface; where it meets the water we shade it with Fresnel sky reflection, a low warm sun (the glitter path
 * on the right), light scattering through the crests and foam on the tallest ones. Distance fades into haze,
 * and the sky above the horizon is transparent, so the band melts into whatever the page shows behind it.
 *
 * Kept cheap: capped resolution that drops only if that measurably speeds up slow frames, paused when off screen or when the tab
 * is hidden, a single still frame under reduced motion, and a CSS gradient if WebGL is unavailable.
 */

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;

const float DEPTH = 2.6;   // crest-to-trough height of the sea
const float DRAG = 0.34;   // how much each swell pulls the next one along
const float FOCAL = 2.1;
const float HORIZON = 0.10; // horizon height, in band heights above the middle
const float FAR = 110.0;

// Sum of travelling swells. Returns 0..1 (trough..crest).
float sea(vec2 p, int n) {
  p *= 0.30;
  float f = 1.0, sp = 1.25, w = 1.0, sv = 0.0, sw = 0.0;
  for (int i = 0; i < 26; i++) {
    if (i >= n) break;
    float fi = float(i);
    float a = 0.5 + 1.05 * sin(fi * 1.71 + 0.6);      // headings fan out around one prevailing wind
    vec2 d = vec2(sin(a), cos(a));
    float x = dot(d, p) * f + uTime * sp + fi * 2.37;
    float e = exp(sin(x) - 1.0);                        // peaked crest, flat trough
    p += d * (-e * cos(x)) * w * DRAG;
    sv += e * w; sw += w;
    w *= 0.79; f *= 1.19; sp *= 1.09;
  }
  return sv / sw;
}

float height(vec2 p, int n) { return sea(p, n) * DEPTH - DEPTH; }

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

const vec3 SUN = vec3(0.50, 0.105, 0.86);
const vec3 SUN_COL = vec3(1.0, 0.78, 0.46);
const vec3 SKY_LOW = vec3(0.995, 0.925, 0.885);  // warm peach at the horizon
const vec3 SKY_HIGH = vec3(0.90, 0.945, 0.975);  // pale blue overhead
const vec3 HAZE = vec3(0.80, 0.875, 0.925);
const vec3 DEEP = vec3(0.03, 0.20, 0.37);
const vec3 SCATTER = vec3(0.16, 0.50, 0.68);

vec3 sky(vec3 d, float glow) {
  float y = max(d.y, 0.0);
  vec3 c = mix(SKY_LOW, SKY_HIGH, 1.0 - exp(-y * 3.2));
  float s = max(dot(d, normalize(SUN)), 0.0);
  return c + glow * SUN_COL * (0.05 * pow(s, 16.0) + 0.30 * pow(s, 220.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(uTime * 0.10, 0.0, uTime * 0.04);
  ro.y = height(ro.xz, 5) + 0.62;          // the camera rides the swell
  vec3 rd = normalize(vec3(uv.x, uv.y - HORIZON, FOCAL));
  vec3 sun = normalize(SUN);

  // March the height field. The camera can sit below the tallest crests, so rays above the horizon may still hit.
  float tmin = 0.0, tmax = FAR;
  bool possible = true;
  if (ro.y > 0.0) {
    if (rd.y >= 0.0) possible = false; else tmin = ro.y / -rd.y;
  }
  if (rd.y > 0.0) tmax = min(tmax, -ro.y / rd.y);
  if (rd.y < 0.0) tmax = min(tmax, (-DEPTH - ro.y) / rd.y);

  float d = tmin;
  bool hit = false;
  if (possible) {
    for (int i = 0; i < 44; i++) {
      vec3 q = ro + rd * d;
      float gap = q.y - height(q.xz, 9);
      if (gap < 0.004 + d * 0.003) { hit = true; break; }
      d += gap * 0.85;
      if (d > tmax) break;
    }
    // Rays that skim off to the horizon: meet the mean sea level instead.
    if (!hit && rd.y < -0.002) { d = min((-0.66 * DEPTH - ro.y) / rd.y, FAR); hit = true; }
  }

  float above = uv.y - HORIZON;
  vec3 col;
  float alpha;

  if (hit) {
    vec3 pos = ro + rd * d;
    float e = 0.012 + d * 0.018;
    float h = height(pos.xz, 22);
    vec3 n = normalize(vec3(h - height(pos.xz + vec2(e, 0.0), 22), e, h - height(pos.xz + vec2(0.0, e), 22)));
    float fog = 1.0 - exp(-d * 0.024);
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.9 * (1.0 - exp(-d * 0.045))));

    float ndv = max(dot(n, -rd), 0.0);
    float fres = 0.02 + 0.72 * pow(1.0 - ndv, 5.0);
    vec3 r = reflect(rd, n);
    r.y = abs(r.y);

    float crest = (h + DEPTH) / DEPTH;                               // 0 trough .. 1 crest
    vec3 body = DEEP + SCATTER * (0.10 + 0.55 * crest * crest);      // light through the crests
    body += SCATTER * 0.35 * pow(max(dot(rd, sun), 0.0), 3.0) * crest; // back-lit swells towards the sun
    vec3 refl = mix(vec3(0.96, 0.90, 0.86), vec3(0.56, 0.74, 0.90), 1.0 - exp(-r.y * 3.0)) + sky(r, 1.0) - sky(r, 0.0);
    col = mix(body, refl, fres);

    // Sun glitter: a tight sparkle plus a soft warm sheen.
    float s = max(dot(r, sun), 0.0);
    col += SUN_COL * (2.4 * pow(s, 600.0) + 0.22 * pow(s, 90.0));

    // Foam: on the tallest, steepest crests, broken up by noise that drifts with the water.
    float steep = 1.0 - n.y;
    float f = smoothstep(0.55, 0.74, crest) * smoothstep(0.015, 0.10, steep);
    float streak = noise(pos.xz * 5.0 + vec2(uTime * 0.25, 0.0)) * 0.6 + noise(pos.xz * 13.0 - vec2(0.0, uTime * 0.4)) * 0.4;
    f *= smoothstep(0.38, 0.72, streak) * (1.0 - fog);
    col = mix(col, vec3(0.97, 0.985, 1.0), clamp(f * 1.25, 0.0, 0.92));

    col = mix(col, mix(HAZE, SKY_LOW, 0.55), pow(fog, 1.7));
    alpha = 1.0;
  } else {
    // Open sky: a peach glow hugging the horizon, clear above it.
    col = sky(rd, 0.0);
    alpha = 0.96 * exp(-max(above, 0.0) * 5.5);
  }

  // Soften the top edge of the band so it never shows as a line.
  alpha *= smoothstep(0.5, 0.40, uv.y);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("Ocean shader:", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

/** Still-water fallback, also shown for the instant before the first frame is drawn. */
const FALLBACK =
  "linear-gradient(to bottom, rgb(253 236 226 / 0) 0%, rgb(253 236 226 / 0.9) 46%, #a9c8dc 50%, #4f8fb8 68%, #1f5f8f 100%)";

export function Ocean({ className }: { className?: string }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const [live, setLive] = React.useState(false);

  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");

    // Render scale: near native, capped.
    let scale = Math.min(window.devicePixelRatio || 1, 1.25);
    const size = () => {
      const b = cv.getBoundingClientRect();
      const w = Math.max(2, Math.round(b.width * scale));
      const h = Math.max(2, Math.round(b.height * scale));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    const draw = (t: number) => {
      size();
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uTime, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const T0 = 40; // start mid-swell rather than from a flat phase
    draw(T0);
    setLive(true);

    let clock = T0;
    const ro = new ResizeObserver(() => draw(clock));
    ro.observe(cv);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => ro.disconnect();

    let raf = 0;
    let last = 0;
    let visible = false;
    // Quality follows the frame rate, but only where the ocean is actually the cost: after lowering the
    // resolution we check that frames really got faster, and if not (the page itself is busy) we put it back.
    let sum = 0;
    let count = 0;
    let before = 0; // average frame time measured before the last downscale
    let prev = scale;
    let locked = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const ms = last ? now - last : 0;
      last = now;
      clock += Math.min(0.05, ms / 1000) * 0.42;
      draw(clock);
      if (!ms || locked) return;
      sum += ms;
      if (++count < 45) return;
      const avg = sum / count;
      sum = 0;
      count = 0;
      if (before) {
        if (avg > before * 0.88) { scale = prev; locked = true; } // no real gain: restore and stop adapting
        before = 0;
      } else if (avg > 22 && scale > 0.5) {
        before = avg;
        prev = scale;
        scale = Math.max(0.5, scale * 0.78);
      }
    };
    const sync = () => {
      const run = visible && !document.hidden;
      if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; sync(); }, { rootMargin: "80px" });
    io.observe(cv);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden", className)} style={live ? undefined : { background: FALLBACK }}>
      <canvas ref={ref} className="block h-full w-full" />
    </div>
  );
}
