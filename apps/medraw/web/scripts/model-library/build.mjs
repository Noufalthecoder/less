// Builds the curated model library from the BodyParts3D download into data/model-library/*.glb
// Usage (from web/): node scripts/model-library/build.mjs [model-id ...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMaterialsClearcoat, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_TISSUE, MODELS, SOURCE, TISSUES } from './catalog.mjs';

// GLTFExporter reads its binary buffer through FileReader, which Node does not have.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const src = resolve(root, 'data/bp3d');
const objDir = resolve(src, 'partof_BP3D_4.0_obj_99');
const out = resolve(root, 'data/model-library');
if (!existsSync(objDir)) {
  console.error(`BodyParts3D data not found in ${objDir}. Download it first (see docs/MODEL-LIBRARY.md).`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });

// concept id -> element file ids
const elements = new Map();
for (const line of readFileSync(resolve(src, 'partof_element_parts.txt'), 'utf8').split('\n').slice(1)) {
  const [concept, , file] = line.split('\t');
  if (!file) continue;
  if (!elements.has(concept)) elements.set(concept, []);
  elements.get(concept).push(file.trim());
}

/** Each OBJ carries its own name and FMA concept in header comments. */
function header(text) {
  const head = text.slice(0, 1200);
  return {
    name: head.match(/English name\s*:\s*(.+)/)?.[1].trim() ?? 'Structure',
    concept: head.match(/Concept ID\s*:\s*(\S+)/)?.[1] ?? '',
  };
}

const allFiles = [...new Set([...elements.values()].flat())];
const headers = new Map(allFiles.map((f) => {
  const p = resolve(objDir, `${f}.obj`);
  return [f, existsSync(p) ? header(readFileSync(p, 'utf8').slice(0, 1200)) : null];
}));

const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function tissue(name) {
  for (const [pattern, ...look] of TISSUES) if (pattern.test(name)) return look;
  return DEFAULT_TISSUE;
}
/** Small, repeatable lightness shift so neighbouring parts of one tissue can be told apart. */
function shade(hex, key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(0.92, Math.max(0.12, hsl.l + ((h % 9) - 4) * 0.012)));
  return c;
}

function filesFor(model) {
  const picked = new Set((model.concepts ?? []).flatMap((c) => elements.get(c) ?? []));
  for (const pattern of model.names ?? []) {
    for (const [file, h] of headers) if (h && pattern.test(h.name)) picked.add(file);
  }
  return [...picked].filter((f) => headers.get(f));
}

// BodyParts3D is millimetres, Z up, front of the body at -Y. glTF is metres, Y up, front at +Z.
// (x, y, z) -> (x, z, -y) is a pure rotation, so left and right are preserved.
const TO_GLTF = new THREE.Matrix4().set(0.001, 0, 0, 0, 0, 0, 0.001, 0, 0, -0.001, 0, 0, 0, 0, 0, 1);

function buildScene(model) {
  const group = new THREE.Group();
  group.name = model.title;
  const usedNames = new Map();
  let triangles = 0;
  for (const file of filesFor(model).sort()) {
    const text = readFileSync(resolve(objDir, `${file}.obj`), 'utf8');
    const h = headers.get(file);
    const object = new OBJLoader().parse(text);
    const parts = [];
    object.traverse((n) => n.isMesh && parts.push(n.geometry));
    for (const raw of parts) {
      let geometry = raw.clone();
      geometry.deleteAttribute('normal');
      geometry.deleteAttribute('uv');
      geometry.applyMatrix4(TO_GLTF);
      geometry = mergeVertices(geometry, 1e-6);
      geometry.computeVertexNormals();
      const [color, roughness, clearcoat] = tissue(h.name);
      const material = new THREE.MeshPhysicalMaterial({ color: shade(color, h.name), roughness, metalness: 0,
        clearcoat, clearcoatRoughness: 0.28 });
      let name = sentence(h.name);
      const seen = usedNames.get(name) ?? 0;
      usedNames.set(name, seen + 1);
      if (seen > 0) name = `${name} (${seen + 1})`;
      material.name = name;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.userData = { fma: h.concept, bp3d: file };
      group.add(mesh);
      triangles += geometry.index.count / 3;
    }
  }
  return { group, triangles, parts: group.children.length };
}

const exportGlb = (object) =>
  new Promise((done, fail) => new GLTFExporter().parse(object, (r) => done(new Uint8Array(r)), fail, { binary: true }));

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRMaterialsClearcoat])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

const only = process.argv.slice(2);
const manifest = [];
for (const model of MODELS) {
  if (only.length && !only.includes(model.id)) continue;
  const { group, triangles, parts } = buildScene(model);
  if (parts === 0) {
    console.warn(`${model.id}: no parts found, skipped`);
    continue;
  }
  const raw = await exportGlb(group);
  const doc = await io.readBinary(raw);
  doc.getRoot().getAsset().copyright = SOURCE.attribution;
  doc.getRoot().getAsset().extras = { license: SOURCE.license, source: SOURCE.sourceUrl, changes: SOURCE.changes };
  await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const bytes = await io.writeBinary(doc);
  writeFileSync(resolve(out, `${model.id}.glb`), bytes);
  const names = group.children.map((m) => m.name);
  manifest.push({ id: model.id, title: model.title, category: model.category, keywords: model.keywords, parts,
    triangles: Math.round(triangles), bytes: bytes.length, partNames: names });
  console.log(`${model.id.padEnd(14)} ${String(parts).padStart(4)} parts ${String(Math.round(triangles / 1000)).padStart(5)}k tris  ${(raw.length / 1e6).toFixed(1)} MB -> ${(bytes.length / 1e6).toFixed(2)} MB`);
}
if (!only.length) writeFileSync(resolve(out, 'manifest.json'), `${JSON.stringify({ source: SOURCE, models: manifest }, null, 2)}\n`);
