// Cells (Developer): drifting Voronoi modules with lit borders, like services on one platform.
import { fbmSimplex2d } from "@vgpu/wgsl-std/noise/simplex";
import { voronoi2d } from "@vgpu/wgsl-std/noise";
import { hash2 } from "@vgpu/wgsl-std/hash";

@group(0) @binding(0) var<uniform> time: f32;
@group(0) @binding(1) var<uniform> seed: f32;
@group(0) @binding(2) var<uniform> aspect: f32;
@group(0) @binding(3) var<uniform> colorA: vec3f;
@group(0) @binding(4) var<uniform> colorB: vec3f;
@group(0) @binding(5) var<uniform> colorC: vec3f;

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let p = vec2f(uv.x * aspect, uv.y) * 2.6;
  let t = time * 0.12 + seed;
  let drift = vec2f(fbmSimplex2d(p * 0.25 + vec2f(t * 0.3, 0.0), 3, 2.0, 0.5), fbmSimplex2d(p * 0.25 + vec2f(0.0, t * 0.3), 3, 2.0, 0.5));
  let v = voronoi2d(p + drift * 0.6);
  let edge = 1.0 - smoothstep(0.0, 0.07, v.f2 - v.f1);
  let id = hash2(vec2f(v.cell));
  let pulse = 0.5 + 0.5 * sin(t * 2.0 + id.x * 6.2831);
  var col = mix(colorA, colorB, id.y * 0.7);
  col = mix(col, colorB, pulse * 0.25);
  col = mix(col, colorC, edge * 0.55);
  return vec4f(col, 1.0);
}
