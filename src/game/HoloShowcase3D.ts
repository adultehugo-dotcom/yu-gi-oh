import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { getCard } from './cardDatabase';
import { HoloRenderModeId } from './holoMaterials3D';
import {
  ArticulatedHoloParts,
  HoloAnimState,
  HoloSculptBlueprint,
  animateBespoke3DHologram,
  buildBespoke3DHologramSculpture,
  buildSpellTrap3DHologramProp,
  getHoloSculptBlueprint,
} from './holoSculptures3D';

export type ShowcaseAtmosphere = 'kaibacorp' | 'pharaoh' | 'shadow' | 'nordic';
export type ShowcaseCameraPreset = 'hero' | 'side' | 'top' | 'closeup';
export type ShowcasePose = 'IDLE' | 'ATTACK' | 'SUMMON' | 'GUARD';

interface AtmospherePalette {
  bg: number;
  fog: number;
  keyColor: number;
  hemiSky: number;
  hemiGround: number;
  accent: number;
  secondary: number;
}

const ATMOSPHERES: Record<ShowcaseAtmosphere, AtmospherePalette> = {
  kaibacorp: {
    bg: 0x050b16,
    fog: 0x050b16,
    keyColor: 0xfff0d4,
    hemiSky: 0x38bdf8,
    hemiGround: 0x091326,
    accent: 0x22d3ee,
    secondary: 0xfacc15,
  },
  pharaoh: {
    bg: 0x120c05,
    fog: 0x120c05,
    keyColor: 0xffe4a3,
    hemiSky: 0xf59e0b,
    hemiGround: 0x1c1206,
    accent: 0xfacc15,
    secondary: 0xf97316,
  },
  shadow: {
    bg: 0x0b0416,
    fog: 0x0b0416,
    keyColor: 0xe9d5ff,
    hemiSky: 0xa855f7,
    hemiGround: 0x130620,
    accent: 0xc084fc,
    secondary: 0xf43f5e,
  },
  nordic: {
    bg: 0x04101f,
    fog: 0x04101f,
    keyColor: 0xe0f2fe,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x071a30,
    accent: 0x38bdf8,
    secondary: 0x2dd4bf,
  },
};

const CAMERA_PRESETS: Record<ShowcaseCameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [0, 2.75, 6.45], target: [0, 1.58, 0] },
  side: { pos: [5.0, 2.1, 3.2], target: [0, 1.48, 0] },
  top: { pos: [0, 6.2, 2.6], target: [0, 1.2, 0] },
  closeup: { pos: [0.85, 2.15, 3.25], target: [0, 1.72, 0] },
};

// Zero-GC scratch objects outside animation loop
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _scratchDir = new THREE.Vector3();
const _pMat4 = new THREE.Matrix4();
const _pPos = new THREE.Vector3();
const _pQuat = new THREE.Quaternion();
const _pScl = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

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

function createProceduralFloorTexture(accentHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070c18';
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric KaibaCorp emitter circles
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  for (const r of [70, 145, 220]) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HoloShowcase3D {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private accentLightA!: THREE.PointLight;
  private accentLightB!: THREE.PointLight;
  private softboxKey: THREE.RectAreaLight | null = null;
  private softboxRim: THREE.RectAreaLight | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private pedestalGroup!: THREE.Group;
  private outerRingMesh!: THREE.Mesh;
  private innerRingMesh!: THREE.Mesh;
  private emitterCoreMat!: THREE.MeshStandardMaterial;
  private pylonLensMat!: THREE.MeshStandardMaterial;
  private particlesInstanced!: THREE.InstancedMesh;
  private particleSeeds: Array<{ angle: number; radius: number; y: number; speed: number; scale: number }> = [];

  private subjectHolder = new THREE.Group();
  private currentSculpt: THREE.Group | null = null;
  private currentParts: ArticulatedHoloParts | null = null;
  private currentBlueprint: HoloSculptBlueprint | null = null;
  private currentCardId = '';
  private partOriginals = new Map<THREE.Object3D, THREE.Vector3>();

  private targetExplode = 0;
  private currentExplode = 0;
  private autoRotate = true;
  private pose: ShowcasePose = 'IDLE';
  private renderMode: HoloRenderModeId = 'solid_vision_hd';
  private cameraTransitionActive = false;

  private frameId = 0;
  private disposed = false;
  private dirty = true;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, initialCardId: string) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    const initialPal = ATMOSPHERES.kaibacorp;
    this.scene.background = new THREE.Color(initialPal.bg);
    this.scene.fog = new THREE.FogExp2(initialPal.fog, 0.048);

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.camera.position.set(...CAMERA_PRESETS.hero.pos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Studio environment map via RoomEnvironment + PMREMGenerator on ALL devices so gold & PBR metals shine vividly
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 10.5;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(...CAMERA_PRESETS.hero.target);
    this.controls.addEventListener('start', () => {
      // Cancel scripted preset glide whenever user grabs camera
      this.cameraTransitionActive = false;
    });
    if (this.isSoftwareGl) {
      this.controls.addEventListener('change', () => this.requestSoftRender());
    }

    this.setupLighting(initialPal);
    this.buildArenaFloorAndPedestal();
    this.buildAmbientParticles();
    this.scene.add(this.subjectHolder);
    this.setCard(initialCardId);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
      this.frameId = requestAnimationFrame(this.tick);
    } else {
      // Defer initial SwiftShader draw by 1 tick so React mount & click events never block
      this.frameId = window.setTimeout(() => this.renderOnceSoftware(), 32);
    }
  }

  private setupLighting(pal: AtmospherePalette): void {
    this.hemiLight = new THREE.HemisphereLight(
      pal.hemiSky,
      pal.hemiGround,
      this.isSoftwareGl ? 1.25 : 0.85
    );
    this.hemiLight.position.set(0, 12, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(pal.keyColor, 1.85);
    this.keyLight.position.set(4.5, 8.2, 5.4);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 24;
    this.keyLight.shadow.camera.left = -5;
    this.keyLight.shadow.camera.right = 5;
    this.keyLight.shadow.camera.top = 5;
    this.keyLight.shadow.camera.bottom = -5;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.accentLightA = new THREE.PointLight(pal.accent, 2.2, 14, 1.5);
    this.accentLightA.position.set(-3.4, 2.6, -2.2);
    this.scene.add(this.accentLightA);

    this.accentLightB = new THREE.PointLight(pal.secondary, 1.8, 14, 1.5);
    this.accentLightB.position.set(3.4, 2.2, -2.0);
    this.scene.add(this.accentLightB);

    // Real-GPU photographic studio softboxes (crisp specular highlights across gold, scales & armor)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      this.softboxKey = new THREE.RectAreaLight(pal.keyColor, 3.4, 4.6, 2.4);
      this.softboxKey.position.set(-3.2, 4.6, 3.8);
      this.softboxKey.lookAt(0, 1.6, 0);
      this.scene.add(this.softboxKey);

      this.softboxRim = new THREE.RectAreaLight(pal.accent, 4.2, 3.8, 2.2);
      this.softboxRim.position.set(3.6, 3.4, -3.4);
      this.softboxRim.lookAt(0, 1.5, 0);
      this.scene.add(this.softboxRim);
    }
  }

  private buildArenaFloorAndPedestal(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const floorTex = createProceduralFloorTexture('#22d3ee', maxAniso);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 64),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.62,
        metalness: 0.25,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Soft radial contact shadow directly beneath pedestal (offset by 0.006 to prevent Z-fighting)
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.58,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.008;
    this.scene.add(contactShadow);

    // Composite 10-part KaibaCorp Solid-Vision Emitter Pedestal pivoted flush at y = 0
    this.pedestalGroup = new THREE.Group();

    const hexShape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 1.95;
      const y = Math.sin(a) * 1.95;
      if (i === 0) hexShape.moveTo(x, y);
      else hexShape.lineTo(x, y);
    }
    hexShape.closePath();

    const baseGeo = new THREE.ExtrudeGeometry(hexShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    baseGeo.rotateX(-Math.PI / 2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.72,
      metalness: 0.3,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.04;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    this.pedestalGroup.add(baseMesh);

    // Brushed gold/titanium trim ring (varied metalness/roughness >= 0.45 delta vs obsidian base)
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.6,
    });
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.045, 12, 48), trimMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.31;
    trimRing.castShadow = true;
    this.pedestalGroup.add(trimRing);

    // Central emitter core disc
    this.emitterCoreMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.08, 32), this.emitterCoreMat);
    coreDisc.position.y = 0.3;
    this.pedestalGroup.add(coreDisc);

    // 4 Beveled Solid-Vision Projector Pylons around the hexagonal rim
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.26,
    });
    this.pylonLensMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.9,
      roughness: 0.12,
      metalness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pylon = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.44, 6), pylonMat);
      body.position.y = 0.22;
      body.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 6), trimMat);
      cap.position.y = 0.48;
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), this.pylonLensMat);
      lens.position.set(0, 0.38, -0.07);
      pylon.add(body, cap, lens);
      pylon.position.set(Math.cos(a) * 1.68, 0.22, Math.sin(a) * 1.68);
      pylon.lookAt(0, 0.85, 0);
      this.pedestalGroup.add(pylon);
    }

    // Dual counter-rotating holographic astrolabe rings
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.8,
      transparent: true,
      opacity: 0.72,
    });
    this.outerRingMesh = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.018, 10, 64), outerRingMat);
    this.outerRingMesh.rotation.x = Math.PI / 2;
    this.outerRingMesh.position.y = 0.42;
    this.pedestalGroup.add(this.outerRingMesh);

    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.85,
      transparent: true,
      opacity: 0.65,
    });
    this.innerRingMesh = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.015, 10, 48), innerRingMat);
    this.innerRingMesh.rotation.x = Math.PI / 2;
    this.innerRingMesh.position.y = 0.52;
    this.pedestalGroup.add(this.innerRingMesh);

    this.scene.add(this.pedestalGroup);
  }

  private buildAmbientParticles(): void {
    const count = 48;
    const geo = new THREE.OctahedronGeometry(0.035, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    this.particlesInstanced = new THREE.InstancedMesh(geo, mat, count);
    this.particlesInstanced.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.particleSeeds.push({
        angle: (i / count) * Math.PI * 2 + Math.random() * 0.6,
        radius: 1.55 + Math.random() * 2.4,
        y: 0.45 + Math.random() * 3.1,
        speed: 0.16 + Math.random() * 0.28,
        scale: 0.6 + Math.random() * 0.9,
      });
    }
    this.scene.add(this.particlesInstanced);
  }

  public setCard(cardId: string): void {
    if (this.currentCardId === cardId && this.currentSculpt) return;
    this.currentCardId = cardId;
    this.partOriginals.clear();

    if (this.currentSculpt) {
      this.subjectHolder.remove(this.currentSculpt);
      this.currentSculpt.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      this.currentSculpt = null;
      this.currentParts = null;
    }

    const card = getCard(cardId);
    const bp = getHoloSculptBlueprint(card);
    this.currentBlueprint = bp;
    const isSpellTrap = card.category === 'SPELL' || card.category === 'TRAP';

    if (isSpellTrap) {
      const primaryColor = card.category === 'SPELL' ? 0x10b981 : 0xd946ef;
      const accentColor = card.category === 'SPELL' ? 0xfacc15 : 0x38bdf8;
      const primaryMat = new THREE.MeshPhysicalMaterial({
        color: primaryColor,
        emissive: primaryColor,
        emissiveIntensity: 0.48,
        metalness: 0.55,
        roughness: 0.22,
        clearcoat: 0.7,
        transparent: true,
        opacity: 0.9,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.65,
        metalness: 0.85,
        roughness: 0.18,
      });
      this.currentSculpt = buildSpellTrap3DHologramProp(card, primaryMat, accentMat);
      this.currentParts = null;
    } else {
      const parts = buildBespoke3DHologramSculpture(card, bp, 1.0, false, 2, 0);
      this.currentSculpt = parts.root;
      this.currentParts = parts;
    }

    // Center & scale cleanly above pedestal
    this.currentSculpt.position.set(0, 0.56, 0);
    const scaleBoost = isSpellTrap ? 1.55 : 1.42;
    this.currentSculpt.scale.setScalar(scaleBoost);

    // Record original local positions of immediate children (or bodyGroup children) for smooth exploded-view inspection
    const explodeSource = this.currentParts?.bodyGroup ?? this.currentSculpt;
    for (const child of explodeSource.children) {
      this.partOriginals.set(child, child.position.clone());
    }
    this.currentSculpt.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).castShadow = !this.isSoftwareGl;
      }
    });

    this.subjectHolder.add(this.currentSculpt);
    this.currentExplode = 0;
    this.applyRenderModeToSculpt();
    this.requestSoftRender();
  }

  public setAtmosphere(atmo: ShowcaseAtmosphere): void {
    const pal = ATMOSPHERES[atmo];
    this.scene.background = new THREE.Color(pal.bg);
    this.scene.fog = new THREE.FogExp2(pal.fog, 0.048);
    this.keyLight.color.setHex(pal.keyColor);
    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.accentLightA.color.setHex(pal.accent);
    this.accentLightB.color.setHex(pal.secondary);
    if (this.softboxKey) this.softboxKey.color.setHex(pal.keyColor);
    if (this.softboxRim) this.softboxRim.color.setHex(pal.accent);
    this.emitterCoreMat.emissive.setHex(pal.accent);
    this.pylonLensMat.emissive.setHex(pal.accent);
    (this.outerRingMesh.material as THREE.MeshStandardMaterial).color.setHex(pal.accent);
    (this.outerRingMesh.material as THREE.MeshStandardMaterial).emissive.setHex(pal.accent);
    (this.innerRingMesh.material as THREE.MeshStandardMaterial).color.setHex(pal.secondary);
    (this.innerRingMesh.material as THREE.MeshStandardMaterial).emissive.setHex(pal.secondary);
    (this.particlesInstanced.material as THREE.MeshBasicMaterial).color.setHex(pal.accent);
    this.requestSoftRender();
  }

  public setRenderMode(mode: HoloRenderModeId): void {
    this.renderMode = mode;
    this.applyRenderModeToSculpt();
    this.requestSoftRender();
  }

  private applyRenderModeToSculpt(): void {
    const isWire = this.renderMode === 'holo_wireframe';
    if (this.currentSculpt) {
      this.currentSculpt.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) {
            for (const m of mat) {
              if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = isWire;
            }
          } else if (mat && 'wireframe' in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = isWire;
          }
        }
      });
    }
    this.applyRenderModeUniforms();
  }

  private applyRenderModeUniforms(): void {
    if (!this.currentParts) return;
    const u = this.currentParts.uniforms;
    if (this.renderMode === 'museum_pbr') {
      if (u.uHoloScanStrength) u.uHoloScanStrength.value = 0.0;
      u.uHoloRimIntensity.value = 0.06;
    } else if (this.renderMode === 'holo_wireframe') {
      if (u.uHoloScanStrength) u.uHoloScanStrength.value = 1.25;
      u.uHoloRimIntensity.value = 2.1;
    } else {
      if (u.uHoloScanStrength) u.uHoloScanStrength.value = 1.0;
    }
  }

  public setExplodeAmount(value: number): void {
    this.targetExplode = Math.max(0, Math.min(1, value));
    if (this.isSoftwareGl) {
      this.currentExplode = this.targetExplode;
      this.requestSoftRender();
    }
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    this.requestSoftRender();
  }

  public setPose(pose: ShowcasePose): void {
    this.pose = pose;
    this.requestSoftRender();
  }

  public setCameraPreset(preset: ShowcaseCameraPreset): void {
    const p = CAMERA_PRESETS[preset];
    _camGoal.set(...p.pos);
    _targetGoal.set(...p.target);
    if (this.isSoftwareGl) {
      this.camera.position.copy(_camGoal);
      this.controls.target.copy(_targetGoal);
      this.controls.update();
      this.requestSoftRender();
    } else {
      this.cameraTransitionActive = true;
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(240, this.container.clientWidth);
    const height = Math.max(200, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.requestSoftRender();
  }

  private requestSoftRender(): void {
    if (!this.isSoftwareGl || this.disposed) return;
    if (this.dirty) return;
    this.dirty = true;
    window.clearTimeout(this.frameId);
    this.frameId = window.setTimeout(() => this.renderOnceSoftware(), 16);
  }

  private renderOnceSoftware(): void {
    if (this.disposed) return;
    this.dirty = false;
    this.updateSceneStep(0.016, this.clock.getElapsedTime() + 0.45);
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
            window.setTimeout(poll, 10);
          } else {
            gl.deleteSync(sync);
          }
        };
        window.setTimeout(poll, 4);
      }
    }
  }

  private updateSceneStep(dt: number, t: number): void {

    // Smooth camera preset damping (cancels on arrival or user drag)
    if (this.cameraTransitionActive) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(_camGoal, alpha);
      this.controls.target.lerp(_targetGoal, alpha);
      if (
        this.camera.position.distanceToSquared(_camGoal) < 0.002 &&
        this.controls.target.distanceToSquared(_targetGoal) < 0.002
      ) {
        this.cameraTransitionActive = false;
      }
    }

    this.controls.update();

    // Counter-rotate emitter rings
    this.outerRingMesh.rotation.z = t * 0.45;
    this.innerRingMesh.rotation.z = -t * 0.72;
    this.emitterCoreMat.emissiveIntensity = 1.2 + Math.sin(t * 2.6) * 0.28;

    // Gentle turntable rotation
    if (this.autoRotate) {
      this.subjectHolder.rotation.y += dt * 0.42;
    }

    // Animate procedural 3D monster sculpture
    if (this.currentParts && this.currentBlueprint) {
      const animState: HoloAnimState =
        this.pose === 'ATTACK'
          ? 'ATTACK_CHOREOGRAPHY'
          : this.pose === 'SUMMON'
            ? 'ENTERING'
            : this.pose === 'GUARD'
              ? 'GUARD_IMPACT'
              : 'IDLE';
      animateBespoke3DHologram(this.currentParts, this.currentBlueprint, {
        elapsed: t,
        dt,
        zoneIndex: 2,
        state: animState,
        stateProgress: (t * 0.62) % 1,
        isAttacking: this.pose === 'ATTACK',
        isDefense: this.pose === 'GUARD',
        isHoveredOrInspected: this.targetExplode > 0.05,
        isReadyToAttack: this.pose === 'ATTACK',
      });
      this.applyRenderModeUniforms();
    } else if (this.currentSculpt) {
      this.currentSculpt.position.y = 0.56 + Math.sin(t * 2.1) * 0.08;
    }

    // Damped exploded solid-vision view
    this.currentExplode = THREE.MathUtils.damp(this.currentExplode, this.targetExplode, 6.5, dt);
    if (this.currentSculpt && this.partOriginals.size > 0) {
      let idx = 0;
      for (const [child, orig] of this.partOriginals.entries()) {
        const angle = idx * 1.15;
        _scratchDir.set(Math.cos(angle) * 0.52, 0.22 + (idx % 4) * 0.18, Math.sin(angle) * 0.52);
        child.position.set(
          orig.x + _scratchDir.x * this.currentExplode,
          orig.y + _scratchDir.y * this.currentExplode,
          orig.z + _scratchDir.z * this.currentExplode
        );
        idx += 1;
      }
    }

    // Update instanced floating Solid-Vision energy motes (zero GC)
    for (let i = 0; i < this.particleSeeds.length; i++) {
      const s = this.particleSeeds[i];
      const ang = s.angle + t * s.speed;
      _pPos.set(
        Math.cos(ang) * s.radius,
        ((s.y + t * 0.22) % 3.4) + 0.35,
        Math.sin(ang) * s.radius
      );
      _pQuat.setFromAxisAngle(_yAxis, ang * 1.7);
      _pScl.setScalar(s.scale * (0.75 + 0.25 * Math.sin(t * 2.5 + i)));
      _pMat4.compose(_pPos, _pQuat, _pScl);
      this.particlesInstanced.setMatrixAt(i, _pMat4);
    }
    this.particlesInstanced.instanceMatrix.needsUpdate = true;
  }

  private readonly tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    this.updateSceneStep(dt, t);
    this.renderer.render(this.scene, this.camera);
    this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
