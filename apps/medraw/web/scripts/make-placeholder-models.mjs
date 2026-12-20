// Generates simple placeholder anatomy models (.glb) from Three.js primitives.
// Real anatomy models replace these after a licence check. Run: npm run models
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter reads its binary buffer through FileReader, which Node does not have.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`;
      this.onloadend?.();
    });
  }
};

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/models');
mkdirSync(out, { recursive: true });

const mat = (color, roughness = 0.55) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
const mesh = (geometry, material, name, place) => {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  place?.(m);
  return m;
};

function heart() {
  const g = new THREE.Group();
  g.name = 'Heart (placeholder)';
  const s = new THREE.Shape();
  s.moveTo(0, -1.1);
  s.bezierCurveTo(-0.3, -0.75, -1.25, -0.2, -1.25, 0.45);
  s.bezierCurveTo(-1.25, 1.05, -0.45, 1.25, 0, 0.7);
  s.bezierCurveTo(0.45, 1.25, 1.25, 1.05, 1.25, 0.45);
  s.bezierCurveTo(1.25, -0.2, 0.3, -0.75, 0, -1.1);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.42, bevelSize: 0.38, bevelSegments: 10, curveSegments: 28 });
  body.center();
  g.add(mesh(body, mat(0xb3262e), 'Ventricles'));
  const tube = (points, radius, color, name) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 32, radius, 16, false), mat(color), name);
  g.add(tube([[0.1, 0.55, 0], [0.15, 1.25, 0.02], [-0.25, 1.7, 0], [-0.85, 1.55, -0.05], [-1.0, 0.95, -0.1]], 0.2, 0xd8433f, 'Aorta'));
  g.add(tube([[-0.25, 0.6, 0.3], [-0.45, 1.15, 0.38], [-0.2, 1.5, 0.42], [0.45, 1.55, 0.4]], 0.17, 0x3d6fb4, 'Pulmonary artery'));
  g.add(tube([[0.75, 0.75, -0.15], [0.85, 1.35, -0.2], [0.85, 1.85, -0.2]], 0.16, 0x2f5a9a, 'Superior vena cava'));
  g.add(tube([[0.05, 0.75, 0.62], [-0.2, 0.2, 0.8], [-0.35, -0.45, 0.62]], 0.045, 0xf0c24a, 'Coronary artery'));
  return g;
}

function knee() {
  const g = new THREE.Group();
  g.name = 'Knee joint (placeholder)';
  const bone = mat(0xe9e2cf, 0.7);
  const cartilage = mat(0x9fc6d6, 0.4);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.38, 2.0, 28), bone, 'Femur', (m) => m.position.set(0, 1.55, 0)));
  g.add(mesh(new THREE.SphereGeometry(0.42, 28, 20), bone, 'Medial condyle', (m) => m.position.set(-0.3, 0.42, 0.05)));
  g.add(mesh(new THREE.SphereGeometry(0.42, 28, 20), bone, 'Lateral condyle', (m) => m.position.set(0.3, 0.42, 0.05)));
  g.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 32), cartilage, 'Meniscus', (m) => m.position.set(0, 0, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.34, 0.5, 28), bone, 'Tibial plateau', (m) => m.position.set(0, -0.32, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.33, 0.26, 1.9, 28), bone, 'Tibia', (m) => m.position.set(0, -1.5, 0)));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 1.9, 18), bone, 'Fibula', (m) => m.position.set(0.55, -1.45, -0.15)));
  g.add(mesh(new THREE.SphereGeometry(0.27, 24, 18), bone, 'Patella', (m) => {
    m.position.set(0, 0.35, 0.62);
    m.scale.set(1, 1.15, 0.55);
  }));
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 12), mat(0xc96f6f), 'Patellar ligament', (m) => {
    m.position.set(0, -0.2, 0.55);
    m.rotation.x = -0.18;
  }));
  return g;
}

function spine() {
  const g = new THREE.Group();
  g.name = 'Lumbar spine (placeholder)';
  const bone = mat(0xe9e2cf, 0.7);
  const disc = mat(0x7fb1c9, 0.4);
  const count = 7;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = (t - 0.5) * 3.6;
    const z = Math.sin(t * Math.PI) * 0.35;
    const tilt = Math.cos(t * Math.PI) * 0.22;
    const v = new THREE.Group();
    v.name = `Vertebra ${count - i}`;
    v.position.set(0, y, z);
    v.rotation.x = tilt;
    v.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 28), bone, `Body ${count - i}`));
    v.add(mesh(new THREE.BoxGeometry(0.16, 0.2, 0.75), bone, `Spinous process ${count - i}`, (m) => m.position.set(0, -0.03, -0.8)));
    v.add(mesh(new THREE.BoxGeometry(1.5, 0.14, 0.18), bone, `Transverse processes ${count - i}`, (m) => m.position.set(0, 0, -0.42)));
    v.add(mesh(new THREE.TorusGeometry(0.26, 0.07, 10, 24), bone, `Arch ${count - i}`, (m) => {
      m.position.set(0, 0, -0.42);
      m.rotation.x = Math.PI / 2;
    }));
    if (i < count - 1) v.add(mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.2, 28), disc, `Disc ${count - i}`, (m) => m.position.set(0, 0.3, 0)));
    g.add(v);
  }
  return g;
}

const exportGlb = (object) =>
  new Promise((done, fail) => new GLTFExporter().parse(object, (result) => done(Buffer.from(result)), fail, { binary: true }));

const catalog = [
  { id: 'heart', title: 'Heart', build: heart, keywords: { en: ['heart', 'cardiac', 'cardiology'], hi: ['दिल', 'हृदय'], ta: ['இதயம்'] } },
  { id: 'knee', title: 'Knee joint', build: knee, keywords: { en: ['knee', 'joint', 'orthopaedics'], hi: ['घुटना'], ta: ['முழங்கால்'] } },
  { id: 'spine', title: 'Lumbar spine', build: spine, keywords: { en: ['spine', 'vertebra', 'back'], hi: ['रीढ़'], ta: ['முதுகெலும்பு'] } },
];

const manifest = [];
for (const item of catalog) {
  const bytes = await exportGlb(item.build());
  writeFileSync(resolve(out, `${item.id}.glb`), bytes);
  manifest.push({ id: item.id, title: item.title, file: `/models/${item.id}.glb`, bytes: bytes.length, placeholder: true, keywords: item.keywords });
  console.log(`${item.id}.glb  ${(bytes.length / 1024).toFixed(0)} KB`);
}
writeFileSync(resolve(out, 'models.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log('models.json written');
