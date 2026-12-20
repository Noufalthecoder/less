// Copies Excalidraw's font files into public/fonts so they are served by us, never from a CDN.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts');
const dest = resolve(root, 'public/fonts');
if (!existsSync(src)) {
  console.error('excalidraw fonts not found; run npm install first');
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log('excalidraw fonts copied to public/fonts');

// 3D decoders for compressed .glb files (Draco geometry, KTX2/Basis textures), also served by us.
const libs = resolve(root, 'node_modules/three/examples/jsm/libs');
for (const [from, to] of [['draco/gltf', 'public/draco'], ['basis', 'public/basis']]) {
  mkdirSync(resolve(root, to), { recursive: true });
  cpSync(resolve(libs, from), resolve(root, to), { recursive: true });
}
console.log('3D decoders copied to public/draco and public/basis');
