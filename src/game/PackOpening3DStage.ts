import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArticulatedHoloParts,
  HoloSculptBlueprint,
  animateBespoke3DHologram,
  buildBespoke3DHologramSculpture,
  getHoloSculptBlueprint,
} from './holoSculptures3D';
import { CardDefinition, CardRarity } from './types';

interface ShardSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotAxis: THREE.Vector3;
  rotAngle: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  scale: number;
  ambient: boolean;
  orbitAngle: number;
  orbitRadius: number;
  orbitY: number;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface BoltSlot {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

const RARITY_HEX: Record<CardRarity, { primary: number; secondary: number }> = {
  N: { primary: 0x94a3b8, secondary: 0x475569 },
  R: { primary: 0x38bdf8, secondary: 0x2563eb },
  SR: { primary: 0x22d3ee, secondary: 0x818cf8 },
  UR: { primary: 0xfacc15, secondary: 0xf97316 },
  SHR: { primary: 0xe879f9, secondary: 0x22d3ee },
  FAN: { primary: 0x10b981, secondary: 0xfacc15 },
};

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _targetPrimary = new THREE.Color();
const _targetSecondary = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Dedicated Real-Time Three.js WebGL 3D Stage for Booster Openings:
 * - Live swirling 3D dimensional vortex portal (custom GLSL ShaderMaterial)
 * - Counter-rotating 3D runic energy rings & volumetric light rays
 * - Real-time expanding 3D torus shockwave rings & jagged 3D lightning arcs
 * - Instanced flying crystalline shards (140 zero-GC pooled crystals)
 * - Spatial FOV warp, camera trauma shake, and dramatic slow-motion time-dilation
 * - Live 3D Solid-Vision Monster Hologram bursting out on UR / SHR reveals!
 */
export class PackOpening3DStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastNow = performance.now();
  private elapsed = 0;

  // Dimensional Portal Shader & 3D Volumetric Stage Objects
  private portalMat: THREE.ShaderMaterial;
  private portalMesh: THREE.Mesh;
  private ringGroup = new THREE.Group();
  private rings: THREE.Mesh[] = [];
  private rayGroup = new THREE.Group();
  private rayMats: THREE.MeshBasicMaterial[] = [];
  private fxGroup = new THREE.Group();

  // Instanced Crystalline Shards (Zero GC)
  private readonly SHARD_COUNT = 140;
  private shardMesh: THREE.InstancedMesh;
  private shards: ShardSlot[] = [];

  // Active Shockwaves & 3D Lightning Bolts
  private shockwaves: ShockwaveSlot[] = [];
  private bolts: BoltSlot[] = [];

  // Active Emerging 3D Monster Hologram on UR / SHR
  private holoAnchor = new THREE.Group();
  private activeHolo: {
    parts: ArticulatedHoloParts;
    blueprint: HoloSculptBlueprint;
    spawnT: number;
  } | null = null;

  // Dynamic Stage State (color morphing, FOV warp, trauma shake, slow-motion, zipper charge)
  private currentPrimary = new THREE.Color(0x38bdf8);
  private currentSecondary = new THREE.Color(0x818cf8);
  private zipCharge = 0;
  private baseFov = 46;
  private fovPunch = 0;
  private trauma = 0;
  private slowMoTimer = 0;
  private burstIntensity = 0;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.PointLight;

  constructor(container: HTMLElement, initialRarity: CardRarity = 'SR') {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060e);
    this.scene.fog = new THREE.FogExp2(0x04060e, 0.042);

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.camera = new THREE.PerspectiveCamera(this.baseFov, w / h, 0.1, 80);
    this.camera.position.set(0, 0.4, 7.6);
    this.camera.lookAt(0, 0.1, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Studio Warm/Cool Lighting Rig for 3D Monster Hologram Showcase + Crystal Shards
    const hemi = new THREE.HemisphereLight(0xbce0ff, 0x150d26, 1.15);
    this.scene.add(hemi);
    this.keyLight = new THREE.DirectionalLight(0xfff4dc, 2.0);
    this.keyLight.position.set(4.5, 7.5, 6.5);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.PointLight(RARITY_HEX[initialRarity].primary, 26, 22, 1.4);
    this.rimLight.position.set(-4.0, 2.2, 3.2);
    this.scene.add(this.rimLight);

    const backRim = new THREE.PointLight(RARITY_HEX[initialRarity].secondary, 22, 22, 1.4);
    backRim.position.set(4.2, -1.5, 2.8);
    this.scene.add(backRim);

    const initCols = RARITY_HEX[initialRarity];
    this.currentPrimary.setHex(initCols.primary);
    this.currentSecondary.setHex(initCols.secondary);
    _targetPrimary.copy(this.currentPrimary);
    _targetSecondary.copy(this.currentSecondary);

    // 1. Live Real-Time Dimensional Vortex Portal (GLSL ShaderMaterial — ZERO static background images)
    this.portalMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPrimary: { value: this.currentPrimary.clone() },
        uSecondary: { value: this.currentSecondary.clone() },
        uCharge: { value: 0.25 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uPrimary;
        uniform vec3 uSecondary;
        uniform float uCharge;
        varying vec2 vUv;

        void main() {
          float r = length(vUv);
          float angle = atan(vUv.y, vUv.x);

          // Swirling dimensional spiral tunnel arms
          float swirl1 = sin(angle * 6.0 - r * 11.0 + uTime * (2.2 + uCharge * 3.5));
          float swirl2 = cos(angle * 4.0 + r * 8.0 - uTime * (1.7 + uCharge * 2.2));
          float filaments = smoothstep(-0.15, 0.95, swirl1 * 0.55 + swirl2 * 0.45);

          // Concentric energy ripples rushing outward
          float ripple = 0.5 + 0.5 * sin(r * 18.0 - uTime * (5.2 + uCharge * 6.0));
          float ringGlow = exp(-abs(r - (0.38 + uCharge * 0.12)) * 8.5);
          float coreGlow = exp(-r * (2.8 - uCharge * 0.9));

          float outerFade = smoothstep(0.95, 0.25, r);
          vec3 col = mix(uSecondary * 0.55, uPrimary * 0.85, filaments * 0.6 + ripple * 0.4);
          col += mix(uPrimary, vec3(0.95, 0.98, 1.0), 0.45) * (coreGlow * (0.36 + uCharge * 0.35) + ringGlow * 0.32);

          float alpha = clamp((filaments * 0.32 + coreGlow * 0.52 + ringGlow * 0.4) * outerFade, 0.0, 0.78);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.portalMesh = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 14.5), this.portalMat);
    this.portalMesh.position.set(0, 0.1, -3.2);
    this.scene.add(this.portalMesh);

    // 2. Three Counter-Rotating 3D Runic Dimensional Torus Rings
    const ringConfigs = [
      { r: 2.35, tube: 0.032, segs: 48, z: -2.0, col: initCols.primary },
      { r: 3.15, tube: 0.024, segs: 6, z: -2.35, col: initCols.secondary },
      { r: 4.05, tube: 0.02, segs: 36, z: -2.7, col: initCols.primary },
    ];
    for (const rc of ringConfigs) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(rc.r, rc.tube, 8, rc.segs),
        new THREE.MeshBasicMaterial({
          color: rc.col,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.position.z = rc.z;
      this.ringGroup.add(m);
      this.rings.push(m);
    }
    this.scene.add(this.ringGroup);

    // 3. Real-Time Volumetric 3D Light Rays fanning out from the portal center
    const rayCount = 10;
    const rayGeo = new THREE.CylinderGeometry(0.05, 0.52, 7.6, 8, 1, true);
    rayGeo.translate(0, 3.8, 0);
    for (let i = 0; i < rayCount; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? initCols.primary : initCols.secondary,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.rayMats.push(rMat);
      const ray = new THREE.Mesh(rayGeo, rMat);
      ray.rotation.z = (i / rayCount) * Math.PI * 2;
      ray.rotation.x = 0.28 + (i % 3) * 0.14;
      this.rayGroup.add(ray);
    }
    this.rayGroup.position.set(0, 0.1, -2.5);
    this.scene.add(this.rayGroup);

    // 4. Pooled Instanced Flying Crystalline Shards (140 shards, zero GC)
    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      metalness: 0.85,
      roughness: 0.15,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.SHARD_COUNT);
    this.shardMesh.frustumCulled = false;

    for (let i = 0; i < this.SHARD_COUNT; i++) {
      const isAmbient = i < 48;
      const angle = (i / 48) * Math.PI * 2;
      const rad = 2.6 + (i % 7) * 0.42;
      const yOff = ((i % 9) - 4) * 0.48;
      this.shards.push({
        active: isAmbient,
        pos: new THREE.Vector3(Math.cos(angle) * rad, yOff, -1.5 + Math.sin(angle) * 1.4),
        vel: new THREE.Vector3(),
        rotAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        rotAngle: Math.random() * Math.PI * 2,
        rotSpeed: 2.2 + Math.random() * 5,
        life: isAmbient ? 999 : 0,
        maxLife: 1,
        scale: isAmbient ? 0.5 + (i % 4) * 0.2 : 0,
        ambient: isAmbient,
        orbitAngle: angle,
        orbitRadius: rad,
        orbitY: yOff,
      });
      _color.setHex(i % 2 === 0 ? initCols.primary : initCols.secondary);
      this.shardMesh.setColorAt(i, _color);
      _mat4.makeScale(0, 0, 0);
      this.shardMesh.setMatrixAt(i, _mat4);
    }
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.shardMesh);

    this.scene.add(this.fxGroup);

    // 5. Anchor for 3D Monster Hologram bursting out on UR / SHR reveals (framed to the right/above the card!)
    this.holoAnchor.position.set(1.95, -1.15, 0.85);
    this.scene.add(this.holoAnchor);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public start(): void {
    if (this.disposed || this.frameId !== 0) return;
    this.lastNow = performance.now();
    this.tick();
  }

  public resize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.fov = this.baseFov + this.fovPunch;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    // Responsive placement of the UR/SHR 3D Monster Hologram (above card on narrow screens, right side on desktop)
    if (w < 780) {
      this.holoAnchor.position.set(0, 0.35, 1.35);
    } else {
      this.holoAnchor.position.set(2.35, -1.08, 0.95);
    }
  }

  public setRarityTheme(rarity: CardRarity): void {
    const cols = RARITY_HEX[rarity];
    _targetPrimary.setHex(cols.primary);
    _targetSecondary.setHex(cols.secondary);
  }

  public setZipperCharge(pct: number): void {
    const ratio = Math.max(0, Math.min(1, pct / 100));
    this.zipCharge = ratio;
    if (ratio > 0.15 && Math.random() < 0.38) {
      this.spawnLightningBolt(this.currentPrimary.getHex(), 1.8 + ratio * 2.2);
    }
  }

  public triggerTensionCharge(rarity: CardRarity): void {
    this.setRarityTheme(rarity);
    this.burstIntensity = Math.max(this.burstIntensity, 0.85);
    this.fovPunch = -4.5;
    this.trauma = Math.max(this.trauma, 0.42);
    this.spawnShockwave(RARITY_HEX[rarity].primary, 4.4, 0.55);
    for (let i = 0; i < 4; i++) {
      this.spawnLightningBolt(RARITY_HEX[rarity].primary, 3.6);
    }
  }

  public triggerFakeOutFracture(targetRarity: 'UR' | 'SHR' | 'FAN'): void {
    this.setRarityTheme(targetRarity);
    this.burstIntensity = targetRarity === 'FAN' ? 1.4 : 1.25;
    this.fovPunch = targetRarity === 'FAN' ? 13 : 11;
    this.trauma = 0.88;
    const col = RARITY_HEX[targetRarity].primary;
    this.spawnShockwave(0xffffff, 6.2, 0.52);
    this.spawnShockwave(col, 7.8, 0.74);
    this.spawnShardBurst(targetRarity === 'FAN' ? 68 : 54, col, RARITY_HEX[targetRarity].secondary, 1.4);
    for (let i = 0; i < 6; i++) {
      this.spawnLightningBolt(i % 2 === 0 ? 0xffffff : col, 4.8);
    }
  }

  public triggerPackBreach(highestRarity: CardRarity): void {
    this.setRarityTheme(highestRarity);
    const isTopTier = highestRarity === 'FAN' || highestRarity === 'SHR' || highestRarity === 'UR';
    this.burstIntensity = highestRarity === 'FAN' ? 1.55 : 1.4;
    this.fovPunch = isTopTier ? 14 : 8;
    this.trauma = isTopTier ? 0.92 : 0.55;
    if (isTopTier) {
      this.slowMoTimer = 0.52;
    }
    const cols = RARITY_HEX[highestRarity];
    this.spawnShockwave(0xffffff, 7.2, 0.65);
    this.spawnShockwave(cols.primary, 9.4, 0.88);
    this.spawnShardBurst(72, cols.primary, cols.secondary, 1.55);
    for (let i = 0; i < 7; i++) {
      this.spawnLightningBolt(i % 2 === 0 ? cols.primary : cols.secondary, 5.2);
    }
  }

  /**
   * Triggers real-time 3D card reveal effects scaled dynamically to rarity:
   * - N / R: light crisp crystal glint & small ring
   * - SR: electric surge + shockwave + shard burst
   * - UR / SHR / FAN: FOV spatial warp, camera shake, slow-motion time-dilation, twin shockwaves,
   *   lightning storm, 70+ crystal shards, AND 3D Monster Hologram bursting out of the card!
   */
  public triggerCardReveal(
    card: CardDefinition,
    opts: {
      shakeStrength: number;
      fovWarp: number;
      slowMo: boolean;
      spawn3DHologram: boolean;
    }
  ): void {
    this.clearEmergingHologram();
    this.setRarityTheme(card.rarity);
    const cols = RARITY_HEX[card.rarity];

    this.trauma = Math.max(this.trauma, opts.shakeStrength);
    this.fovPunch = opts.fovWarp;
    if (opts.slowMo) {
      this.slowMoTimer = card.rarity === 'FAN' ? 0.86 : card.rarity === 'SHR' ? 0.78 : 0.55;
    }

    if (card.rarity === 'N') {
      this.spawnShockwave(cols.primary, 2.4, 0.28);
      this.spawnShardBurst(12, cols.primary, cols.secondary, 0.68);
      return;
    }

    if (card.rarity === 'R') {
      this.spawnShockwave(cols.primary, 3.6, 0.42);
      this.spawnShardBurst(18, cols.primary, cols.secondary, 0.8);
      return;
    }

    if (card.rarity === 'SR') {
      this.burstIntensity = 0.75;
      this.spawnShockwave(cols.primary, 5.4, 0.56);
      this.spawnShardBurst(38, cols.primary, cols.secondary, 1.1);
      for (let i = 0; i < 3; i++) this.spawnLightningBolt(cols.primary, 4.0);
      return;
    }

    // UR / SHR / FAN: Full Real-Time 3D Spectacle!
    const isApex = card.rarity === 'FAN' || card.rarity === 'SHR';
    this.burstIntensity = card.rarity === 'FAN' ? 1.45 : card.rarity === 'SHR' ? 1.3 : 1.05;
    this.spawnShockwave(cols.primary, 5.2, 0.48);
    this.spawnShockwave(cols.secondary, 6.4, 0.68);
    this.spawnShockwave(0xffffff, 4.1, 0.36);
    this.spawnShardBurst(card.rarity === 'FAN' ? 96 : isApex ? 88 : 64, cols.primary, cols.secondary, 1.55);
    const boltCount = card.rarity === 'FAN' ? 9 : isApex ? 8 : 5;
    for (let i = 0; i < boltCount; i++) {
      this.spawnLightningBolt(i % 2 === 0 ? cols.primary : cols.secondary, 5.4);
    }

    if (opts.spawn3DHologram) {
      this.spawnEmerging3DMonsterHologram(card);
    }
  }

  public calmForSummary(): void {
    this.slowMoTimer = 0;
    this.burstIntensity = Math.min(this.burstIntensity, 0.25);
    this.trauma = 0;
    this.fovPunch = 0;
    for (const sw of this.shockwaves) {
      this.fxGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    }
    this.shockwaves = [];
  }

  public clearEmergingHologram(): void {
    if (!this.activeHolo) return;
    this.holoAnchor.remove(this.activeHolo.parts.root);
    this.activeHolo.parts.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.activeHolo = null;
  }

  private spawnEmerging3DMonsterHologram(card: CardDefinition): void {
    this.clearEmergingHologram();
    const blueprint = getHoloSculptBlueprint(card);
    const parts = buildBespoke3DHologramSculpture(card, blueprint, 1.52, false, 2, 0);
    parts.root.scale.setScalar(0.05);
    this.holoAnchor.add(parts.root);
    this.activeHolo = { parts, blueprint, spawnT: 0 };
  }

  private spawnShockwave(colorHex: number, maxScale: number, maxLife: number): void {
    const isWhite = colorHex === 0xffffff;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: isWhite ? 0.52 : 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.022, 8, 48), mat);
    mesh.position.set(0, 0.1, -1.1);
    this.fxGroup.add(mesh);
    this.shockwaves.push({ mesh, mat, life: maxLife, maxLife, maxScale: Math.min(maxScale, 6.6) });
  }

  private spawnLightningBolt(colorHex: number, reach: number): void {
    const angle = Math.random() * Math.PI * 2;
    const endX = Math.cos(angle) * reach;
    const endY = Math.sin(angle) * reach * 0.78;
    const endZ = -0.8 + (Math.random() - 0.5) * 2.2;
    const segs = 9;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = (1 - Math.abs(t - 0.5) * 2) * 0.65;
      pts.push(
        new THREE.Vector3(
          endX * t + (Math.random() - 0.5) * jitter,
          0.1 + endY * t + (Math.random() - 0.5) * jitter,
          -1.2 + (endZ + 1.2) * t + (Math.random() - 0.5) * jitter * 0.5
        )
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.bolts.push({ line, mat, life: 0.34, maxLife: 0.34 });
  }

  private spawnShardBurst(count: number, primaryHex: number, secondaryHex: number, speedMult: number): void {
    let spawned = 0;
    for (let i = 48; i < this.SHARD_COUNT && spawned < count; i++) {
      const s = this.shards[i];
      if (!s.active) {
        s.active = true;
        s.pos.set((Math.random() - 0.5) * 0.5, 0.1 + (Math.random() - 0.5) * 0.5, -0.5);
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * Math.PI * 0.75;
        const speed = (3.4 + Math.random() * 6.5) * speedMult;
        s.vel.set(
          Math.cos(theta) * Math.cos(phi) * speed,
          Math.sin(phi) * speed,
          (1.2 + Math.random() * 4.2) * speedMult
        );
        s.rotAngle = Math.random() * Math.PI * 2;
        s.rotSpeed = 6 + Math.random() * 10;
        s.life = 0.72 + Math.random() * 0.65;
        s.maxLife = s.life;
        s.scale = 0.75 + Math.random() * 1.15;
        _color.setHex(spawned % 2 === 0 ? primaryHex : secondaryHex);
        this.shardMesh.setColorAt(i, _color);
        spawned++;
      }
    }
    if (spawned > 0 && this.shardMesh.instanceColor) {
      this.shardMesh.instanceColor.needsUpdate = true;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }
    const simDt = this.slowMoTimer > 0 ? dt * 0.28 : dt;
    this.elapsed += simDt;

    // Smoothly morph portal & lighting colors toward active rarity
    const lerpK = 1 - Math.exp(-6.5 * dt);
    this.currentPrimary.lerp(_targetPrimary, lerpK);
    this.currentSecondary.lerp(_targetSecondary, lerpK);
    this.burstIntensity = Math.max(0, this.burstIntensity - dt * 1.35);

    this.portalMat.uniforms.uTime.value = this.elapsed;
    this.portalMat.uniforms.uPrimary.value.copy(this.currentPrimary);
    this.portalMat.uniforms.uSecondary.value.copy(this.currentSecondary);
    this.portalMat.uniforms.uCharge.value = Math.min(
      1.35,
      0.22 + this.zipCharge * 0.72 + this.burstIntensity * 0.65
    );
    this.rimLight.color.copy(this.currentPrimary);

    // Rotate 3D portal rings & pulse volumetric light rays
    this.rings.forEach((ring, idx) => {
      ring.rotation.z += simDt * (idx % 2 === 0 ? 0.85 : -1.15) * (1 + this.zipCharge * 2.2 + this.burstIntensity);
      ring.rotation.x = Math.sin(this.elapsed * 0.7 + idx) * 0.16;
      const m = ring.material as THREE.MeshBasicMaterial;
      m.color.copy(idx % 2 === 0 ? this.currentPrimary : this.currentSecondary);
      m.opacity = 0.42 + this.zipCharge * 0.35 + this.burstIntensity * 0.25;
    });

    this.rayGroup.rotation.z += simDt * (0.24 + this.zipCharge * 0.65);
    const rayOpacity = 0.09 + this.zipCharge * 0.16 + this.burstIntensity * 0.22;
    for (let i = 0; i < this.rayMats.length; i++) {
      this.rayMats[i].color.copy(i % 2 === 0 ? this.currentPrimary : this.currentSecondary);
      this.rayMats[i].opacity = Math.min(0.48, rayOpacity);
    }

    // Animate Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= simDt;
      if (sw.life <= 0) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const t = 1 - sw.life / sw.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        sw.mesh.scale.setScalar(0.35 + ease * sw.maxScale);
        sw.mesh.position.z = -1.1 + ease * 1.8;
        sw.mat.opacity = Math.pow(1 - t, 1.5) * 0.72;
      }
    }

    // Animate 3D Jagged Lightning Bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= simDt;
      if (b.life <= 0) {
        this.fxGroup.remove(b.line);
        b.line.geometry.dispose();
        b.mat.dispose();
        this.bolts.splice(i, 1);
      } else {
        b.mat.opacity = (b.life / b.maxLife) * (Math.random() > 0.25 ? 1 : 0.45);
      }
    }

    // Animate Pooled Instanced Crystalline Shards
    for (let i = 0; i < this.SHARD_COUNT; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      if (s.ambient) {
        s.orbitAngle += simDt * (0.35 + this.zipCharge * 0.9);
        s.pos.set(
          Math.cos(s.orbitAngle) * s.orbitRadius,
          s.orbitY + Math.sin(this.elapsed * 1.4 + i) * 0.24,
          -1.6 + Math.sin(s.orbitAngle) * 1.25
        );
        s.rotAngle += s.rotSpeed * simDt;
        _scale.setScalar(s.scale * (0.85 + this.burstIntensity * 0.4));
        _quat.setFromAxisAngle(s.rotAxis, s.rotAngle);
        _mat4.compose(s.pos, _quat, _scale);
        this.shardMesh.setMatrixAt(i, _mat4);
      } else {
        s.life -= simDt;
        if (s.life <= 0) {
          s.active = false;
          _mat4.makeScale(0, 0, 0);
          this.shardMesh.setMatrixAt(i, _mat4);
        } else {
          s.vel.y -= 3.2 * simDt;
          s.pos.addScaledVector(s.vel, simDt);
          s.rotAngle += s.rotSpeed * simDt;
          const sc = s.scale * Math.min(1, (s.life / s.maxLife) * 1.5);
          _scale.set(sc * 1.2, sc * 0.55, sc);
          _quat.setFromAxisAngle(s.rotAxis, s.rotAngle);
          _mat4.compose(s.pos, _quat, _scale);
          this.shardMesh.setMatrixAt(i, _mat4);
        }
      }
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;

    // Animate Emerging 3D Monster Hologram (UR / SHR showcase!)
    if (this.activeHolo) {
      this.activeHolo.spawnT = Math.min(1, this.activeHolo.spawnT + dt * 2.4);
      const pop = 1 - Math.pow(1 - this.activeHolo.spawnT, 3);
      this.activeHolo.parts.root.scale.setScalar(0.15 + pop * 0.92);
      this.activeHolo.parts.root.rotation.y = Math.sin(this.elapsed * 0.9) * 0.52 - 0.35;
      this.activeHolo.parts.uniforms.uHoloTime.value = this.elapsed;
      this.activeHolo.parts.uniforms.uHoloGlitch.value = Math.max(0, 1 - this.activeHolo.spawnT * 1.6);
      animateBespoke3DHologram(this.activeHolo.parts, this.activeHolo.blueprint, {
        elapsed: this.elapsed,
        dt: simDt,
        zoneIndex: 2,
        state: this.activeHolo.spawnT < 0.75 ? 'ATTACK_CHOREOGRAPHY' : 'IDLE',
        stateProgress: this.activeHolo.spawnT < 0.75 ? 0.52 : 0,
        isAttacking: this.activeHolo.spawnT < 0.75,
      });
    }

    // Spatial FOV Distortion + Camera Trauma Shake
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    const shake = this.trauma * this.trauma;
    this.camera.position.set(
      (Math.random() - 0.5) * shake * 0.55 + Math.sin(this.elapsed * 0.5) * 0.14,
      0.4 + (Math.random() - 0.5) * shake * 0.42 + Math.cos(this.elapsed * 0.4) * 0.08,
      7.6 - this.zipCharge * 0.65 - this.burstIntensity * 0.45
    );
    this.camera.lookAt(0, 0.1, 0);

    if (Math.abs(this.fovPunch) > 0.04) {
      this.fovPunch *= Math.exp(-7.2 * dt);
      this.camera.fov = this.baseFov + this.fovPunch;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== this.baseFov) {
      this.fovPunch = 0;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearEmergingHologram();

    this.portalMesh.geometry.dispose();
    this.portalMat.dispose();
    this.rings.forEach((r) => {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    });
    this.rayGroup.traverse((c) => {
      if (c instanceof THREE.Mesh) c.geometry.dispose();
    });
    this.rayMats.forEach((m) => m.dispose());
    this.shockwaves.forEach((sw) => {
      sw.mesh.geometry.dispose();
      sw.mat.dispose();
    });
    this.bolts.forEach((b) => {
      b.line.geometry.dispose();
      b.mat.dispose();
    });
    this.shardMesh.geometry.dispose();
    (this.shardMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
