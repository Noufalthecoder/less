// Aurora (CEO): slow domain-warped noise, butter → peach → accent. Decorative only.
import { fbmSimplex3d } from "@vgpu/wgsl-std/noise/simplex";

@group(0) @binding(0) var<uniform> time: f32;
@group(0) @binding(1) var<uniform> seed: f32;
@group(0) @binding(2) var<uniform> aspect: f32;
@group(0) @binding(3) var<uniform> colorA: vec3f;
@group(0) @binding(4) var<uniform> colorB: vec3f;
@group(0) @binding(5) var<uniform> colorC: vec3f;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let p = vec2f(uv.x * aspect, uv.y) * 0.55;
  let t = time * 0.04 + seed;
  let warp = vec2f(
    fbmSimplex3d(vec3f(p, t), 2, 2.0, 0.5),
    fbmSimplex3d(vec3f(p + vec2f(5.2, 1.3), t), 2, 2.0, 0.5),
  );
  let n = fbmSimplex3d(vec3f(p + warp * 0.8, t * 0.7), 3, 2.0, 0.45);
  let k = clamp(n * 0.75 + 0.5, 0.0, 1.0);
  var col = mix(colorA, colorB, smoothstep(0.1, 0.7, k));
  col = mix(col, colorC, smoothstep(0.62, 1.0, k) * 0.55);
  let glow = 1.0 - smoothstep(0.0, 0.9, distance(vec2f(uv.x * aspect, uv.y), vec2f(aspect * 0.88, 0.1)));
  col = mix(col, colorC, glow * 0.25);
  return vec4f(col, 1.0);
}
