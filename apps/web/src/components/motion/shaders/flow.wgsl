// Flow (Product Manager): contour ribbons drifting across a warm gradient, like handoffs between teams.
import { fbmSimplex3d } from "@vgpu/wgsl-std/noise/simplex";

@group(0) @binding(0) var<uniform> time: f32;
@group(0) @binding(1) var<uniform> seed: f32;
@group(0) @binding(2) var<uniform> aspect: f32;
@group(0) @binding(3) var<uniform> colorA: vec3f;
@group(0) @binding(4) var<uniform> colorB: vec3f;
@group(0) @binding(5) var<uniform> colorC: vec3f;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let p = vec2f(uv.x * aspect, uv.y);
  let t = time * 0.06 + seed;
  let n = fbmSimplex3d(vec3f(p * 0.45, t), 2, 2.0, 0.5);
  let bands = n * 2.2 + p.x * 0.9 + p.y * 0.4 - time * 0.05;
  let f = fract(bands);
  // Soft ribbons: a narrow bright edge with a gentle falloff behind it.
  let ribbon = smoothstep(0.55, 0.97, f) * (1.0 - smoothstep(0.97, 1.0, f));
  let base = mix(colorA, colorB, clamp(uv.x * 0.7 + n * 0.3 + 0.15, 0.0, 1.0));
  let col = mix(base, colorC, ribbon * 0.4);
  return vec4f(col, 1.0);
}
