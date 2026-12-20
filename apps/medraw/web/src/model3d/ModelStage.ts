import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import type { CameraState, Pin, Vec3 } from './data';

export interface StageEvents {
  /** The local user is rotating/zooming; fires on every change during the gesture. */
  onCameraLive(camera: CameraState): void;
  /** The gesture ended; this is the view to store. */
  onCameraCommit(camera: CameraState): void;
  /** Pin mode click on the model surface, in model coordinates. */
  onPick(point: Vec3): void;
  /** Name of the structure under the pointer, or null. */
  onHover(part: string | null): void;
  onContextLost(): void;
}

export interface ModelInfo {
  parts: string[];
  triangles: number;
}

const COMMIT_DELAY_MS = 220;
const CLICK_SLOP_PX = 5;
const HOVER_INTERVAL_MS = 70;
/** While the view is moving, ambient occlusion is skipped; it returns this long after the last change. */
const SETTLE_MS = 180;
/** Meshes above this size get a bounding-volume tree so hover and pin hit-tests stay fast. */
const BVH_MIN_TRIANGLES = 1500;
/** Upper bound for one view's drawing buffer, in physical pixels. */
const MAX_BUFFER_PIXELS = 2_600_000;
const PIN_COLOR = 0x0b6e78;
/** A neutral glow brightens the hovered structure without shifting its tissue colour. */
const HIGHLIGHT = new THREE.Color(0xffffff);
const BACKGROUND = 0xf4f7f8;
const LABEL_FONT = '600 30px Lexend, "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, sans-serif';

type PartMaterial = THREE.MeshStandardMaterial & { userData: { base?: { opacity: number; transparent: boolean; depthWrite: boolean; emissive: number; emissiveIntensity: number } } };

/**
 * One Three.js view of one model. Renders only when something changed (no idle animation loop).
 * Lighting is image-based with neutral tone mapping and ambient occlusion, so folds and crevices read as depth.
 * The loaded scene is wrapped in `root`, which centres and scales it; pins are children of `root`
 * positioned in the model's own coordinates, so they stay on the surface however the view turns.
 */
export class ModelStage {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
  private readonly controls: OrbitControls;
  private readonly root = new THREE.Group();
  private readonly pinGroup = new THREE.Group();
  private readonly raycaster = Object.assign(new THREE.Raycaster(), { firstHitOnly: true });
  private composer: EffectComposer | null = null;
  private aoPass: GTAOPass | null = null;
  private model: THREE.Object3D | null = null;
  private parts = new Map<string, THREE.Mesh[]>();
  private triangles = 0;
  private hovered: string | null = null;
  private xray = false;
  private pinRadius = 0.03;
  private interacting = false;
  private applying = false;
  private pinMode = false;
  private disposed = false;
  private frame = 0;
  private lastHover = 0;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private bvhQueue: THREE.Mesh[] = [];
  private bvhHandle = 0;
  private downAt: { x: number; y: number } | null = null;
  private readonly cleanups: (() => void)[] = [];

  private static supported: boolean | null = null;

  /** Probed once per page: every probe creates a WebGL context, and browsers allow only a handful. */
  static isSupported(): boolean {
    if (ModelStage.supported === null) {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        ModelStage.supported = !!gl;
        (gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        ModelStage.supported = false;
      }
    }
    return ModelStage.supported;
  }

  constructor(
    private readonly container: HTMLElement,
    private readonly events: StageEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Neutral tone mapping keeps tissue colours true; filmic curves wash reds out to pink.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'md-model3d__canvas';
    container.appendChild(this.canvas);

    // Soft studio lighting from a generated environment (no image files), plus one key light that follows the view.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    this.scene.environmentIntensity = 0.55;
    this.scene.background = new THREE.Color(BACKGROUND);
    const key = new THREE.DirectionalLight(0xfff6ee, 1.25);
    key.position.set(1.4, 1.8, 2.4);
    const rim = new THREE.DirectionalLight(0xdfeaf0, 0.45);
    rim.position.set(-2.2, 0.6, -1.8);
    this.camera.add(key, rim);
    this.scene.add(this.camera);
    this.root.add(this.pinGroup);
    this.scene.add(this.root);
    this.setUpAmbientOcclusion();

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = false;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 14;
    this.controls.zoomSpeed = 0.8;
    const onStart = () => {
      this.interacting = true;
      if (this.commitTimer) clearTimeout(this.commitTimer);
      this.commitTimer = null;
    };
    const onChange = () => {
      this.markMotion();
      this.requestRender();
      if (!this.applying && this.isBusy()) this.events.onCameraLive(this.getCamera());
    };
    const onEnd = () => {
      this.interacting = false;
      if (this.commitTimer) clearTimeout(this.commitTimer);
      this.commitTimer = setTimeout(() => {
        this.commitTimer = null;
        if (!this.disposed) this.events.onCameraCommit(this.getCamera());
      }, COMMIT_DELAY_MS);
    };
    this.controls.addEventListener('start', onStart);
    this.controls.addEventListener('change', onChange);
    this.controls.addEventListener('end', onEnd);

    const onDown = (e: PointerEvent) => {
      this.downAt = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      const start = this.downAt;
      this.downAt = null;
      if (!start || !this.pinMode) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_SLOP_PX) return;
      const hit = this.hitAt(e.clientX, e.clientY);
      if (!hit) return;
      const local = this.root.worldToLocal(hit.point.clone());
      this.events.onPick([local.x, local.y, local.z]);
    };
    const onMove = (e: PointerEvent) => {
      if (this.interacting || e.buttons !== 0) return;
      const now = performance.now();
      if (now - this.lastHover < HOVER_INTERVAL_MS) return;
      this.lastHover = now;
      this.setHovered(this.partOf(this.hitAt(e.clientX, e.clientY)?.object ?? null));
    };
    const onLeave = () => this.setHovered(null);
    const onLost = (e: Event) => {
      e.preventDefault();
      this.events.onContextLost();
    };
    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerleave', onLeave);
    this.canvas.addEventListener('webglcontextlost', onLost);
    this.cleanups.push(() => {
      this.controls.removeEventListener('start', onStart);
      this.controls.removeEventListener('change', onChange);
      this.controls.removeEventListener('end', onEnd);
      this.canvas.removeEventListener('pointerdown', onDown);
      this.canvas.removeEventListener('pointerup', onUp);
      this.canvas.removeEventListener('pointermove', onMove);
      this.canvas.removeEventListener('pointerleave', onLeave);
      this.canvas.removeEventListener('webglcontextlost', onLost);
    });
    this.resize();
  }

  /** True while the local user is mid-gesture (or just finished and the commit is pending). */
  isBusy(): boolean {
    return this.interacting || this.commitTimer !== null;
  }

  /**
   * Parses a .glb and shows it. Handles Draco, Meshopt and KTX2 compressed files (decoders are served by us).
   * Any URL inside the file that points outside the file or our own decoders is refused.
   */
  async load(bytes: ArrayBuffer): Promise<ModelInfo> {
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) =>
      url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/draco/') || url.startsWith('/basis/')
        ? url
        : 'data:application/octet-stream;base64,');
    const draco = new DRACOLoader(manager).setDecoderPath('/draco/');
    const ktx2 = new KTX2Loader(manager).setTranscoderPath('/basis/').detectSupport(this.renderer);
    let gltf;
    try {
      gltf = await new GLTFLoader(manager)
        .setMeshoptDecoder(MeshoptDecoder)
        .setDRACOLoader(draco)
        .setKTX2Loader(ktx2)
        .parseAsync(bytes, '');
    } finally {
      draco.dispose();
      ktx2.dispose();
    }
    if (this.disposed) {
      disposeObject(gltf.scene);
      return { parts: [], triangles: 0 };
    }
    if (this.model) {
      this.root.remove(this.model);
      disposeObject(this.model);
    }
    this.model = gltf.scene;
    const box = new THREE.Box3().setFromObject(this.model);
    if (box.isEmpty()) throw new Error('model has no geometry');
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 2 / Math.max(size.x, size.y, size.z, 1e-6);
    this.root.scale.setScalar(scale);
    this.root.position.copy(center).multiplyScalar(-scale);
    this.pinRadius = 0.03 / scale;
    this.indexParts(this.model);
    this.root.add(this.model);
    this.root.updateMatrixWorld(true);
    this.requestRender();
    this.buildHitTestTrees();
    return { parts: [...this.parts.keys()].sort((a, b) => a.localeCompare(b)), triangles: Math.round(this.triangles) };
  }

  getCamera(): CameraState {
    const p = this.camera.position;
    const t = this.controls.target;
    return { position: [p.x, p.y, p.z], target: [t.x, t.y, t.z], zoom: this.camera.zoom };
  }

  /** Applies a stored or remote view. Ignored while the local user is rotating, so their drag is never yanked. */
  setCamera(c: CameraState): boolean {
    if (this.disposed || this.isBusy()) return false;
    this.applying = true;
    this.camera.position.set(c.position[0], c.position[1], c.position[2]);
    this.controls.target.set(c.target[0], c.target[1], c.target[2]);
    this.camera.zoom = c.zoom;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.applying = false;
    this.markMotion();
    this.requestRender();
    return true;
  }

  setPinMode(on: boolean) {
    this.pinMode = on;
    this.canvas.classList.toggle('is-pinning', on);
  }

  /** Hides the named structures (shared with everyone on the board); everything else is shown. */
  setHidden(names: readonly string[]) {
    const hidden = new Set(names);
    for (const [name, meshes] of this.parts) {
      for (const mesh of meshes) mesh.visible = !hidden.has(name);
    }
    this.requestRender();
  }

  /** See-through view for looking inside. Local to this device. */
  setXray(on: boolean) {
    if (this.xray === on) return;
    this.xray = on;
    for (const material of this.materials()) {
      const base = material.userData.base!;
      material.transparent = on || base.transparent;
      material.opacity = on ? Math.min(base.opacity, 0.26) : base.opacity;
      material.depthWrite = on ? false : base.depthWrite;
      material.needsUpdate = true;
    }
    if (this.aoPass) this.aoPass.enabled = !on;
    this.requestRender();
  }

  /** Highlights one structure by name (used by the parts list); null clears it. */
  highlight(name: string | null) {
    this.setHovered(name, false);
  }

  setPins(pins: readonly Pin[]) {
    for (const child of [...this.pinGroup.children]) {
      this.pinGroup.remove(child);
      disposeObject(child);
    }
    for (const pin of pins) {
      const marker = new THREE.Mesh(
        new THREE.SphereGeometry(this.pinRadius, 20, 14),
        new THREE.MeshBasicMaterial({ color: PIN_COLOR, toneMapped: false }),
      );
      marker.position.set(pin.point[0], pin.point[1], pin.point[2]);
      const ring = new THREE.Mesh(
        new THREE.SphereGeometry(this.pinRadius * 1.5, 20, 14),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }),
      );
      ring.position.copy(marker.position);
      const label = makeLabel(pin.label);
      label.position.copy(marker.position);
      this.pinGroup.add(ring, marker, label);
    }
    this.requestRender();
    if (pins.length > 0 && typeof document !== 'undefined' && document.fonts) {
      void document.fonts.load(LABEL_FONT).then(() => this.requestRender());
    }
  }

  /**
   * Sharpness follows the screen and the board zoom, but the drawing buffers are capped: at 4x multisampling
   * an unbounded buffer on a zoomed-in high-density tablet would take hundreds of megabytes of GPU memory.
   */
  setPixelRatio(wanted: number) {
    if (this.disposed) return;
    const area = Math.max(1, this.container.clientWidth * this.container.clientHeight);
    const ratio = Math.max(0.75, Math.min(wanted, Math.sqrt(MAX_BUFFER_PIXELS / area)));
    if (Math.abs(this.renderer.getPixelRatio() - ratio) < 0.05) return;
    this.renderer.setPixelRatio(ratio);
    this.composer?.setPixelRatio(ratio);
    this.resize();
  }

  resize() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 2 || h < 2) return;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  /** Current view as an image, used as the still shown while a model is off screen or reloading. */
  snapshot(type = 'image/webp', quality = 0.82): string | null {
    if (this.disposed || !this.model || this.renderer.getContext().isContextLost()) return null;
    try {
      if (this.aoPass) this.aoPass.enabled = !this.xray;
      this.renderNow();
      return this.canvas.toDataURL(type, quality);
    } catch {
      return null;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    if (this.commitTimer) clearTimeout(this.commitTimer);
    if (this.settleTimer) clearTimeout(this.settleTimer);
    this.cancelHitTestTrees();
    this.cleanups.forEach((fn) => fn());
    this.controls.dispose();
    disposeObject(this.scene);
    this.scene.environment?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  /** Ambient occlusion darkens folds and contact areas. Skipped quietly where the GPU cannot do it. */
  private setUpAmbientOcclusion() {
    try {
      if (!this.renderer.capabilities.isWebGL2) return;
      const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType });
      const composer = new EffectComposer(this.renderer, target);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const ao = new GTAOPass(this.scene, this.camera, 4, 4);
      ao.blendIntensity = 0.9;
      ao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 16 });
      composer.addPass(ao);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.aoPass = ao;
    } catch {
      this.composer = null;
      this.aoPass = null;
    }
  }

  /**
   * Called on every camera change (local drag or a remote user's live rotation). Ambient occlusion is the
   * expensive part of a frame, so it is dropped while the view moves and restored once it settles: rotation
   * stays smooth on weak GPUs and the resting image keeps full quality.
   */
  private markMotion() {
    if (!this.aoPass) return;
    this.aoPass.enabled = false;
    if (this.settleTimer) clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      if (this.disposed || !this.aoPass) return;
      this.aoPass.enabled = !this.xray;
      this.requestRender();
    }, SETTLE_MS);
  }

  /** Builds hit-test trees for the large meshes in idle time, so loading and first paint are not delayed. */
  private buildHitTestTrees() {
    this.cancelHitTestTrees();
    this.bvhQueue = [];
    for (const meshes of this.parts.values()) {
      for (const mesh of meshes) {
        const g = mesh.geometry;
        const triangles = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
        if (triangles >= BVH_MIN_TRIANGLES) this.bvhQueue.push(mesh);
      }
    }
    const idle = (cb: () => void) =>
      typeof requestIdleCallback === 'function' ? requestIdleCallback(cb, { timeout: 400 }) : (setTimeout(cb, 30) as unknown as number);
    const step = () => {
      this.bvhHandle = 0;
      if (this.disposed) return;
      const started = performance.now();
      while (this.bvhQueue.length > 0 && performance.now() - started < 12) {
        const mesh = this.bvhQueue.pop()!;
        try {
          (mesh.geometry as THREE.BufferGeometry & { boundsTree?: MeshBVH }).boundsTree = new MeshBVH(mesh.geometry);
          mesh.raycast = acceleratedRaycast;
        } catch {
          // unusual geometry: the standard hit-test still works for this mesh
        }
      }
      if (this.bvhQueue.length > 0) this.bvhHandle = idle(step);
    };
    if (this.bvhQueue.length > 0) this.bvhHandle = idle(step);
  }

  private cancelHitTestTrees() {
    if (!this.bvhHandle) return;
    if (typeof cancelIdleCallback === 'function') cancelIdleCallback(this.bvhHandle);
    else clearTimeout(this.bvhHandle);
    this.bvhHandle = 0;
    this.bvhQueue = [];
  }

  private indexParts(model: THREE.Object3D) {
    this.parts = new Map();
    this.triangles = 0;
    this.hovered = null;
    model.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.name || mesh.parent?.name || 'Structure').replace(/_/g, ' ').trim() || 'Structure';
      // Own material per mesh, so highlighting or fading one structure never touches another.
      const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as PartMaterial;
      const material = source.clone() as PartMaterial;
      material.userData = {
        base: {
          opacity: material.opacity,
          transparent: material.transparent,
          depthWrite: material.depthWrite,
          emissive: material.emissive?.getHex() ?? 0,
          emissiveIntensity: material.emissiveIntensity ?? 1,
        },
      };
      mesh.material = material;
      mesh.userData.part = name;
      const list = this.parts.get(name) ?? [];
      list.push(mesh);
      this.parts.set(name, list);
      const g = mesh.geometry;
      this.triangles += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
    });
  }

  private *materials(): Generator<PartMaterial> {
    for (const meshes of this.parts.values()) for (const mesh of meshes) yield mesh.material as PartMaterial;
  }

  private partOf(object: THREE.Object3D | null): string | null {
    return (object?.userData.part as string | undefined) ?? null;
  }

  private setHovered(name: string | null, notify = true) {
    if (name === this.hovered) return;
    for (const [part, glow] of [[this.hovered, false], [name, true]] as const) {
      for (const mesh of part ? this.parts.get(part) ?? [] : []) {
        const material = mesh.material as PartMaterial;
        if (!material.emissive) continue;
        const base = material.userData.base!;
        material.emissive.set(glow ? HIGHLIGHT : base.emissive);
        material.emissiveIntensity = glow ? 0.17 : base.emissiveIntensity;
      }
    }
    this.hovered = name;
    this.requestRender();
    if (notify) this.events.onHover(name);
  }

  /** Nearest visible surface under a screen point (hidden structures are skipped). */
  private hitAt(clientX: number, clientY: number): THREE.Intersection | null {
    if (!this.model) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return null;
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.firstVisible(this.raycaster.intersectObject(this.model, true));
  }

  private firstVisible(hits: THREE.Intersection[]): THREE.Intersection | null {
    for (const hit of hits) if (hit.object.visible) return hit;
    return null;
  }

  private requestRender() {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.renderNow();
    });
  }

  private renderNow() {
    if (this.disposed) return;
    this.hideOccludedLabels();
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** A label whose pin is on the far side of the model is hidden instead of floating in front of it. */
  private hideOccludedLabels() {
    if (!this.model || this.pinGroup.children.length === 0) return;
    this.scene.updateMatrixWorld(true);
    const eye = this.camera.getWorldPosition(new THREE.Vector3());
    const world = new THREE.Vector3();
    const tolerance = this.pinRadius * this.root.scale.x * 2.5;
    for (const child of this.pinGroup.children) {
      if (!(child instanceof THREE.Sprite)) continue;
      child.getWorldPosition(world);
      const distance = eye.distanceTo(world);
      this.raycaster.set(eye, world.clone().sub(eye).normalize());
      const hit = this.xray ? null : this.firstVisible(this.raycaster.intersectObject(this.model, true));
      child.visible = !hit || hit.distance >= distance - tolerance;
    }
  }
}

function makeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = LABEL_FONT;
  const padX = 18;
  const height = 56;
  const width = Math.min(1024, Math.ceil(ctx.measureText(text).width) + padX * 2);
  canvas.width = width;
  canvas.height = height;
  ctx.font = LABEL_FONT;
  ctx.fillStyle = 'rgba(15, 27, 45, 0.92)';
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padX, height / 2 + 1, width - padX * 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, sizeAttenuation: false, toneMapped: false }));
  const unit = 0.064;
  sprite.scale.set((width / height) * unit, unit, 1);
  sprite.center.set(0.5, -0.55);
  sprite.renderOrder = 10;
  return sprite;
}

function disposeObject(object: THREE.Object3D) {
  object.traverse((node) => {
    const mesh = node as THREE.Mesh & { material?: THREE.Material | THREE.Material[] };
    mesh.geometry?.dispose?.();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}
