import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { getCard, getOfficialCardArtUrl, OFFICIAL_CARD_BACK_URL } from './cardDatabase';
import {
  ArticulatedHoloParts,
  HoloAnimContext,
  HoloAnimState,
  HoloSculptBlueprint,
  animateBespoke3DHologram,
  buildBespoke3DHologramSculpture,
  buildSpellTrap3DHologramProp,
  getHoloSculptBlueprint,
} from './holoSculptures3D';
import {
  ArenaUniverseConfig,
  UniverseWorldHandles,
  animateUniverseWorld,
  buildCompleteUniverseWorld,
  createUniversePlaymatTexture,
  disposeUniverseWorld,
  getArenaUniverseConfig,
} from './arenaUniverses3D';
import { ArenaSkinId, CompanionId, DuelState, FieldMonsterSlot, MonsterAttribute } from './types';
import vfxMagicCircleUrl from '../assets/images/vfx_magic_circle_1796671097180.jpg';
import vfxSwordSlashUrl from '../assets/images/vfx_sword_slash_1796671098006.jpg';
import vfxGlassShatterUrl from '../assets/images/vfx_glass_shatter_1796671098111.jpg';
import vfxDivinePillarUrl from '../assets/images/vfx_divine_pillar_1796671100461.jpg';
import vfxElementalAuraUrl from '../assets/images/vfx_elemental_aura_1796671101019.jpg';
import vfxGoldenBurstUrl from '../assets/images/vfx_golden_burst_1796669127144.jpg';
import vfxImpactHitsparksUrl from '../assets/images/vfx_impact_hitsparks_1796673700655.jpg';
import vfxEnergyWaveUrl from '../assets/images/vfx_energy_wave_1796673702928.jpg';

const ATTRIBUTE_AURA_COLORS: Record<MonsterAttribute, string> = {
  FEU: '#ff5a1f',
  EAU: '#38bdf8',
  TÉNÈBRES: '#a855f7',
  LUMIÈRE: '#fde047',
  VENT: '#34d399',
  TERRE: '#d97706',
  DIVIN: '#facc15',
};

export type BoardDropKind = 'MONSTER' | 'ST' | 'FIELD';

export type ArenaCameraPreset = 'TACTICAL' | 'DUELIST_POV' | 'CINEMATIC_LOW' | 'AERIAL';

export interface BoardDropZone {
  kind: BoardDropKind;
  index: number;
}

export interface DragPreviewInput {
  cardId: string;
  clientX: number;
  clientY: number;
  allowedKinds: BoardDropKind[];
  occupiedMonsters: boolean[];
  occupiedSt: boolean[];
  faceDown?: boolean;
}

interface DragZonePad3D {
  kind: BoardDropKind;
  index: number;
  x: number;
  z: number;
  group: THREE.Group;
  fillMat: THREE.MeshBasicMaterial;
  borderMat: THREE.MeshBasicMaterial;
}

interface HoloCombatAnim {
  mode: 'LUNGE' | 'CAST' | 'RECOIL';
  elapsed: number;
  duration: number;
  origin: THREE.Vector3;
  target: THREE.Vector3;
}

interface ActiveHologram {
  key: string;
  cardId: string;
  owner: 'player' | 'opponent';
  zoneIndex: number;
  faceDown: boolean;
  positionMode: 'ATK' | 'DEF';
  isGlitched: boolean;
  group: THREE.Group;
  holoStageGroup?: THREE.Group;
  holoMaterials: THREE.ShaderMaterial[];
  rings: THREE.Mesh[];
  auraMesh?: THREE.Mesh;
  blueprint: HoloSculptBlueprint;
  sculptParts?: ArticulatedHoloParts;
  spawnProgress: number;
  enterElapsed: number;
  enterDuration: number;
  guardImpactTimer: number;
  canAttack: boolean;
  baseX: number;
  baseY: number;
  baseZ: number;
  combatAnim?: HoloCombatAnim;
}

interface DyingHologram {
  holo: ActiveHologram;
  elapsed: number;
  duration: number;
  gyPos: THREE.Vector3;
  shatterColor: string;
  elementAccent: string;
  isBossDeath: boolean;
  midBurstTriggered: boolean;
}

interface ActiveSpellCard3D {
  key: string;
  cardId: string;
  faceDown: boolean;
  mesh: THREE.Mesh;
  holoPropGroup?: THREE.Group;
}

interface ActiveBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ActiveVfxEffect {
  object: THREE.Object3D;
  materials: THREE.Material[];
  kind: 'circle' | 'slash' | 'explosion' | 'divine' | 'lightning' | 'shatterFlash' | 'hitspark' | 'energyWave';
  life: number;
  maxLife: number;
  baseScale: number;
  targetScale: number;
  startY: number;
  endY: number;
  spinSpeed: number;
  billboard: boolean;
  slashAngle?: number;
}

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

interface GlassShardSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotAxis: THREE.Vector3;
  rotAngle: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  scale: number;
  targetGyPos?: THREE.Vector3;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02);
const _hitPoint = new THREE.Vector3();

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHologramShaderMaterial(
  hexColor: string,
  opacity = 0.78,
  baseGlitch = 0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
      uGlitch: { value: baseGlitch },
      uHitFlash: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uGlitch;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec2 vUv;

      void main() {
        vec3 pos = position;
        float scan = sin(pos.y * 20.0 - uTime * 8.5);
        float crack = sin(pos.y * 46.0 + uTime * 24.0) * step(0.62, fract(uTime * 3.9));
        pos.x += (scan * 0.007 + crack * 0.065 * uGlitch) * (1.0 + uGlitch * 3.6);
        vLocalY = pos.y;
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uGlitch;
      uniform float uHitFlash;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLocalY;
      varying vec2 vUv;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndv, 1.75);
        float rimSharp = pow(1.0 - ndv, 3.6);

        // Micro Solid-Vision scanlines & upward holographic energy pulse
        float scanlines = 0.78 + 0.22 * sin(vLocalY * 42.0 - uTime * 9.2);
        float hexLattice = 0.92 + 0.08 * sin(vWorldPos.x * 26.0 + vLocalY * 18.0) * cos(vWorldPos.z * 26.0 - vLocalY * 18.0);
        float pulseBand = smoothstep(0.84, 1.0, sin(vLocalY * 4.4 - uTime * 3.1));

        // Chromatic Fresnel edge dispersion (gold-cyan spectral prism rim)
        vec3 prismRim = mix(vec3(0.28, 0.92, 1.0), vec3(1.0, 0.88, 0.42), 0.5 + 0.5 * sin(vLocalY * 6.0 - uTime * 2.5));
        vec3 glitchTint = mix(uColor, vec3(1.0, 0.24, 0.38), clamp(uGlitch * 0.72, 0.0, 0.72));
        vec3 coreColor = mix(glitchTint * 0.82, vec3(0.97, 0.99, 1.0), fresnel * 0.74 + pulseBand * 0.44);
        coreColor += prismRim * rimSharp * 0.65;

        // 50ms fighting-game white hit-flash on direct combat recoil
        coreColor = mix(coreColor, vec3(1.0, 0.98, 0.92), clamp(uHitFlash, 0.0, 1.0));
        float alpha = clamp((0.38 + fresnel * 0.62 + pulseBand * 0.24 + uHitFlash * 0.35) * scanlines * hexLattice * uOpacity, 0.24, 0.96);

        gl_FragColor = vec4(coreColor + glitchTint * uGlitch * 0.42, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export class HoloArenaScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private lastNow = performance.now();
  private elapsed = 0;
  private isSoftwareGl: boolean;
  private contextLost = false;
  private frameId = 0;
  private disposed = false;
  private contactShadowTex: THREE.CanvasTexture;

  // Live 3D Battle Phase Targeting Laser Arc (Zero-GC pre-allocated geometry)
  private targetArcGroup = new THREE.Group();
  private targetArcLine!: THREE.Line;
  private targetArcPositions = new Float32Array(25 * 3);
  private targetArcMat!: THREE.LineBasicMaterial;
  private targetReticleRing!: THREE.Mesh;
  private targetReticleInner!: THREE.Mesh;
  private targetEnergyBead!: THREE.Mesh;
  private targetArcActive = false;
  private targetArcOrigin = new THREE.Vector3();
  private targetArcEnd = new THREE.Vector3();
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  private holograms = new Map<string, ActiveHologram>();
  private dyingHolograms: DyingHologram[] = [];
  private hoveredMonsterZone: { owner: 'player' | 'opponent'; zoneIndex: number } | null = null;
  private spellMeshes = new Map<string, ActiveSpellCard3D>();
  private holoRoot = new THREE.Group();
  private fxRoot = new THREE.Group();
  private arenaRoot = new THREE.Group();
  private companionGroup = new THREE.Group();
  private beams: ActiveBeam[] = [];
  private activeVfx: ActiveVfxEffect[] = [];
  private textureLoader = new THREE.TextureLoader();
  private cardTextures = new Map<string, THREE.Texture>();
  private cardBackTex: THREE.Texture;
  private vfxTextures: {
    magicCircle: THREE.Texture;
    swordSlash: THREE.Texture;
    glassShatter: THREE.Texture;
    divinePillar: THREE.Texture;
    elementalAura: THREE.Texture;
    goldenBurst: THREE.Texture;
    impactHitsparks: THREE.Texture;
    energyWave: THREE.Texture;
  };

  // Dynamic Universe-Swappable Arena Architecture & Lighting Handles
  private overheadHaloRing: THREE.Group | null = null;
  private haloOuterMat: THREE.MeshBasicMaterial | null = null;
  private haloInnerMat: THREE.MeshBasicMaterial | null = null;
  private platformMat: THREE.MeshStandardMaterial | null = null;
  private platformSkirtMat: THREE.MeshStandardMaterial | null = null;
  private railMat: THREE.MeshStandardMaterial | null = null;
  private universeWorldHandles: UniverseWorldHandles | null = null;

  // Dynamic 3D Deck / Extra / Graveyard physical card stacks
  private stackMeshes: {
    pDeck?: THREE.Mesh;
    pExtra?: THREE.Mesh;
    pGy?: THREE.Mesh;
    oDeck?: THREE.Mesh;
    oExtra?: THREE.Mesh;
    oGy?: THREE.Mesh;
  } = {};

  private readonly PARTICLE_COUNT = 84;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];

  // Pooled 3D Crystalline Glass Shatter Shards (Zero-GC dispersion on monster death)
  private readonly SHARD_COUNT = 64;
  private glassShardMesh: THREE.InstancedMesh;
  private glassShards: GlassShardSlot[] = [];

  // Master Duel elevated angled camera + fighting-game FOV punch + Free Orbit & 3D Inspection Zoom
  private baseCamPos = new THREE.Vector3(0, 6.7, 10.6);
  private baseCamTarget = new THREE.Vector3(0, 0.72, 0.1);
  private baseFov = 40;
  private fovPunch = 0;
  private cinematicTimer = 0;
  private cinematicFocus = new THREE.Vector3(0, 1.2, 1.0);
  private cinematicEnabled = true;
  private reducedMotion = false;
  private hitstopTimer = 0;
  private trauma = 0;
  private introFlyInTimer = 1.45;
  private readonly introFlyInDuration = 1.45;
  private slowMoTimer = 0;

  // Free 3D Orbit Camera, Presets & Hologram Inspection Zoom State
  private cameraPreset: ArenaCameraPreset = 'TACTICAL';
  private orbitYaw = 0;
  private orbitPitch = 0;
  private orbitZoom = 1.0;
  private companionMaterials: THREE.ShaderMaterial[] = [];
  private inspectedZone: { owner: 'player' | 'opponent'; zoneIndex: number; cardId: string } | null =
    null;

  // Reactive <2000 LP Critical Arena Destruction & Storm Lighting
  private isCriticalLpArena = false;
  private criticalCrackGroup = new THREE.Group();
  private criticalCrackMats: THREE.MeshBasicMaterial[] = [];
  private criticalStormCooldown = 1.5;
  private hemiLight: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private warmCoreLight: THREE.PointLight | null = null;
  private rimLight1: THREE.PointLight | null = null;
  private rimLight2: THREE.PointLight | null = null;

  private currentSkin: ArenaSkinId = 'millennium_gold';
  private currentCompanion: CompanionId = 'none';
  private lastProcessedEventId: string | null = null;
  private matMesh: THREE.Mesh | null = null;

  // =========================================================================
  // PHYSICAL 3D CARD DRAG & DROP SYSTEM (Zero-GC raycasting + 3D board pads)
  // =========================================================================
  private dragRoot = new THREE.Group();
  private dragCardGroup = new THREE.Group();
  private dragCardTopMat!: THREE.MeshBasicMaterial;
  private dragCardRimMat!: THREE.MeshBasicMaterial;
  private dragShadowMesh!: THREE.Mesh;
  private dragShadowMat!: THREE.MeshBasicMaterial;
  private dragLockBeamGroup = new THREE.Group();
  private dragLockRing!: THREE.Mesh;
  private dragLockBeamMat!: THREE.MeshBasicMaterial;
  private dragPads: DragZonePad3D[] = [];
  private dragSlamRingMesh!: THREE.Mesh;
  private dragSlamRingMat!: THREE.MeshBasicMaterial;

  private dragActive = false;
  private dragCurrentCardId: string | null = null;
  private dragCurrentFaceDown = false;
  private dragTargetPos = new THREE.Vector3(0, 1.75, 2.5);
  private dragLastPos = new THREE.Vector3(0, 1.75, 2.5);
  private dragHoveredZone: BoardDropZone | null = null;
  private dragSlamTimer = 0;
  private readonly dragSlamDuration = 0.26;
  private dragSlamStartY = 0.62;
  private dragSlamTargetX = 0;
  private dragSlamTargetZ = 1.62;
  private dragSlamRingTimer = 0;
  private universeDecorGroup = new THREE.Group();
  private pGyTopCardId: string | null = null;
  private oGyTopCardId: string | null = null;

  constructor(
    container: HTMLElement,
    initialSkin: ArenaSkinId = 'millennium_gold',
    initialCompanion: CompanionId = 'none'
  ) {
    this.container = container;
    this.currentSkin = initialSkin;
    this.isSoftwareGl = detectSoftwareGl();
    const loadedBackTex = this.textureLoader.load(OFFICIAL_CARD_BACK_URL);
    loadedBackTex.colorSpace = THREE.SRGBColorSpace;
    this.cardBackTex = loadedBackTex;
    const loadVfxTex = (url: string) => {
      const tex = this.textureLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    this.vfxTextures = {
      magicCircle: loadVfxTex(vfxMagicCircleUrl),
      swordSlash: loadVfxTex(vfxSwordSlashUrl),
      glassShatter: loadVfxTex(vfxGlassShatterUrl),
      divinePillar: loadVfxTex(vfxDivinePillarUrl),
      elementalAura: loadVfxTex(vfxElementalAuraUrl),
      goldenBurst: loadVfxTex(vfxGoldenBurstUrl),
      impactHitsparks: loadVfxTex(vfxImpactHitsparksUrl),
      energyWave: loadVfxTex(vfxEnergyWaveUrl),
    };

    this.scene = new THREE.Scene();
    const uniCfg = getArenaUniverseConfig(initialSkin);
    this.scene.background = new THREE.Color(uniCfg.sky.bgHex);
    this.scene.fog = new THREE.FogExp2(uniCfg.sky.fogHex, uniCfg.sky.fogDensity);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    const aspect = width / height;
    this.applyAspectCameraFraming(aspect);
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.1, 160);
    this.camera.position.set(0, 17.5, 19.5);
    this.camera.lookAt(0, 1.5, -1.0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = uniCfg.lighting.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.cardBackTex.anisotropy = maxAniso;
    this.contactShadowTex = createContactShadowTexture();

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.lastNow = performance.now();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // GPU-only Selective Cinematic Bloom Pipeline (EffectComposer + UnrealBloomPass + OutputPass)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(160, Math.floor(width / 2)), Math.max(120, Math.floor(height / 2))),
        0.38,
        0.46,
        0.82
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.setupLighting(uniCfg);
    this.buildMasterDuelArena(uniCfg);
    this.buildDragPreviewSystem();
    this.buildTargetArcSystem();
    this.scene.add(this.arenaRoot);
    this.scene.add(this.holoRoot);
    this.scene.add(this.fxRoot);
    this.scene.add(this.companionGroup);
    this.scene.add(this.dragRoot);
    this.scene.add(this.targetArcGroup);
    this.setCompanion(initialCompanion);

    // Pooled holographic particle shards (Zero GC)
    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Pooled 3D Glass/Crystal Shatter Prisms (monster destruction)
    const glassGeo = new THREE.TetrahedronGeometry(0.16, 0);
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glassShardMesh = new THREE.InstancedMesh(glassGeo, glassMat, this.SHARD_COUNT);
    this.glassShardMesh.frustumCulled = false;
    for (let i = 0; i < this.SHARD_COUNT; i++) {
      this.glassShards.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotAxis: new THREE.Vector3(1, 0, 0),
        rotAngle: 0,
        rotSpeed: 6,
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.glassShardMesh.setMatrixAt(i, _mat4);
    }
    this.glassShardMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.glassShardMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastNow = performance.now();
  }

  public start(): void {
    if (this.disposed || this.frameId !== 0) return;
    this.lastNow = performance.now();
    this.tick();
  }

  public setOptions(opts: {
    cinematicCam: boolean;
    reducedMotion: boolean;
    companion: CompanionId;
  }): void {
    this.cinematicEnabled = opts.cinematicCam;
    this.reducedMotion = opts.reducedMotion;
    if (opts.reducedMotion) {
      this.introFlyInTimer = 0;
      this.slowMoTimer = 0;
    }
    if (opts.companion !== this.currentCompanion) {
      this.setCompanion(opts.companion);
    }
  }

  public triggerArenaIntroFlyIn(): void {
    if (this.disposed || this.reducedMotion) return;
    this.introFlyInTimer = this.introFlyInDuration;
    this.camera.position.set(0, 17.5, 19.5);
  }

  public triggerLethalSlowMo(focusPoint?: THREE.Vector3): void {
    if (this.disposed || this.reducedMotion) return;
    this.slowMoTimer = 1.3;
    this.hitstopTimer = 0.11;
    this.trauma = 1.0;
    this.fovPunch = -6.5;
    if (focusPoint && this.cinematicEnabled) {
      this.cinematicFocus.set(focusPoint.x, 1.35, focusPoint.z);
      this.cinematicTimer = 1.45;
    }
  }

  private setCompanion(companion: CompanionId): void {
    this.currentCompanion = companion;
    this.companionMaterials = [];
    while (this.companionGroup.children.length > 0) {
      const child = this.companionGroup.children[0];
      this.companionGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    if (companion === 'none') return;

    const color =
      companion === 'kuriboh'
        ? '#f59e0b'
        : companion === 'bebe_dragon'
          ? '#fb923c'
          : '#e879f9';
    const mat = createHologramShaderMaterial(color, 0.88);
    this.companionMaterials.push(mat);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.6,
    });

    if (companion === 'kuriboh') {
      // Composite 10-part holographic Kuriboh mascot (fluffy body + tufted crown + ears + wings + eyes + paws)
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), mat);
      body.position.y = 0.76;
      this.companionGroup.add(body);

      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 6), accentMat);
      tuft.position.set(0, 1.18, 0);
      this.companionGroup.add(tuft);

      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 5), mat);
        ear.position.set(side * 0.26, 1.06, 0.04);
        ear.rotation.z = -side * 0.42;
        this.companionGroup.add(ear);

        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.04), accentMat);
        wing.position.set(side * 0.46, 0.82, -0.08);
        wing.rotation.z = side * 0.32;
        this.companionGroup.add(wing);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), eyeMat);
        eye.position.set(side * 0.14, 0.82, 0.35);
        this.companionGroup.add(eye);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), accentMat);
        paw.position.set(side * 0.2, 0.44, 0.12);
        this.companionGroup.add(paw);
      }
    } else if (companion === 'bebe_dragon') {
      // Composite 10-part holographic Bébé Dragon (torso + head + snout + horns + twin wings + tail)
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 6, 12), mat);
      torso.position.set(0, 0.72, 0);
      torso.rotation.x = 0.24;
      this.companionGroup.add(torso);

      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mat);
      head.position.set(0, 1.04, 0.18);
      this.companionGroup.add(head);

      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), accentMat);
      snout.position.set(0, 0.98, 0.36);
      this.companionGroup.add(snout);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.54, 6), accentMat);
      tail.position.set(0, 0.56, -0.34);
      tail.rotation.x = -1.15;
      this.companionGroup.add(tail);

      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), eyeMat);
        horn.position.set(side * 0.12, 1.24, 0.12);
        horn.rotation.z = -side * 0.25;
        this.companionGroup.add(horn);

        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 4), accentMat);
        wing.position.set(side * 0.42, 0.88, -0.06);
        wing.rotation.z = -side * 1.1;
        this.companionGroup.add(wing);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
        eye.position.set(side * 0.11, 1.07, 0.34);
        this.companionGroup.add(eye);
      }
    } else {
      // Composite 9-part Arcane Magicienne Crystal Orb (crystal core + crown hat + dual gyro rings + 4 orbiting mana gems)
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), mat);
      core.position.y = 0.84;
      this.companionGroup.add(core);

      const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24), accentMat);
      hatBrim.rotation.x = Math.PI / 2;
      hatBrim.position.y = 1.12;
      this.companionGroup.add(hatBrim);

      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 8), accentMat);
      hatCone.position.set(0, 1.32, 0);
      hatCone.rotation.z = 0.14;
      this.companionGroup.add(hatCone);

      const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 28), eyeMat);
      gyroRing.position.y = 0.84;
      gyroRing.rotation.x = 0.72;
      this.companionGroup.add(gyroRing);

      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), eyeMat);
        gem.position.set(Math.cos(ang) * 0.48, 0.84, Math.sin(ang) * 0.48);
        this.companionGroup.add(gem);
      }
    }

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.028, 8, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.25;
    this.companionGroup.add(halo);
    this.companionGroup.position.set(-6.05, 0.15, 2.35);
  }

  private setupLighting(cfg: ArenaUniverseConfig): void {
    const lt = cfg.lighting;
    const hemi = new THREE.HemisphereLight(lt.hemiSky, lt.hemiGround, lt.hemiIntensity);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const key = new THREE.DirectionalLight(lt.keyColor, lt.keyIntensity);
    key.position.set(lt.keyPos[0], lt.keyPos[1], lt.keyPos[2]);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -11;
      key.shadow.camera.right = 11;
      key.shadow.camera.top = 11;
      key.shadow.camera.bottom = -11;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    this.scene.add(key);
    this.keyLight = key;

    const rim = new THREE.PointLight(lt.rim1Color, lt.rim1Intensity, 36, 1.4);
    rim.position.set(-8.5, 6.2, -6.5);
    this.scene.add(rim);
    this.rimLight1 = rim;

    const rim2 = new THREE.PointLight(lt.rim2Color, lt.rim2Intensity, 36, 1.4);
    rim2.position.set(8.5, 6.2, -6.5);
    this.scene.add(rim2);
    this.rimLight2 = rim2;

    const warmCore = new THREE.PointLight(lt.coreColor, lt.coreIntensity, 26, 1.6);
    warmCore.position.set(0, 4.8, 0);
    this.scene.add(warmCore);
    this.warmCoreLight = warmCore;
  }

  /**
   * Free 3D Orbit Camera & Hologram Inspection Controls:
   * - Drag on empty arena to rotate 360° around the playmat or around the inspected 3D monster
   * - Double-click / double-tap a monster to lock close-up 3D inspection zoom
   */
  public adjustCameraOrbit(deltaYawRad: number, deltaPitchRad: number, deltaZoom = 0): void {
    this.orbitYaw = Math.max(-Math.PI * 0.85, Math.min(Math.PI * 0.85, this.orbitYaw + deltaYawRad));
    this.orbitPitch = Math.max(-0.42, Math.min(0.48, this.orbitPitch + deltaPitchRad));
    if (deltaZoom !== 0) {
      this.orbitZoom = Math.max(0.52, Math.min(1.42, this.orbitZoom + deltaZoom));
    }
  }

  public resetCameraOrbit(): void {
    this.cameraPreset = 'TACTICAL';
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
    this.inspectedZone = null;
  }

  public setCameraPreset(preset: ArenaCameraPreset): void {
    this.cameraPreset = preset;
    this.inspectedZone = null;
    if (preset === 'TACTICAL') {
      this.orbitYaw = 0;
      this.orbitPitch = 0;
      this.orbitZoom = 1.0;
    } else if (preset === 'DUELIST_POV') {
      this.orbitYaw = 0.08;
      this.orbitPitch = -0.24;
      this.orbitZoom = 0.84;
    } else if (preset === 'CINEMATIC_LOW') {
      this.orbitYaw = -0.22;
      this.orbitPitch = -0.32;
      this.orbitZoom = 0.76;
    } else if (preset === 'AERIAL') {
      this.orbitYaw = 0;
      this.orbitPitch = 0.44;
      this.orbitZoom = 1.06;
    }
  }

  public getCameraPreset(): ArenaCameraPreset {
    return this.cameraPreset;
  }

  public inspectHologramZone(
    owner: 'player' | 'opponent',
    zoneIndex: number,
    cardId: string
  ): void {
    this.inspectedZone = { owner, zoneIndex, cardId };
    this.orbitYaw = 0;
    this.orbitPitch = -0.06;
    this.orbitZoom = 0.72;
  }

  public clearInspectedHologram(): void {
    this.inspectedZone = null;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
  }

  public getInspectedHologramZone(): {
    owner: 'player' | 'opponent';
    zoneIndex: number;
    cardId: string;
  } | null {
    return this.inspectedZone;
  }

  public setHoveredMonsterZone(
    zone: { owner: 'player' | 'opponent'; zoneIndex: number } | null
  ): void {
    this.hoveredMonsterZone = zone;
  }

  private buildTargetArcSystem(): void {
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(this.targetArcPositions, 3));
    this.targetArcMat = new THREE.LineBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.targetArcLine = new THREE.Line(arcGeo, this.targetArcMat);
    this.targetArcLine.frustumCulled = false;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.targetReticleRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), ringMat);
    this.targetReticleRing.rotation.x = -Math.PI / 2;
    this.targetReticleRing.position.y = 0.08;

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.targetReticleInner = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 6), innerMat);
    this.targetReticleInner.rotation.x = -Math.PI / 2;
    this.targetReticleInner.position.y = 0.09;

    const beadMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.targetEnergyBead = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beadMat);

    this.targetArcGroup.add(
      this.targetArcLine,
      this.targetReticleRing,
      this.targetReticleInner,
      this.targetEnergyBead
    );
    this.targetArcGroup.visible = false;
  }

  /**
   * Displays a real-time 3D curved Solid-Vision targeting laser arc during Battle Phase
   * from the selected allied attacker to the hovered enemy monster (or opponent direct zone).
   */
  public setAttackTargetLine(
    attackerSlotIndex: number | null,
    target: number | 'DIRECT' | null
  ): void {
    if (attackerSlotIndex === null || target === null) {
      this.targetArcActive = false;
      this.targetArcGroup.visible = false;
      return;
    }
    const start = this.getMonsterZoneWorldPosition('player', attackerSlotIndex);
    const end =
      target === 'DIRECT'
        ? _vec3A.set(0, 0.55, -3.55)
        : this.getMonsterZoneWorldPosition('opponent', target);

    this.targetArcOrigin.set(start.x, 1.05, start.z);
    this.targetArcEnd.set(end.x, target === 'DIRECT' ? 0.85 : 1.05, end.z);
    this.targetArcMat.color.setHex(target === 'DIRECT' ? 0xfacc15 : 0xf43f5e);

    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = this.targetArcOrigin.x + (this.targetArcEnd.x - this.targetArcOrigin.x) * t;
      const z = this.targetArcOrigin.z + (this.targetArcEnd.z - this.targetArcOrigin.z) * t;
      const lift = Math.sin(t * Math.PI) * 1.45;
      const y = this.targetArcOrigin.y + (this.targetArcEnd.y - this.targetArcOrigin.y) * t + lift;
      this.targetArcPositions[i * 3] = x;
      this.targetArcPositions[i * 3 + 1] = y;
      this.targetArcPositions[i * 3 + 2] = z;
    }
    (this.targetArcLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.targetReticleRing.position.set(this.targetArcEnd.x, 0.08, this.targetArcEnd.z);
    this.targetReticleInner.position.set(this.targetArcEnd.x, 0.095, this.targetArcEnd.z);

    this.targetArcActive = true;
    this.targetArcGroup.visible = true;
  }

  public isCameraModified(): boolean {
    return (
      this.inspectedZone !== null ||
      Math.abs(this.orbitYaw) > 0.02 ||
      Math.abs(this.orbitPitch) > 0.02 ||
      Math.abs(this.orbitZoom - 1.0) > 0.03
    );
  }

  /**
   * Raycasts from client screen coordinates to detect if the user double-clicked/tapped
   * a 3D monster hologram on the board.
   */
  public pickMonsterZoneAtClientPoint(
    clientX: number,
    clientY: number
  ): { owner: 'player' | 'opponent'; zoneIndex: number; cardId: string } | null {
    if (this.disposed) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    // Check intersection with elevated hologram meshes first
    let bestHolo: ActiveHologram | null = null;
    let bestDist = Infinity;
    this.holograms.forEach((holo) => {
      if (holo.faceDown) return;
      const worldCenter = new THREE.Vector3(holo.baseX, 1.15, holo.baseZ);
      const distToRay = _raycaster.ray.distanceToPoint(worldCenter);
      if (distToRay < 1.15 && distToRay < bestDist) {
        bestDist = distToRay;
        bestHolo = holo;
      }
    });

    if (bestHolo) {
      const picked = bestHolo as ActiveHologram;
      return {
        owner: picked.owner,
        zoneIndex: picked.zoneIndex,
        cardId: picked.cardId,
      };
    }
    return null;
  }

  private buildMasterDuelArena(cfg: ArenaUniverseConfig): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const pl = cfg.platform;

    // 1. Subtle Ground-Perimeter Arena Halo Ring (frames the duel stage cleanly without slicing across the playmat!)
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, -0.32, 0);
    this.haloOuterMat = new THREE.MeshBasicMaterial({
      color: pl.haloOuterColor,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(8.9, 0.06, 8, 64), this.haloOuterMat);
    outerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(outerHalo);

    this.haloInnerMat = new THREE.MeshBasicMaterial({
      color: pl.haloInnerColor,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(8.45, 0.035, 8, 48), this.haloInnerMat);
    innerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(innerHalo);
    this.overheadHaloRing = haloGroup;
    this.arenaRoot.add(haloGroup);

    // 2. Raised Master Duel Stage Platform & Skirt (dynamically re-materialized per universe!)
    this.platformMat = new THREE.MeshStandardMaterial({
      color: pl.slabColor,
      roughness: pl.slabRoughness,
      metalness: pl.slabMetalness,
    });
    const platform = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.44, 9.4), this.platformMat);
    platform.position.y = -0.21;
    platform.receiveShadow = !this.isSoftwareGl;
    this.arenaRoot.add(platform);

    this.platformSkirtMat = new THREE.MeshStandardMaterial({
      color: pl.skirtColor,
      roughness: 0.55,
      metalness: 0.45,
    });
    const platformSkirt = new THREE.Mesh(new THREE.BoxGeometry(13.3, 0.24, 10.3), this.platformSkirtMat);
    platformSkirt.position.y = -0.48;
    this.arenaRoot.add(platformSkirt);

    // 3. Bespoke Universe Master Duel Playmat Plane
    const matTex = createUniversePlaymatTexture(cfg, maxAniso);
    const matPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 8.6),
      new THREE.MeshStandardMaterial({
        map: matTex,
        color: 0xffffff,
        roughness: 0.4,
        metalness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    matPlane.rotation.x = -Math.PI / 2;
    matPlane.position.y = 0.015;
    this.matMesh = matPlane;
    this.arenaRoot.add(matPlane);

    // 4. Perimeter Illuminated Bezel Rails around all 4 sides of the Playmat
    this.railMat = new THREE.MeshStandardMaterial({
      color: pl.railColor,
      emissive: pl.railEmissive,
      emissiveIntensity: pl.railEmissiveIntensity,
      roughness: 0.22,
      metalness: 0.85,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.1, 0.14), this.railMat);
    topRail.position.set(0, 0.05, -4.68);
    this.arenaRoot.add(topRail);
    const botRail = topRail.clone();
    botRail.position.z = 4.68;
    this.arenaRoot.add(botRail);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 9.48), this.railMat);
    leftRail.position.set(-6.18, 0.05, 0);
    this.arenaRoot.add(leftRail);
    const rightRail = leftRail.clone();
    rightRail.position.x = 6.18;
    this.arenaRoot.add(rightRail);

    // 5. Physical 3D Card Stacks (Deck, Extra Deck, Graveyard) on the Playmat wings
    const makeStack = (x: number, z: number, color: number, isBack = true) => {
      const sideMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.65 });
      const topMat = isBack
        ? new THREE.MeshStandardMaterial({ map: this.cardBackTex, roughness: 0.45 })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.35, 1.24), [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      mesh.position.set(x, 0.19, z);
      this.arenaRoot.add(mesh);
      return mesh;
    };

    this.stackMeshes.pDeck = makeStack(4.65, 3.18, 0xeab308, true);
    this.stackMeshes.pGy = makeStack(4.65, 1.62, 0x64748b, false);
    this.stackMeshes.pExtra = makeStack(-4.65, 3.18, 0x9333ea, true);

    this.stackMeshes.oDeck = makeStack(-4.65, -3.18, 0xeab308, true);
    this.stackMeshes.oGy = makeStack(-4.65, -1.62, 0x64748b, false);
    this.stackMeshes.oExtra = makeStack(4.65, -3.18, 0x9333ea, true);

    // 6. Reactive <2000 LP Volcanic Magma / Energy Fissures around the Stage
    this.criticalCrackGroup = new THREE.Group();
    this.criticalCrackMats = [];
    this.criticalCrackGroup.visible = false;

    const crackCoords: Array<{ x: number; z: number; rot: number; len: number; w: number }> = [
      { x: -3.8, z: 4.78, rot: 0.25, len: 3.4, w: 0.14 },
      { x: 3.6, z: 4.78, rot: -0.22, len: 3.6, w: 0.14 },
      { x: -3.7, z: -4.78, rot: -0.28, len: 3.5, w: 0.14 },
      { x: 3.8, z: -4.78, rot: 0.24, len: 3.4, w: 0.14 },
      { x: -6.32, z: 0.2, rot: 1.48, len: 4.8, w: 0.16 },
      { x: 6.32, z: -0.2, rot: -1.45, len: 4.8, w: 0.16 },
      { x: 0, z: 5.35, rot: 0.05, len: 6.8, w: 0.18 },
      { x: 0, z: -5.35, rot: -0.05, len: 6.8, w: 0.18 },
    ];
    for (const c of crackCoords) {
      const cMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.criticalCrackMats.push(cMat);
      const fissure = new THREE.Mesh(new THREE.PlaneGeometry(c.len, c.w), cMat);
      fissure.rotation.x = -Math.PI / 2;
      fissure.rotation.z = c.rot;
      fissure.position.set(c.x, 0.03, c.z);
      this.criticalCrackGroup.add(fissure);
    }

    const critRingMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.criticalCrackMats.push(critRingMat);
    const critRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.25, 48), critRingMat);
    critRing.rotation.x = -Math.PI / 2;
    critRing.position.y = -0.35;
    this.criticalCrackGroup.add(critRing);
    this.arenaRoot.add(this.criticalCrackGroup);

    // 7. Complete Swappable 360° Universe World (Sky Dome + Terrain + Corner Monuments + Landmarks + Ambient Particles)
    this.arenaRoot.add(this.universeDecorGroup);
    this.rebuildFullUniverseWorld(this.currentSkin);
  }

  private rebuildFullUniverseWorld(skin: ArenaSkinId): void {
    const cfg = getArenaUniverseConfig(skin);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Update sky background, volumetric fog & exposure
    this.scene.background = new THREE.Color(cfg.sky.bgHex);
    this.scene.fog = new THREE.FogExp2(cfg.sky.fogHex, cfg.sky.fogDensity);
    this.renderer.toneMappingExposure = cfg.lighting.exposure;

    // Update full lighting rig (hemisphere, key directional, core, twin rim lights)
    const lt = cfg.lighting;
    if (this.hemiLight) {
      this.hemiLight.color.setHex(lt.hemiSky);
      this.hemiLight.groundColor.setHex(lt.hemiGround);
      this.hemiLight.intensity = lt.hemiIntensity;
    }
    if (this.keyLight) {
      this.keyLight.color.setHex(lt.keyColor);
      this.keyLight.intensity = lt.keyIntensity;
      this.keyLight.position.set(lt.keyPos[0], lt.keyPos[1], lt.keyPos[2]);
    }
    if (this.warmCoreLight) {
      this.warmCoreLight.color.setHex(lt.coreColor);
      this.warmCoreLight.intensity = lt.coreIntensity;
    }
    if (this.rimLight1 && this.rimLight2) {
      this.rimLight1.color.setHex(this.isCriticalLpArena ? 0xf43f5e : lt.rim1Color);
      this.rimLight1.intensity = lt.rim1Intensity;
      this.rimLight2.color.setHex(this.isCriticalLpArena ? 0xfb923c : lt.rim2Color);
      this.rimLight2.intensity = lt.rim2Intensity;
    }

    // Update duel platform slab, skirt, bezel rails & overhead halo colors/materials
    const pl = cfg.platform;
    if (this.platformMat) {
      this.platformMat.color.setHex(pl.slabColor);
      this.platformMat.roughness = pl.slabRoughness;
      this.platformMat.metalness = pl.slabMetalness;
      this.platformMat.needsUpdate = true;
    }
    if (this.platformSkirtMat) {
      this.platformSkirtMat.color.setHex(pl.skirtColor);
      this.platformSkirtMat.needsUpdate = true;
    }
    if (this.railMat) {
      this.railMat.color.setHex(pl.railColor);
      this.railMat.emissive.setHex(pl.railEmissive);
      this.railMat.emissiveIntensity = pl.railEmissiveIntensity;
      this.railMat.needsUpdate = true;
    }
    if (this.haloOuterMat) {
      this.haloOuterMat.color.setHex(pl.haloOuterColor);
    }
    if (this.haloInnerMat) {
      this.haloInnerMat.color.setHex(pl.haloInnerColor);
    }

    // Swap bespoke Master Duel playmat procedural texture
    if (this.matMesh) {
      const mat = this.matMesh.material as THREE.MeshStandardMaterial;
      const oldMap = mat.map;
      mat.map = createUniversePlaymatTexture(cfg, maxAniso);
      mat.needsUpdate = true;
      oldMap?.dispose();
    }

    // Dispose previous universe 3D world completely and mount the new complete 3D world
    if (this.universeWorldHandles) {
      this.universeDecorGroup.remove(this.universeWorldHandles.root);
      disposeUniverseWorld(this.universeWorldHandles);
      this.universeWorldHandles = null;
    }
    while (this.universeDecorGroup.children.length > 0) {
      this.universeDecorGroup.remove(this.universeDecorGroup.children[0]);
    }
    this.universeWorldHandles = buildCompleteUniverseWorld(skin, maxAniso);
    this.universeDecorGroup.add(this.universeWorldHandles.root);
  }

  private getMonsterZoneWorldPosition(
    owner: 'player' | 'opponent',
    zoneIndex: number
  ): THREE.Vector3 {
    const x = (zoneIndex - 2) * 1.56;
    const z = owner === 'player' ? 1.62 : -1.62;
    return new THREE.Vector3(x, 0.03, z);
  }

  private getSpellZoneWorldPosition(
    owner: 'player' | 'opponent',
    zoneIndex: number
  ): THREE.Vector3 {
    const x = (zoneIndex - 2) * 1.56;
    const z = owner === 'player' ? 3.18 : -3.18;
    return new THREE.Vector3(x, 0.03, z);
  }

  private getPlayerFieldSpellWorldPosition(): THREE.Vector3 {
    return new THREE.Vector3(-4.56, 0.03, 1.51);
  }

  private buildDragPreviewSystem(): void {
    // 1. Build 3D Illuminated Landing Pads for all player playable zones
    const makePad = (
      kind: BoardDropKind,
      index: number,
      x: number,
      z: number,
      w: number,
      h: number
    ): DragZonePad3D => {
      const group = new THREE.Group();
      group.position.set(x, 0.032, z);
      group.visible = false;

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fillMat);
      fill.rotation.x = -Math.PI / 2;
      group.add(fill);

      const borderMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const borderThick = 0.055;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + borderThick, 0.025, borderThick), borderMat);
      topBar.position.set(0, 0.012, -h / 2);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(w + borderThick, 0.025, borderThick), borderMat);
      botBar.position.set(0, 0.012, h / 2);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(borderThick, 0.025, h), borderMat);
      leftBar.position.set(-w / 2, 0.012, 0);
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(borderThick, 0.025, h), borderMat);
      rightBar.position.set(w / 2, 0.012, 0);
      group.add(topBar, botBar, leftBar, rightBar);

      this.dragRoot.add(group);
      return { kind, index, x, z, group, fillMat, borderMat };
    };

    for (let i = 0; i < 5; i++) {
      const mp = this.getMonsterZoneWorldPosition('player', i);
      this.dragPads.push(makePad('MONSTER', i, mp.x, mp.z, 1.2, 1.54));

      const sp = this.getSpellZoneWorldPosition('player', i);
      this.dragPads.push(makePad('ST', i, sp.x, sp.z, 1.14, 1.44));
    }
    const fp = this.getPlayerFieldSpellWorldPosition();
    this.dragPads.push(makePad('FIELD', 0, fp.x, fp.z, 1.06, 1.42));

    // 2. Vertical Holographic Lock-On Beam + Rotating Target Ring on Hovered 3D Zone
    this.dragLockBeamGroup.visible = false;
    this.dragLockBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lockColumn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.56, 1.55, 20, 1, true),
      this.dragLockBeamMat
    );
    lockColumn.position.y = 0.78;
    this.dragLockBeamGroup.add(lockColumn);

    this.dragLockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.032, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dragLockRing.rotation.x = Math.PI / 2;
    this.dragLockRing.position.y = 0.14;
    this.dragLockBeamGroup.add(this.dragLockRing);
    this.dragRoot.add(this.dragLockBeamGroup);

    // 3. Soft Contact Shadow Projected on Playmat Underneath Dragged 3D Card
    this.dragShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dragShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.88), this.dragShadowMat);
    this.dragShadowMesh.rotation.x = -Math.PI / 2;
    this.dragShadowMesh.position.y = 0.028;
    this.dragShadowMesh.visible = false;
    this.dragRoot.add(this.dragShadowMesh);

    // 4. Physical 3D Beveled Card Mesh (Vibrant Official Art Top, Classic Back Bottom, Metallic Gold Rim)
    this.dragCardTopMat = new THREE.MeshBasicMaterial({
      map: this.cardBackTex,
      color: 0xffffff,
    });
    const sideGold = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.7,
      roughness: 0.22,
      metalness: 0.88,
    });
    const bottomBack = new THREE.MeshBasicMaterial({
      map: this.cardBackTex,
    });
    const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.055, 1.9), [
      sideGold,
      sideGold,
      this.dragCardTopMat,
      bottomBack,
      sideGold,
      sideGold,
    ]);
    this.dragCardGroup.add(cardMesh);

    // Glowing Holographic Rim Frame hugging the floating 3D card
    this.dragCardRimMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.42, 0.075, 1.96));
    const rimLines = new THREE.LineSegments(rimGeo, this.dragCardRimMat);
    this.dragCardGroup.add(rimLines);

    // Subtle holographic glow plane underneath the dragged 3D card
    const underGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 2.12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = -0.05;
    this.dragCardGroup.add(underGlow);

    this.dragCardGroup.visible = false;
    this.dragRoot.add(this.dragCardGroup);

    // 5. Impact Shockwave Ring on Physical Drop Slam
    this.dragSlamRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dragSlamRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 32),
      this.dragSlamRingMat
    );
    this.dragSlamRingMesh.rotation.x = -Math.PI / 2;
    this.dragSlamRingMesh.position.y = 0.055;
    this.dragSlamRingMesh.visible = false;
    this.dragRoot.add(this.dragSlamRingMesh);
  }

  public updateDragPreview(input: DragPreviewInput | null): BoardDropZone | null {
    if (this.disposed) return null;
    if (!input) {
      this.clearDragPreview();
      return null;
    }

    // Cancel any previous slam animation if starting a new drag
    this.dragSlamTimer = 0;

    // 1. Convert viewport pointer coordinates into Three.js canvas NDC
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _pointerNdc.x = ((input.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((input.clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const hit = _raycaster.ray.intersectPlane(_boardPlane, _hitPoint);
    if (!hit) return null;

    const clampedX = Math.max(-5.6, Math.min(5.6, _hitPoint.x));
    const clampedZ = Math.max(-2.2, Math.min(4.8, _hitPoint.z));

    // 2. Find closest legal & empty 3D board zone under pointer
    let bestPad: DragZonePad3D | null = null;
    let bestDistSq = Infinity;

    for (const pad of this.dragPads) {
      const isAllowed = input.allowedKinds.includes(pad.kind);
      const isOccupied =
        pad.kind === 'MONSTER'
          ? Boolean(input.occupiedMonsters[pad.index])
          : pad.kind === 'ST'
            ? Boolean(input.occupiedSt[pad.index])
            : false;
      const legal = isAllowed && !isOccupied;

      pad.group.visible = legal;
      if (!legal) continue;

      const dx = Math.abs(clampedX - pad.x);
      const dz = Math.abs(clampedZ - pad.z);
      if (dx <= 0.86 && dz <= 0.96) {
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestPad = pad;
        }
      }
    }

    // 3. Style each 3D pad (Hovered = blazing Gold, Available = Cyan/Emerald/Teal)
    for (const pad of this.dragPads) {
      if (!pad.group.visible) continue;
      const isHovered = bestPad === pad;
      if (isHovered) {
        pad.fillMat.color.setHex(0xfacc15);
        pad.borderMat.color.setHex(0xfef08a);
        pad.fillMat.opacity = 0.42;
        pad.borderMat.opacity = 1.0;
        pad.group.position.y = 0.048;
        pad.group.scale.setScalar(1.04);
      } else {
        const baseHex =
          pad.kind === 'MONSTER' ? 0x38bdf8 : pad.kind === 'FIELD' ? 0x34d399 : 0x2dd4bf;
        pad.fillMat.color.setHex(baseHex);
        pad.borderMat.color.setHex(baseHex);
        pad.fillMat.opacity = 0.18;
        pad.borderMat.opacity = 0.78;
        pad.group.position.y = 0.032;
        pad.group.scale.setScalar(1.0);
      }
    }

    // 4. Refresh 3D Card Texture & Rim Aura if card changed
    const faceDown = Boolean(input.faceDown);
    if (this.dragCurrentCardId !== input.cardId || this.dragCurrentFaceDown !== faceDown) {
      this.dragCurrentCardId = input.cardId;
      this.dragCurrentFaceDown = faceDown;
      this.dragCardTopMat.map = faceDown
        ? this.cardBackTex
        : this.getOfficialTexture(input.cardId);
      this.dragCardTopMat.needsUpdate = true;
    }

    const card = getCard(input.cardId);
    if (bestPad) {
      this.dragCardRimMat.color.setHex(0xfacc15);
      this.dragTargetPos.set(bestPad.x, 0.56, bestPad.z);
      this.dragLockBeamGroup.visible = true;
      this.dragLockBeamGroup.position.set(bestPad.x, 0.04, bestPad.z);
      this.dragLockBeamMat.color.set(card.holoColor || '#facc15');
    } else {
      this.dragCardRimMat.color.set(card.holoColor || '#38bdf8');
      this.dragTargetPos.set(clampedX, 1.72, clampedZ);
      this.dragLockBeamGroup.visible = false;
    }

    // First frame of drag: spawn smoothly right at pointer position
    if (!this.dragActive) {
      this.dragActive = true;
      this.dragCardGroup.position.set(this.dragTargetPos.x, this.dragTargetPos.y + 0.35, this.dragTargetPos.z);
      this.dragLastPos.copy(this.dragCardGroup.position);
      this.dragCardGroup.rotation.set(0.45, 0, 0);
      this.dragCardGroup.scale.setScalar(1.06);
    }

    this.dragCardGroup.visible = true;
    this.dragShadowMesh.visible = true;
    this.dragHoveredZone = bestPad ? { kind: bestPad.kind, index: bestPad.index } : null;
    return this.dragHoveredZone;
  }

  public clearDragPreview(): void {
    this.dragActive = false;
    this.dragHoveredZone = null;
    this.dragLockBeamGroup.visible = false;
    for (const pad of this.dragPads) {
      pad.group.visible = false;
    }
    if (this.dragSlamTimer <= 0) {
      this.dragCardGroup.visible = false;
      this.dragShadowMesh.visible = false;
    }
  }

  public triggerDragDropSlam(zone: BoardDropZone, cardId: string, faceDown = false): void {
    if (this.disposed) return;

    const targetPos =
      zone.kind === 'MONSTER'
        ? this.getMonsterZoneWorldPosition('player', zone.index)
        : zone.kind === 'ST'
          ? this.getSpellZoneWorldPosition('player', zone.index)
          : this.getPlayerFieldSpellWorldPosition();

    this.dragActive = false;
    this.dragHoveredZone = null;
    this.dragLockBeamGroup.visible = false;
    for (const pad of this.dragPads) {
      pad.group.visible = false;
    }

    // Configure card texture for the slam visual
    this.dragCurrentCardId = cardId;
    this.dragCurrentFaceDown = faceDown;
    this.dragCardTopMat.map = faceDown ? this.cardBackTex : this.getOfficialTexture(cardId);
    this.dragCardTopMat.needsUpdate = true;

    this.dragSlamTargetX = targetPos.x;
    this.dragSlamTargetZ = targetPos.z;
    this.dragSlamStartY = Math.max(0.55, this.dragCardGroup.position.y);
    this.dragSlamTimer = this.dragSlamDuration;
    this.dragCardGroup.position.set(targetPos.x, this.dragSlamStartY, targetPos.z);
    this.dragCardGroup.visible = true;
    this.dragShadowMesh.visible = true;

    // Fire expanding golden shockwave ring + particle burst + impact camera shake
    this.dragSlamRingMesh.position.set(targetPos.x, 0.055, targetPos.z);
    this.dragSlamRingMesh.scale.setScalar(0.35);
    this.dragSlamRingMesh.visible = true;
    this.dragSlamRingMat.opacity = 0.95;
    this.dragSlamRingTimer = 0.42;

    this.spawnParticleBurst(targetPos, 20);
    this.trauma = Math.min(1, this.trauma + 0.26);
  }

  private getOfficialTexture(cardId: string): THREE.Texture {
    const card = getCard(cardId);
    const url = card.customArtUrl || getOfficialCardArtUrl(card.passcode);
    let tex = this.cardTextures.get(url);
    if (!tex) {
      tex = this.textureLoader.load(url, undefined, undefined, () => {
        // Fallback silently to cardBackTex if offline
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      this.cardTextures.set(url, tex);
    }
    return tex;
  }

  private buildHologramCreature(
    cardId: string,
    owner: 'player' | 'opponent',
    zoneIndex: number,
    slot: FieldMonsterSlot
  ): ActiveHologram {
    const card = getCard(cardId);
    const group = new THREE.Group();
    const holoMaterials: THREE.ShaderMaterial[] = [];
    const rings: THREE.Mesh[] = [];

    const pos = this.getMonsterZoneWorldPosition(owner, zoneIndex);
    group.position.set(pos.x, pos.y, pos.z);
    group.rotation.y = owner === 'player' ? Math.PI : 0;

    // 1. Physical 3D Card lying flat on the Duel Mat!
    const artTex = slot.faceDown ? this.cardBackTex : this.getOfficialTexture(cardId);
    const flatCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.03, 1.28),
      [
        new THREE.MeshStandardMaterial({ color: 0xd4a437 }),
        new THREE.MeshStandardMaterial({ color: 0xd4a437 }),
        new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.38, metalness: 0.15 }),
        new THREE.MeshStandardMaterial({ color: 0x1a1510 }),
        new THREE.MeshStandardMaterial({ color: 0xd4a437 }),
        new THREE.MeshStandardMaterial({ color: 0xd4a437 }),
      ]
    );
    flatCard.position.y = 0.025;
    if (slot.position === 'DEF') {
      flatCard.rotation.y = Math.PI / 2;
    }
    group.add(flatCard);

    // 1b. Grounded Radial Contact Shadow Disc beneath the hologram pedestal (clear figure-ground anchoring)
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.94, 24),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.036;
    group.add(shadowDisc);

    // 2. Emitter Beam Cone & Rotating Holographic Rings (restrained opacity so sculpted PBR body stays crisp!)
    const coneMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(card.holoColor),
      transparent: true,
      opacity: slot.faceDown ? 0.09 : 0.11,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.44, 1.32, 16, 1, true),
      coneMat
    );
    beamCone.position.y = 0.7;
    group.add(beamCone);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.024, 8, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(card.holoColor),
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 0.09;
    group.add(ring1);
    rings.push(ring1);

    const blueprint = getHoloSculptBlueprint(card);

    if (slot.faceDown) {
      const shieldMat = createHologramShaderMaterial('#38bdf8', 0.68, 0);
      holoMaterials.push(shieldMat);
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), shieldMat);
      prism.position.y = 0.85;
      group.add(prism);
      return {
        key: `${owner}_${zoneIndex}`,
        cardId,
        owner,
        zoneIndex,
        faceDown: true,
        positionMode: slot.position,
        isGlitched: Boolean(slot.isGlitched),
        group,
        holoMaterials,
        rings,
        blueprint,
        spawnProgress: 0.72,
        enterElapsed: 0.85,
        enterDuration: 0.85,
        guardImpactTimer: 0,
        canAttack: false,
        baseX: pos.x,
        baseY: pos.y,
        baseZ: pos.z,
      };
    }

    // 3. Elevated Solid-Vision Hologram Stage Group (can lunge/recoil independently of the flat card!)
    const holoStageGroup = new THREE.Group();
    const baseGlitch = slot.isGlitched ? 0.55 : 0;
    const attrColor = card.attribute ? ATTRIBUTE_AURA_COLORS[card.attribute] : card.holoColor;

    const isBoss =
      card.isEgyptianGod ||
      (card.level ?? 4) >= 7 ||
      card.category === 'FUSION' ||
      card.category === 'SYNCHRO' ||
      card.category === 'XYZ' ||
      card.category === 'LINK';

    const artScale = card.isEgyptianGod ? 2.18 : isBoss ? 1.94 : 1.65;

    // 3a. True 360° Volumetric Solid-Vision 3D Monster Sculpture (PBR + Fresnel Hologram Shader, ZERO 2D billboard)
    const sculptParts = buildBespoke3DHologramSculpture(
      card,
      blueprint,
      artScale,
      owner === 'player',
      zoneIndex,
      baseGlitch
    );
    holoStageGroup.add(sculptParts.root);

    // Defense holographic hexagonal energy barrier (translucent shield framing the 3D monster)
    if (slot.position === 'DEF') {
      const defBarrier = new THREE.Mesh(
        new THREE.CylinderGeometry(1.02, 1.02, 1.55, 6, 1, true),
        createHologramShaderMaterial('#38bdf8', 0.36, baseGlitch)
      );
      defBarrier.position.y = 0.92;
      holoStageGroup.add(defBarrier);
      holoMaterials.push(defBarrier.material as THREE.ShaderMaterial);
    }

    // 3b. Counter-Rotating Upper Orbital Rune Ring at Pedestal Base
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.02, 8, 32),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(attrColor),
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.22;
    holoStageGroup.add(ring2);
    rings.push(ring2);

    group.add(holoStageGroup);

    // 4. Attribute-Specific Elemental Ground Aura Vortex (FEU, EAU, TÉNÈBRES, LUMIÈRE, VENT, TERRE, DIVIN)
    const auraMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(isBoss ? 2.45 : 2.05, isBoss ? 2.45 : 2.05),
      new THREE.MeshBasicMaterial({
        map: this.vfxTextures.elementalAura,
        color: new THREE.Color(attrColor),
        transparent: true,
        opacity: card.isEgyptianGod ? 0.62 : 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.y = 0.05;
    group.add(auraMesh);

    return {
      key: `${owner}_${zoneIndex}`,
      cardId,
      owner,
      zoneIndex,
      faceDown: false,
      positionMode: slot.position,
      isGlitched: Boolean(slot.isGlitched),
      group,
      holoStageGroup,
      holoMaterials,
      rings,
      auraMesh,
      blueprint,
      sculptParts,
      spawnProgress: 0.58,
      enterElapsed: 0,
      enterDuration: 0.88,
      guardImpactTimer: 0,
      canAttack: false,
      baseX: pos.x,
      baseY: pos.y,
      baseZ: pos.z,
    };
  }

  /**
   * Spawns a 3D Runic Summoning Circle differentiated by Monster Level Tier (1..4) and Attribute color.
   */
  private spawnRunicSummonCircle3D(
    pos: THREE.Vector3,
    colorHex: string,
    tier: 1 | 2 | 3 | 4
  ): void {
    const baseScale = tier === 4 ? 3.5 : tier === 3 ? 3.05 : tier === 2 ? 2.6 : 2.2;
    const duration = tier === 4 ? 1.6 : tier === 3 ? 1.35 : 1.15;
    this.spawnMagicCircle(pos, colorHex, baseScale, duration);

    if (tier >= 2) {
      // Secondary counter-rotating geometric runic ring (polygon segments match tier complexity)
      const segments = tier === 4 ? 12 : tier === 3 ? 8 : 6;
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(tier === 4 ? '#facc15' : colorHex),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.72, segments),
        ringMat
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(pos.x, 0.14, pos.z);
      this.fxRoot.add(ringMesh);
      this.activeVfx.push({
        object: ringMesh,
        materials: [ringMat],
        kind: 'circle',
        life: duration,
        maxLife: duration,
        baseScale: 0.45,
        targetScale: baseScale * 1.15,
        startY: 0.14,
        endY: tier >= 3 ? 1.25 : 0.78,
        spinSpeed: -2.8,
        billboard: false,
      });
    }

    if (tier >= 3) {
      this.spawnEnergyWave(pos, colorHex, true);
    }
    if (tier === 4) {
      this.spawnDivinePillar(pos, colorHex);
    }
  }

  /**
   * Fires a lore-accurate 3D signature attack projectile based on the monster's blueprint.
   */
  private spawnSignature3DAttack(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    blueprint: HoloSculptBlueprint,
    colorHex: string,
    isCritical: boolean
  ): void {
    switch (blueprint.attackSignature) {
      case 'burst_stream_lightning':
        // White-blue lightning plasma stream + dual electric forks
        this.spawnAttackBeam(fromPos, toPos, '#60a5fa');
        this.spawnLightningArc(fromPos, toPos, '#ffffff');
        this.spawnLightningArc(fromPos, toPos, '#38bdf8');
        this.spawnImpactExplosion(toPos, '#e0f2fe', isCritical);
        break;

      case 'dark_magic_spiral':
        // Arcane purple spiral beam + expanding dark magic circle at target
        this.spawnAttackBeam(fromPos, toPos, '#c084fc');
        this.spawnMagicCircle(toPos, '#a855f7', 2.8, 0.85);
        this.spawnImpactExplosion(toPos, '#e879f9', isCritical);
        break;

      case 'god_fist_meteor':
        // Colossal descending divine strike from above + seismic ground wave
        this.spawnDivinePillar(toPos, colorHex);
        this.spawnLightningArc(new THREE.Vector3(toPos.x, 6.5, toPos.z), toPos, '#facc15');
        this.spawnEnergyWave(toPos, '#facc15', true);
        this.spawnImpactExplosion(toPos, colorHex, true);
        break;

      case 'crimson_fireball':
      case 'solar_phoenix_blaze':
        // Blazing inferno beam + fiery burst + ground ember ring
        this.spawnAttackBeam(fromPos, toPos, '#fb923c');
        this.spawnEnergyWave(toPos, '#ef4444', true);
        this.spawnImpactExplosion(toPos, '#facc15', isCritical);
        break;

      case 'thunderforce_bolt':
        // Sky-to-target thunderbolt + horizontal lightning arc
        this.spawnLightningArc(fromPos, toPos, colorHex);
        this.spawnLightningArc(new THREE.Vector3(toPos.x, 6.8, toPos.z), toPos, '#fef08a');
        this.spawnImpactExplosion(toPos, colorHex, isCritical);
        break;

      case 'excalibur_twin_slash':
        // Crossed twin blade slashes on the target
        this.spawnSwordSlash(toPos, colorHex);
        this.spawnSwordSlash(toPos, '#ffffff');
        this.spawnImpactExplosion(toPos, colorHex, isCritical);
        break;

      case 'cyber_plasma_barrage':
        // High-precision cyan/emerald laser barrage + EMP ring
        this.spawnAttackBeam(fromPos, toPos, '#22d3ee');
        this.spawnLightningArc(fromPos, toPos, '#34d399');
        this.spawnEnergyWave(toPos, '#22d3ee', isCritical);
        break;

      default:
        // Abyssal claw rend
        this.spawnSwordSlash(toPos, colorHex);
        this.spawnImpactExplosion(toPos, colorHex, isCritical);
        break;
    }
  }

  private spawnAttackBeam(fromPos: THREE.Vector3, toPos: THREE.Vector3, colorHex: string): void {
    const start = fromPos.clone().setY(1.38);
    const end = toPos.clone().setY(1.22);
    const dist = start.distanceTo(end);

    // Outer plasma beam shell + blinding white core beam
    const configs = [
      { radius: 0.22, color: colorHex, opacity: 0.82, life: 0.52 },
      { radius: 0.085, color: '#ffffff', opacity: 0.98, life: 0.42 },
    ];
    for (const cfg of configs) {
      const geo = new THREE.CylinderGeometry(cfg.radius, cfg.radius * 0.75, Math.max(0.2, dist), 10);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cfg.color),
        transparent: true,
        opacity: cfg.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(start).lerp(end, 0.5);
      mesh.lookAt(end);
      this.fxRoot.add(mesh);
      this.beams.push({ mesh, life: cfg.life, maxLife: cfg.life });
    }
  }

  /** Blinding Anime Fighting-Game Hit-Sparks Starburst on Combat Impact */
  private spawnHitSparks(toPos: THREE.Vector3, colorHex: string, heavy: boolean): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.impactHitsparks,
      color: new THREE.Color(heavy ? '#fff7d6' : colorHex),
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(heavy ? 3.8 : 2.8, heavy ? 3.8 : 2.8), mat);
    mesh.position.set(toPos.x, 1.32, toPos.z);
    mesh.scale.setScalar(0.28);
    this.fxRoot.add(mesh);
    this.activeVfx.push({
      object: mesh,
      materials: [mat],
      kind: 'hitspark',
      life: heavy ? 0.5 : 0.36,
      maxLife: heavy ? 0.5 : 0.36,
      baseScale: 0.28,
      targetScale: heavy ? 1.85 : 1.3,
      startY: 1.32,
      endY: 1.38,
      spinSpeed: 1.6,
      billboard: true,
    });
  }

  /** Expanding Fighting-Game Plasma Energy Shockwave Ring across the Duel Mat */
  private spawnEnergyWave(toPos: THREE.Vector3, colorHex: string, heavy: boolean): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.energyWave,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(toPos.x, 0.12, toPos.z);
    mesh.scale.setScalar(0.35);
    this.fxRoot.add(mesh);
    this.activeVfx.push({
      object: mesh,
      materials: [mat],
      kind: 'energyWave',
      life: heavy ? 0.68 : 0.48,
      maxLife: heavy ? 0.68 : 0.48,
      baseScale: 0.35,
      targetScale: heavy ? 3.1 : 2.15,
      startY: 0.12,
      endY: 0.38,
      spinSpeed: -3.2,
      billboard: false,
    });
  }

  private spawnMagicCircle(
    pos: THREE.Vector3,
    colorHex: string,
    targetScale = 2.5,
    duration = 1.15
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.magicCircle,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.06, pos.z);
    mesh.scale.setScalar(0.45);
    this.fxRoot.add(mesh);
    this.activeVfx.push({
      object: mesh,
      materials: [mat],
      kind: 'circle',
      life: duration,
      maxLife: duration,
      baseScale: 0.45,
      targetScale,
      startY: 0.06,
      endY: 0.62,
      spinSpeed: 1.9,
      billboard: false,
    });
  }

  private spawnSwordSlash(toPos: THREE.Vector3, colorHex: string): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.swordSlash,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat);
    mesh.position.set(toPos.x, 1.25, toPos.z);
    mesh.scale.setScalar(0.35);
    this.fxRoot.add(mesh);
    this.activeVfx.push({
      object: mesh,
      materials: [mat],
      kind: 'slash',
      life: 0.42,
      maxLife: 0.42,
      baseScale: 0.35,
      targetScale: 1.45,
      startY: 1.25,
      endY: 1.25,
      spinSpeed: 0,
      billboard: true,
      slashAngle: (Math.random() - 0.5) * 0.9,
    });
  }

  private spawnLightningArc(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    colorHex: string
  ): void {
    const group = new THREE.Group();
    const materials: THREE.Material[] = [];
    const start = fromPos.clone().setY(1.38);
    const end = toPos.clone().setY(1.12);

    // Main jagged electric bolt + secondary branching fork
    for (let bolt = 0; bolt < 2; bolt++) {
      const segments = 10;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const p = new THREE.Vector3().lerpVectors(start, end, t);
        if (i > 0 && i < segments) {
          const jitter = bolt === 0 ? 0.36 : 0.56;
          p.x += (Math.random() - 0.5) * jitter;
          p.y += (Math.random() - 0.35) * jitter;
          p.z += (Math.random() - 0.5) * jitter;
        }
        pts.push(p);
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: bolt === 0 ? 0xffffff : new THREE.Color(colorHex),
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      materials.push(lineMat);
      group.add(new THREE.Line(lineGeo, lineMat));
    }

    this.fxRoot.add(group);
    this.activeVfx.push({
      object: group,
      materials,
      kind: 'lightning',
      life: 0.38,
      maxLife: 0.38,
      baseScale: 1,
      targetScale: 1,
      startY: 0,
      endY: 0,
      spinSpeed: 0,
      billboard: false,
    });
  }

  private spawnImpactExplosion(
    toPos: THREE.Vector3,
    colorHex: string,
    heavy: boolean
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.goldenBurst,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
    mesh.position.set(toPos.x, 1.15, toPos.z);
    mesh.scale.setScalar(0.3);
    this.fxRoot.add(mesh);
    this.activeVfx.push({
      object: mesh,
      materials: [mat],
      kind: 'explosion',
      life: heavy ? 0.62 : 0.45,
      maxLife: heavy ? 0.62 : 0.45,
      baseScale: 0.3,
      targetScale: heavy ? 2.15 : 1.45,
      startY: 1.15,
      endY: 1.4,
      spinSpeed: 2.2,
      billboard: true,
    });
  }

  private spawnGlassShatter(
    origin: THREE.Vector3,
    colorHex = '#7dd3fc',
    targetGyPos?: THREE.Vector3
  ): void {
    // 1. Radial crystal shatter flash billboard
    const flashMat = new THREE.MeshBasicMaterial({
      map: this.vfxTextures.glassShatter,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flashMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), flashMat);
    flashMesh.position.set(origin.x, 1.18, origin.z);
    flashMesh.scale.setScalar(0.45);
    this.fxRoot.add(flashMesh);
    this.activeVfx.push({
      object: flashMesh,
      materials: [flashMat],
      kind: 'shatterFlash',
      life: 0.56,
      maxLife: 0.56,
      baseScale: 0.45,
      targetScale: 1.75,
      startY: 1.18,
      endY: 1.28,
      spinSpeed: 0.45,
      billboard: true,
    });

    // 2. Burst 54 tumbling 3D triangular glass prism shards that spiral into the owner's 3D Graveyard
    let spawned = 0;
    for (let i = 0; i < this.SHARD_COUNT && spawned < 54; i++) {
      const s = this.glassShards[i];
      if (!s.active) {
        s.active = true;
        s.pos.set(
          origin.x + (Math.random() - 0.5) * 0.75,
          origin.y + 0.65 + Math.random() * 1.25,
          origin.z + (Math.random() - 0.5) * 0.75
        );
        const angle = Math.random() * Math.PI * 2;
        const radialSpeed = 2.2 + Math.random() * 4.4;
        s.vel.set(
          Math.cos(angle) * radialSpeed,
          2.4 + Math.random() * 3.8,
          Math.sin(angle) * radialSpeed
        );
        s.rotAxis
          .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .normalize();
        s.rotAngle = Math.random() * Math.PI * 2;
        s.rotSpeed = 7 + Math.random() * 12;
        s.life = 0.92 + Math.random() * 0.45;
        s.maxLife = s.life;
        s.scale = 0.72 + Math.random() * 1.05;
        s.targetGyPos = targetGyPos ? targetGyPos.clone() : undefined;
        spawned += 1;
      }
    }

    if (targetGyPos) {
      // Spawn glowing reception circle on the Graveyard stack
      this.spawnMagicCircle(targetGyPos, colorHex, 1.45, 0.95);
    }
  }

  private spawnDivinePillar(pos: THREE.Vector3, colorHex = '#facc15'): void {
    const group = new THREE.Group();
    const materials: THREE.Material[] = [];
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.vfxTextures.divinePillar,
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      materials.push(mat);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.2), mat);
      plane.rotation.y = (i * Math.PI) / 2;
      plane.position.y = 3.5;
      group.add(plane);
    }
    group.position.set(pos.x, 0.05, pos.z);
    group.scale.set(0.6, 0.25, 0.6);
    this.fxRoot.add(group);
    this.activeVfx.push({
      object: group,
      materials,
      kind: 'divine',
      life: 1.65,
      maxLife: 1.65,
      baseScale: 0.65,
      targetScale: 1.35,
      startY: 0.05,
      endY: 0.25,
      spinSpeed: 1.25,
      billboard: false,
    });
    this.spawnMagicCircle(pos, '#facc15', 3.4, 1.55);
  }

  /** Golden Millennium Pyramid Destiny Surge (Cœur des Cartes / Surcharge Solid-Vision) */
  private spawnMillenniumSurge(owner: 'player' | 'opponent'): void {
    const pos = new THREE.Vector3(0, 0.1, owner === 'player' ? 1.62 : -1.62);
    this.spawnDivinePillar(pos, '#facc15');
    this.spawnEnergyWave(pos, '#fde047', true);
    this.spawnEnergyWave(pos, '#22d3ee', true);
    this.spawnLightningArc(new THREE.Vector3(-2.4, 7.2, pos.z), pos, '#fef08a');
    this.spawnLightningArc(new THREE.Vector3(2.4, 7.2, pos.z), pos, '#facc15');
    this.spawnChainSpiralRings(pos, '#facc15');
    this.spawnParticleBurst(pos, 46);
    if (this.cinematicEnabled && !this.reducedMotion) {
      this.cinematicFocus.set(pos.x, 1.5, pos.z);
      this.cinematicTimer = 1.35;
      this.fovPunch = -4.0;
    }
    this.trauma = Math.min(1, this.trauma + 0.65);
  }

  /** Counter-Rotating 3D Holographic Chain Link Spiral Rings for Traps & Chains */
  private spawnChainSpiralRings(pos: THREE.Vector3, colorHex = '#ec4899'): void {
    const group = new THREE.Group();
    const materials: THREE.Material[] = [];
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(i === 0 ? colorHex : '#fde047'),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      materials.push(mat);
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(1.15 + i * 0.45, 0.048, 8, 36),
        mat
      );
      torus.rotation.x = Math.PI / 2 + (i === 0 ? 0.25 : -0.25);
      torus.position.y = 0.65 + i * 0.42;
      group.add(torus);
    }
    group.position.set(pos.x, 0.2, pos.z);
    group.scale.setScalar(0.5);
    this.fxRoot.add(group);
    this.activeVfx.push({
      object: group,
      materials,
      kind: 'divine',
      life: 1.25,
      maxLife: 1.25,
      baseScale: 0.55,
      targetScale: 1.45,
      startY: 0.2,
      endY: 1.35,
      spinSpeed: 3.4,
      billboard: false,
    });
  }

  private spawnParticleBurst(origin: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.PARTICLE_COUNT && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.set(origin.x, origin.y + 0.9, origin.z);
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 2.8;
        p.vel.set(Math.cos(angle) * speed, 1.8 + Math.random() * 2.6, Math.sin(angle) * speed);
        p.life = 0.55 + Math.random() * 0.4;
        p.maxLife = p.life;
        p.scale = 0.7 + Math.random() * 0.85;
        spawned += 1;
      }
    }
  }

  public syncDuelState(state: DuelState): void {
    if (this.disposed) return;

    // 1. Update complete 3D arena universe if changed (sky, fog, lighting, terrain, platform, rails, playmat, corner monuments, 360° landmarks, particles)
    if (state.arenaSkin !== this.currentSkin) {
      this.currentSkin = state.arenaSkin;
      this.rebuildFullUniverseWorld(state.arenaSkin);
    }

    // 1b. Reactive <2000 LP Arena Destruction & Storm state
    const minLp = Math.min(state.players.player.lp, state.players.opponent.lp);
    const nextCrit = minLp > 0 && minLp < 2000;
    if (nextCrit !== this.isCriticalLpArena) {
      this.isCriticalLpArena = nextCrit;
      this.criticalCrackGroup.visible = nextCrit;
      const uniCfg = getArenaUniverseConfig(this.currentSkin);
      if (this.rimLight1 && this.rimLight2) {
        this.rimLight1.color.setHex(nextCrit ? 0xf43f5e : uniCfg.lighting.rim1Color);
        this.rimLight2.color.setHex(nextCrit ? 0xfb923c : uniCfg.lighting.rim2Color);
      }
    }

    // 2. Update 3D physical stack heights dynamically (Deck, Extra, GY) + top Graveyard card face-up texture!
    const scaleStack = (mesh: THREE.Mesh | undefined, count: number) => {
      if (!mesh) return;
      mesh.visible = count > 0;
      const h = Math.max(0.08, Math.min(1.6, count / 22));
      mesh.scale.y = h;
      mesh.position.y = 0.02 + (0.35 * h) / 2;
    };
    scaleStack(this.stackMeshes.pDeck, state.players.player.deck.length);
    scaleStack(this.stackMeshes.pExtra, state.players.player.extraDeck.length);
    scaleStack(this.stackMeshes.pGy, state.players.player.graveyard.length);
    scaleStack(this.stackMeshes.oDeck, state.players.opponent.deck.length);
    scaleStack(this.stackMeshes.oExtra, state.players.opponent.extraDeck.length);
    scaleStack(this.stackMeshes.oGy, state.players.opponent.graveyard.length);

    const pTopGy =
      state.players.player.graveyard[state.players.player.graveyard.length - 1]?.cardId ?? null;
    if (pTopGy !== this.pGyTopCardId && this.stackMeshes.pGy) {
      this.pGyTopCardId = pTopGy;
      const mats = this.stackMeshes.pGy.material as THREE.MeshStandardMaterial[];
      if (Array.isArray(mats) && mats[2]) {
        mats[2].map = pTopGy ? this.getOfficialTexture(pTopGy) : null;
        mats[2].color.setHex(pTopGy ? 0xffffff : 0x64748b);
        mats[2].needsUpdate = true;
      }
    }
    const oTopGy =
      state.players.opponent.graveyard[state.players.opponent.graveyard.length - 1]?.cardId ?? null;
    if (oTopGy !== this.oGyTopCardId && this.stackMeshes.oGy) {
      this.oGyTopCardId = oTopGy;
      const mats = this.stackMeshes.oGy.material as THREE.MeshStandardMaterial[];
      if (Array.isArray(mats) && mats[2]) {
        mats[2].map = oTopGy ? this.getOfficialTexture(oTopGy) : null;
        mats[2].color.setHex(oTopGy ? 0xffffff : 0x64748b);
        mats[2].needsUpdate = true;
      }
    }

    // 3. Sync 3D Monsters + Holograms
    const activeKeys = new Set<string>();
    for (const owner of ['player', 'opponent'] as const) {
      state.players[owner].monsters.forEach((slot, zoneIndex) => {
        const key = `${owner}_${zoneIndex}`;
        if (!slot) return;
        activeKeys.add(key);

        const existing = this.holograms.get(key);
        const needsRebuild =
          !existing ||
          existing.cardId !== slot.cardId ||
          existing.faceDown !== slot.faceDown ||
          existing.positionMode !== slot.position ||
          existing.isGlitched !== Boolean(slot.isGlitched);

        const slotCanAttack =
          state.phase === 'BP' &&
          state.activePlayer === owner &&
          !slot.faceDown &&
          slot.position === 'ATK' &&
          !slot.hasAttacked &&
          slot.attacksRemaining > 0;

        if (needsRebuild) {
          const isNewSummon = !existing || existing.cardId !== slot.cardId;
          if (existing) this.removeHologram(key);
          const created = this.buildHologramCreature(slot.cardId, owner, zoneIndex, slot);
          created.canAttack = slotCanAttack;
          if (!isNewSummon) {
            // Position switch or glitch toggle shouldn't replay full summon descent
            created.enterElapsed = created.enterDuration;
            created.spawnProgress = 1;
          }
          this.holoRoot.add(created.group);
          this.holograms.set(key, created);
          const worldPos = this.getMonsterZoneWorldPosition(owner, zoneIndex);
          this.spawnParticleBurst(worldPos, 18);
          if (isNewSummon && !slot.faceDown) {
            const cardDef = getCard(slot.cardId);
            const auraCol = cardDef.attribute
              ? ATTRIBUTE_AURA_COLORS[cardDef.attribute]
              : cardDef.holoColor;
            this.spawnRunicSummonCircle3D(worldPos, auraCol, created.blueprint.runicTier);
          }
        } else if (existing) {
          existing.canAttack = slotCanAttack;
        }
      });
    }

    for (const key of Array.from(this.holograms.keys())) {
      if (!activeKeys.has(key)) {
        const holo = this.holograms.get(key);
        if (holo) {
          const deadCard = getCard(holo.cardId);
          const gyPos =
            holo.owner === 'player'
              ? new THREE.Vector3(4.65, 0.45, 1.62)
              : new THREE.Vector3(-4.65, 0.45, -1.62);
          if (
            this.inspectedZone &&
            this.inspectedZone.owner === holo.owner &&
            this.inspectedZone.zoneIndex === holo.zoneIndex
          ) {
            this.inspectedZone = null;
          }
          const isBossDeath = Boolean(
            deadCard.isEgyptianGod ||
              deadCard.rarity === 'SHR' ||
              deadCard.rarity === 'FAN' ||
              (deadCard.atk ?? 0) >= 2800 ||
              (deadCard.level ?? 0) >= 7
          );
          const elementAccent =
            deadCard.attribute === 'FEU'
              ? '#fb923c'
              : deadCard.attribute === 'EAU'
                ? '#38bdf8'
                : deadCard.attribute === 'TÉNÈBRES'
                  ? '#c084fc'
                  : deadCard.attribute === 'VENT'
                    ? '#34d399'
                    : deadCard.attribute === 'TERRE'
                      ? '#f59e0b'
                      : '#fef08a';

          if (!holo.faceDown && holo.sculptParts && !this.reducedMotion) {
            // Dramatic multi-stage KO_FALL collapse with incandescent body fractures before shattering!
            this.holograms.delete(key);
            this.spawnEnergyWave(holo.group.position, elementAccent, isBossDeath);
            if (isBossDeath) {
              this.trauma = Math.min(1, this.trauma + 0.58);
              this.fovPunch = -3.4;
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.075);
            } else {
              this.trauma = Math.min(1, this.trauma + 0.28);
            }
            this.dyingHolograms.push({
              holo,
              elapsed: 0,
              duration: isBossDeath ? 0.72 : 0.48,
              gyPos,
              shatterColor: deadCard.holoColor || '#7dd3fc',
              elementAccent,
              isBossDeath,
              midBurstTriggered: false,
            });
          } else {
            this.spawnGlassShatter(holo.group.position, deadCard.holoColor || '#7dd3fc', gyPos);
            this.spawnHitSparks(holo.group.position, elementAccent, true);
            this.spawnParticleBurst(holo.group.position, 28);
            this.removeHologram(key);
          }
        } else {
          this.removeHologram(key);
        }
      }
    }

    // 4. Sync 3D Spell/Trap Cards flat on back row + 3D Hologram Props for face-up Spells/Traps!
    const activeSpellKeys = new Set<string>();
    for (const owner of ['player', 'opponent'] as const) {
      state.players[owner].spellTraps.forEach((st, idx) => {
        const key = `st_${owner}_${idx}`;
        if (!st) return;
        activeSpellKeys.add(key);
        const existing = this.spellMeshes.get(key);
        if (!existing || existing.cardId !== st.cardId || existing.faceDown !== st.faceDown) {
          if (existing) {
            this.arenaRoot.remove(existing.mesh);
            existing.mesh.geometry.dispose();
            if (existing.holoPropGroup) {
              this.arenaRoot.remove(existing.holoPropGroup);
            }
          }
          const pos = this.getSpellZoneWorldPosition(owner, idx);
          const tex = st.faceDown ? this.cardBackTex : this.getOfficialTexture(st.cardId);
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.84, 0.03, 1.18),
            new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
          );
          mesh.position.set(pos.x, 0.035, pos.z);
          this.arenaRoot.add(mesh);

          let holoPropGroup: THREE.Group | undefined;
          if (!st.faceDown) {
            const stCard = getCard(st.cardId);
            const pMat = createHologramShaderMaterial(stCard.holoColor || '#2dd4bf', 0.86);
            const aMat = createHologramShaderMaterial('#f8fafc', 0.94);
            holoPropGroup = buildSpellTrap3DHologramProp(stCard, pMat, aMat);
            holoPropGroup.position.set(pos.x, 0.05, pos.z);
            this.arenaRoot.add(holoPropGroup);
          }

          this.spellMeshes.set(key, {
            key,
            cardId: st.cardId,
            faceDown: st.faceDown,
            mesh,
            holoPropGroup,
          });
        }
      });
    }
    for (const key of Array.from(this.spellMeshes.keys())) {
      if (!activeSpellKeys.has(key)) {
        const entry = this.spellMeshes.get(key);
        if (entry) {
          this.arenaRoot.remove(entry.mesh);
          entry.mesh.geometry.dispose();
          if (entry.holoPropGroup) {
            this.arenaRoot.remove(entry.holoPropGroup);
          }
        }
        this.spellMeshes.delete(key);
      }
    }

    // 5. Trigger Fighting-Game Combat Choreography, Signature 3D Attacks, FOV Punch & Critical Hitstop (75-95ms)
    const ev = state.lastHoloEvent;
    if (ev && ev.id !== this.lastProcessedEventId) {
      this.lastProcessedEventId = ev.id;
      const evCard = ev.cardId ? getCard(ev.cardId) : undefined;
      const cardColor = evCard?.holoColor ?? '#facc15';

      if (ev.type === 'ATTACK' || ev.type === 'DIRECT_ATTACK' || ev.type === 'DAMAGE') {
        const from = this.getMonsterZoneWorldPosition(ev.owner, ev.zoneIndex ?? 2);
        const oppOwner = ev.owner === 'player' ? 'opponent' : 'player';
        const to =
          ev.type === 'DIRECT_ATTACK'
            ? new THREE.Vector3(0, 1.2, oppOwner === 'opponent' ? -4.4 : 4.4)
            : this.getMonsterZoneWorldPosition(oppOwner, ev.targetZoneIndex ?? 2);

        const isCritical = (ev.amount ?? 0) >= 2000 || ev.type === 'DIRECT_ATTACK';
        const form = evCard?.holoForm;
        const isMelee = form === 'knight' || form === 'beast' || form === 'fiend';

        // Trigger 4-Phase Fighting-Game Lunge/Cast Choreography on the Attacker Hologram!
        const attackerKey = `${ev.owner}_${ev.zoneIndex ?? 2}`;
        const attackerHolo = this.holograms.get(attackerKey);
        if (attackerHolo && !this.reducedMotion) {
          attackerHolo.combatAnim = {
            mode: isMelee ? 'LUNGE' : 'CAST',
            elapsed: 0,
            duration: isMelee ? 0.78 : 0.68,
            origin: from.clone(),
            target: to.clone(),
          };
        }

        // Trigger Recoil knockback + Active 3D Guard Shield vibration if defender survived!
        if (ev.targetZoneIndex !== undefined) {
          const defKey = `${oppOwner}_${ev.targetZoneIndex}`;
          const defHolo = this.holograms.get(defKey);
          if (defHolo && !this.reducedMotion) {
            defHolo.combatAnim = {
              mode: 'RECOIL',
              elapsed: 0,
              duration: 0.48,
              origin: to.clone(),
              target: from.clone(),
            };
            if (defHolo.positionMode === 'DEF') {
              defHolo.guardImpactTimer = 0.58;
            }
          }
        }

        // Layer Fighting-Game Impact VFX + Midpoint Clash Shockwave + Lore-Accurate 3D Signature Attack Projectile!
        const midpoint = from.clone().lerp(to, 0.5);
        this.spawnHitSparks(to, cardColor, isCritical);
        this.spawnHitSparks(midpoint, '#fef08a', false);
        this.spawnEnergyWave(to, cardColor, isCritical);

        const attackBlueprint =
          attackerHolo?.blueprint ?? (evCard ? getHoloSculptBlueprint(evCard) : undefined);
        if (attackBlueprint) {
          this.spawnSignature3DAttack(from, to, attackBlueprint, cardColor, isCritical);
        } else {
          this.spawnAttackBeam(from, to, cardColor);
          this.spawnImpactExplosion(to, cardColor, isCritical);
        }

        this.spawnParticleBurst(to, 30);
        if (state.winner && !this.reducedMotion) {
          // Dramatic Slow-Motion Final Blow!
          this.triggerLethalSlowMo(to);
          this.spawnDivinePillar(to, '#facc15');
        } else if (isCritical && !this.reducedMotion) {
          this.hitstopTimer = 0.085; // 85ms fighting-game hitstop freeze on heavy/direct strikes!
          this.trauma = Math.min(1, this.trauma + 0.92);
          this.fovPunch = -4.2; // Dynamic camera FOV punch-in!
        } else {
          this.hitstopTimer = this.reducedMotion ? 0 : 0.045;
          this.trauma = Math.min(1, this.trauma + 0.55);
          this.fovPunch = -2.2;
        }
      } else if (ev.type === 'DESTROY') {
        const pos = this.getMonsterZoneWorldPosition(ev.owner, ev.zoneIndex ?? 2);
        this.spawnGlassShatter(pos, cardColor);
        this.spawnHitSparks(pos, '#fef08a', true);
        this.trauma = Math.min(1, this.trauma + 0.52);
      } else if (ev.type === 'MILLENNIUM_POWER') {
        this.spawnMillenniumSurge(ev.owner);
      } else if (ev.type === 'GOD_SUMMON' || ev.type === 'EXODIA') {
        const focus =
          ev.zoneIndex !== undefined
            ? this.getMonsterZoneWorldPosition(ev.owner, ev.zoneIndex)
            : new THREE.Vector3(0, 0.1, ev.owner === 'player' ? 1.62 : -1.62);
        this.spawnDivinePillar(focus, '#facc15');
        this.spawnEnergyWave(focus, '#facc15', true);
        this.spawnLightningArc(
          new THREE.Vector3(focus.x, 7.5, focus.z),
          focus,
          '#fef08a'
        );
        this.spawnParticleBurst(focus, 40);
        if (this.cinematicEnabled && !this.reducedMotion) {
          this.cinematicFocus.set(focus.x, 1.6, focus.z);
          this.cinematicTimer = 1.65;
          this.fovPunch = -3.4;
        }
        this.trauma = Math.min(1, this.trauma + 0.72);
      } else if (
        ev.isAceCutIn &&
        this.cinematicEnabled &&
        !this.reducedMotion &&
        ev.zoneIndex !== undefined
      ) {
        const focus = this.getMonsterZoneWorldPosition(ev.owner, ev.zoneIndex);
        this.cinematicFocus.set(focus.x, 1.35, focus.z);
        this.cinematicTimer = 1.45;
        this.spawnMagicCircle(focus, cardColor, 3.2, 1.3);
        this.spawnEnergyWave(focus, cardColor, true);
        this.spawnParticleBurst(focus, 30);
        this.trauma = Math.min(1, this.trauma + 0.4);
      } else if (
        ev.type === 'SPELL' ||
        ev.type === 'TRAP' ||
        ev.type === 'CHAIN' ||
        ev.type === 'FUSION' ||
        ev.type === 'RITUAL' ||
        ev.type === 'SYNCHRO' ||
        ev.type === 'XYZ' ||
        ev.type === 'LINK'
      ) {
        const center =
          ev.zoneIndex !== undefined
            ? this.getMonsterZoneWorldPosition(ev.owner, ev.zoneIndex)
            : new THREE.Vector3(0, 0.08, ev.owner === 'player' ? 1.6 : -1.6);
        const circleColor =
          ev.type === 'TRAP' || ev.type === 'CHAIN'
            ? '#ec4899'
            : ev.type === 'SPELL'
              ? '#2dd4bf'
              : cardColor;
        this.spawnMagicCircle(center, circleColor, 2.9, 1.2);
        this.spawnEnergyWave(center, circleColor, false);
        if (ev.type === 'TRAP' || ev.type === 'CHAIN') {
          this.spawnChainSpiralRings(center, circleColor);
        }
        this.spawnParticleBurst(center, 24);
      }
    }
  }

  private disposeHologramGroup(group: THREE.Group): void {
    this.holoRoot.remove(group);
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
  }

  private removeHologram(key: string): void {
    const holo = this.holograms.get(key);
    if (!holo) return;
    this.disposeHologramGroup(holo.group);
    this.holograms.delete(key);
  }

  private applyAspectCameraFraming(aspect: number): void {
    if (aspect < 0.85) {
      // Portrait mobile phone framing: shifted target z slightly south so 3D playmat sits cleanly above bottom hand dock
      this.baseFov = 54;
      this.baseCamPos.set(0, 9.4, 13.6);
      this.baseCamTarget.set(0, 0.35, 0.85);
    } else if (aspect < 1.15) {
      // Square / tablet framing
      this.baseFov = 46;
      this.baseCamPos.set(0, 7.6, 11.8);
      this.baseCamTarget.set(0, 0.6, 0.2);
    } else {
      // Standard widescreen desktop framing
      this.baseFov = 42;
      this.baseCamPos.set(0, 5.85, 11.15);
      this.baseCamTarget.set(0, 1.05, -0.45);
    }
  }

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    const aspect = width / height;
    this.applyAspectCameraFraming(aspect);
    this.camera.aspect = aspect;
    this.camera.fov = this.baseFov + this.fovPunch;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(160, Math.floor(width / 2)),
        Math.max(120, Math.floor(height / 2))
      );
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 90);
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
        this.frameId = window.setTimeout(cb, 85);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private renderFrame(): void {
    if (this.contextLost) return;
    if (this.composer && !this.isSoftwareGl) {
      if (this.bloomPass) {
        this.bloomPass.strength = 0.38 + this.trauma * 0.52;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    if (this.contextLost) {
      this.frameId = window.setTimeout(this.tick, 180);
      return;
    }

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // 50ms micro-hitstop freeze frame on critical damage
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.renderFrame();
      if (this.isSoftwareGl) this.afterDraw(this.tick);
      else this.frameId = requestAnimationFrame(this.tick);
      return;
    }

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }
    const simDt = this.slowMoTimer > 0 && !this.reducedMotion ? dt * 0.24 : dt;

    this.elapsed += simDt;
    const elapsed = this.elapsed;

    // 0. Animate Active 3D Universe World (Monuments, Portals, Aurora, Searchlights, Particles, Halo)
    if (!this.reducedMotion) {
      animateUniverseWorld(this.universeWorldHandles, elapsed, simDt);
      if (this.overheadHaloRing) {
        this.overheadHaloRing.rotation.y += simDt * 0.22;
      }
    }

    // 1. Animate Solid-Vision 3D Holograms + Fighting-Game Combat Choreography
    this.holograms.forEach((holo) => {
      holo.spawnProgress = Math.min(1, holo.spawnProgress + simDt * 2.8);
      const ease = 1 - Math.pow(1 - holo.spawnProgress, 3);
      holo.group.scale.set(0.65 + 0.35 * ease, Math.max(0.05, ease), 0.65 + 0.35 * ease);

      // Fighting-Game Lunge / Cast / Recoil animation on holoStageGroup (flat card stays anchored!)
      const stage = holo.holoStageGroup;
      if (stage && holo.combatAnim) {
        const anim = holo.combatAnim;
        anim.elapsed += simDt;
        const p = Math.min(1, anim.elapsed / anim.duration);
        const dirSign = holo.owner === 'player' ? 1 : -1;

        if (anim.mode === 'LUNGE') {
          // Phase 1 (0..0.22): Anticipation coil back | Phase 2 (0.22..0.52): High-speed strike dash | Phase 3 (0.52..1): Snap back
          const worldDx = anim.target.x - anim.origin.x;
          const worldDz = anim.target.z - anim.origin.z;
          // Convert world delta to holo local space (player group is rotated PI on Y)
          const localDx = holo.owner === 'player' ? -worldDx : worldDx;
          const localDz = holo.owner === 'player' ? -worldDz : worldDz;

          if (p < 0.22) {
            const k = p / 0.22;
            stage.position.set(0, k * 0.16, -k * 0.45);
            stage.rotation.x = -k * 0.28;
            stage.scale.set(1 + k * 0.1, 1 - k * 0.1, 1);
          } else if (p < 0.54) {
            const k = (p - 0.22) / 0.32;
            const dash = 1 - Math.pow(1 - k, 3);
            stage.position.set(localDx * dash * 0.72, 0.26 * Math.sin(k * Math.PI), localDz * dash * 0.72);
            stage.rotation.x = 0.38 * dash;
            stage.scale.set(1.14, 1.08, 1.14);
          } else {
            const k = (p - 0.54) / 0.46;
            const ret = 1 - k * k;
            stage.position.set(localDx * ret * 0.72, 0, localDz * ret * 0.72);
            stage.rotation.x = 0.38 * ret;
            stage.scale.setScalar(1 + 0.12 * ret);
          }
        } else if (anim.mode === 'CAST') {
          // Surge upward + forward lean on beam release
          const surge = Math.sin(p * Math.PI);
          stage.position.set(0, surge * 0.36, surge * 0.42);
          stage.rotation.x = surge * 0.22;
          stage.scale.setScalar(1 + surge * 0.16);
        } else if (anim.mode === 'RECOIL') {
          // Sharp directional knockback & shake
          const knock = Math.sin(p * Math.PI);
          const jitterX = (Math.random() - 0.5) * 0.18 * (1 - p);
          stage.position.set(jitterX, knock * 0.14, -knock * 0.58 * dirSign * dirSign);
          stage.rotation.x = -knock * 0.32;
          stage.scale.set(1, 1 - knock * 0.1, 1);
        }

        if (p >= 1) {
          stage.position.set(0, 0, 0);
          stage.rotation.set(0, 0, 0);
          stage.scale.setScalar(1);
          holo.combatAnim = undefined;
        }
      } else if (stage) {
        stage.position.y = this.reducedMotion ? 0 : Math.sin(elapsed * 2.4 + holo.zoneIndex) * 0.075;
      }

      if (holo.enterElapsed < holo.enterDuration) {
        holo.enterElapsed = Math.min(holo.enterDuration, holo.enterElapsed + simDt);
      }
      if (holo.guardImpactTimer > 0) {
        holo.guardImpactTimer = Math.max(0, holo.guardImpactTimer - simDt);
      }

      const isRecoiling = holo.combatAnim?.mode === 'RECOIL';
      const hitFlashAmount =
        isRecoiling && holo.combatAnim
          ? Math.max(0, 1 - holo.combatAnim.elapsed / Math.max(0.08, holo.combatAnim.duration * 0.45))
          : holo.guardImpactTimer > 0
            ? Math.min(1, holo.guardImpactTimer * 3.2)
            : 0;
      const glitchAmount = Math.max(
        holo.isGlitched ? 0.55 : 0,
        isRecoiling ? 0.85 : 0,
        1 - holo.spawnProgress
      );
      for (const mat of holo.holoMaterials) {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uGlitch.value = glitchAmount;
        if (mat.uniforms.uHitFlash) {
          mat.uniforms.uHitFlash.value = hitFlashAmount;
        }
      }
      if (holo.sculptParts) {
        holo.sculptParts.uniforms.uHoloTime.value = elapsed;
        holo.sculptParts.uniforms.uHoloGlitch.value = glitchAmount;
      }

      if (!this.reducedMotion) {
        if (holo.sculptParts) {
          // Compute rival head-tracking yaw offset toward nearest opposing monster on the board
          let nearestEnemyDx = 0;
          let nearestDistSq = Infinity;
          this.holograms.forEach((other) => {
            if (other.owner === holo.owner) return;
            const dx = other.baseX - holo.baseX;
            const dz = other.baseZ - holo.baseZ;
            const dSq = dx * dx + dz * dz;
            if (dSq < nearestDistSq) {
              nearestDistSq = dSq;
              nearestEnemyDx = dx;
            }
          });
          const targetYawOffset =
            nearestDistSq < Infinity
              ? Math.max(-0.42, Math.min(0.42, nearestEnemyDx * (holo.owner === 'player' ? -0.11 : 0.11)))
              : 0;

          const isInspected =
            this.inspectedZone !== null &&
            this.inspectedZone.owner === holo.owner &&
            this.inspectedZone.zoneIndex === holo.zoneIndex;
          const isHovered =
            this.hoveredMonsterZone !== null &&
            this.hoveredMonsterZone.owner === holo.owner &&
            this.hoveredMonsterZone.zoneIndex === holo.zoneIndex;

          let animState: HoloAnimState = 'IDLE';
          let stateProgress = 0;
          if (holo.enterElapsed < holo.enterDuration) {
            animState = 'ENTERING';
            stateProgress = holo.enterElapsed / Math.max(0.01, holo.enterDuration);
          } else if (holo.combatAnim && holo.combatAnim.mode !== 'RECOIL') {
            animState = 'ATTACK_CHOREOGRAPHY';
            stateProgress = holo.combatAnim.elapsed / Math.max(0.01, holo.combatAnim.duration);
          } else if (holo.guardImpactTimer > 0) {
            animState = 'GUARD_IMPACT';
            stateProgress = 1 - holo.guardImpactTimer / 0.58;
          } else if (isHovered || isInspected) {
            animState = 'HOVER_OR_INSPECT';
          } else if (holo.canAttack) {
            animState = 'READY_TAUNT';
          }

          const animCtx: HoloAnimContext = {
            elapsed,
            dt: simDt,
            zoneIndex: holo.zoneIndex,
            state: animState,
            stateProgress,
            isAttacking: animState === 'ATTACK_CHOREOGRAPHY',
            isDefense: holo.positionMode === 'DEF',
            isHoveredOrInspected: isHovered || isInspected,
            isReadyToAttack: holo.canAttack,
            targetYawOffset,
          };
          animateBespoke3DHologram(holo.sculptParts, holo.blueprint, animCtx);
        }
        holo.rings.forEach((ring, idx) => {
          ring.rotation.z += dt * (idx % 2 === 0 ? 1.25 : -1.55);
        });
        if (holo.auraMesh) {
          holo.auraMesh.rotation.z -= dt * 0.95;
          const auraPulse = 0.94 + Math.sin(elapsed * 3.4 + holo.zoneIndex) * 0.08;
          holo.auraMesh.scale.setScalar(auraPulse);
        }
      }
    });

    // 1a. Animate Dying Holograms in dramatic multi-stage KO_FALL (fracture cracks -> lightning overload -> elemental shatter & Graveyard vortex!)
    for (let i = this.dyingHolograms.length - 1; i >= 0; i--) {
      const dying = this.dyingHolograms[i];
      dying.elapsed += simDt;
      const koProgress = Math.min(1, dying.elapsed / Math.max(0.01, dying.duration));
      if (dying.holo.sculptParts) {
        dying.holo.sculptParts.uniforms.uHoloTime.value = elapsed;
        dying.holo.sculptParts.uniforms.uHoloGlitch.value = Math.min(1, 0.35 + koProgress * 0.85);
        animateBespoke3DHologram(dying.holo.sculptParts, dying.holo.blueprint, {
          elapsed,
          dt: simDt,
          zoneIndex: dying.holo.zoneIndex,
          state: 'KO_FALL',
          stateProgress: koProgress,
          isDefense: false,
        });
      }
      // Mid-collapse energy overload arc bursting from the fracturing body
      if (!dying.midBurstTriggered && koProgress >= 0.48) {
        dying.midBurstTriggered = true;
        const pos = dying.holo.group.position;
        this.spawnHitSparks(pos, dying.elementAccent, true);
        this.spawnLightningArc(
          new THREE.Vector3(pos.x, pos.y + (dying.isBossDeath ? 4.4 : 2.6), pos.z),
          new THREE.Vector3(pos.x, pos.y + 0.65, pos.z),
          dying.elementAccent
        );
        if (dying.isBossDeath) {
          this.spawnDivinePillar(pos, dying.elementAccent);
        }
      }
      if (dying.elapsed >= dying.duration) {
        const pos = dying.holo.group.position;
        // Ground holographic tile fracture shockwave + expanding elemental ring
        this.spawnEnergyWave(pos, dying.shatterColor, true);
        this.spawnMagicCircle(
          new THREE.Vector3(pos.x, 0.09, pos.z),
          dying.elementAccent,
          dying.isBossDeath ? 3.8 : 2.5,
          dying.isBossDeath ? 1.15 : 0.78
        );
        // Dual-layer dense crystalline shatter shards spiralling into the 3D Graveyard
        this.spawnGlassShatter(pos, dying.shatterColor, dying.gyPos);
        this.spawnGlassShatter(
          new THREE.Vector3(pos.x, pos.y + 0.55, pos.z),
          dying.elementAccent,
          dying.gyPos
        );
        this.spawnImpactExplosion(pos, dying.elementAccent, dying.isBossDeath);
        this.spawnHitSparks(pos, '#fef08a', true);
        this.spawnParticleBurst(pos, dying.isBossDeath ? 54 : 36);
        if (dying.isBossDeath) {
          this.trauma = Math.min(1, this.trauma + 0.72);
          this.fovPunch = -4.2;
          this.spawnLightningArc(
            new THREE.Vector3(pos.x - 0.8, 6.2, pos.z),
            pos,
            '#fef08a'
          );
          this.spawnLightningArc(
            new THREE.Vector3(pos.x + 0.8, 6.2, pos.z),
            pos,
            dying.elementAccent
          );
        }
        this.disposeHologramGroup(dying.holo.group);
        this.dyingHolograms.splice(i, 1);
      }
    }

    // 1b. Animate Reactive <2000 LP Critical Magma Fissures & Storm Lightning
    if (this.isCriticalLpArena && !this.reducedMotion) {
      const pulse = 0.62 + 0.38 * Math.sin(elapsed * 6.5);
      for (const m of this.criticalCrackMats) {
        m.opacity = pulse;
      }
      this.criticalStormCooldown -= simDt;
      if (this.criticalStormCooldown <= 0) {
        this.criticalStormCooldown = 1.6 + Math.random() * 1.8;
        const sideX = (Math.random() > 0.5 ? 1 : -1) * (5.2 + Math.random() * 3.2);
        const sideZ = -3.8 + Math.random() * 7.6;
        this.spawnLightningArc(
          new THREE.Vector3(sideX, 8.2, sideZ),
          new THREE.Vector3(sideX * 0.85, 0.1, sideZ),
          '#f43f5e'
        );
      }
    }

    // 2. Animate composite holographic companion + shader uniforms
    if (this.currentCompanion !== 'none' && !this.reducedMotion) {
      this.companionGroup.position.y = 0.18 + Math.sin(elapsed * 2.8) * 0.14;
      this.companionGroup.rotation.y = elapsed * 0.9;
      for (const cMat of this.companionMaterials) {
        cMat.uniforms.uTime.value = elapsed;
      }
    }

    // 3. Animate attack beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= simDt;
      if (b.life <= 0) {
        this.fxRoot.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      } else {
        const ratio = b.life / b.maxLife;
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
        b.mesh.scale.set(ratio * 1.45, ratio * 1.45, 1);
      }
    }

    // 3b. Animate Timed 3D Additive VFX (HitSparks, Energy Waves, Magic Circles, Sword Slashes, Explosions, Lightning, Divine Pillars)
    for (let i = this.activeVfx.length - 1; i >= 0; i--) {
      const fx = this.activeVfx[i];
      fx.life -= simDt;
      if (fx.life <= 0) {
        this.fxRoot.remove(fx.object);
        fx.object.traverse((child) => {
          if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
            child.geometry.dispose();
          }
        });
        fx.materials.forEach((m) => m.dispose());
        this.activeVfx.splice(i, 1);
      } else {
        const t = 1 - fx.life / fx.maxLife;
        const easeOut = 1 - Math.pow(1 - t, 3);
        const fade = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.35);

        if (fx.kind === 'divine') {
          const xz = fx.baseScale + (fx.targetScale - fx.baseScale) * easeOut;
          const yScale = Math.min(1.15, 0.25 + easeOut * 1.05);
          fx.object.scale.set(xz, yScale, xz);
          fx.object.rotation.y += simDt * fx.spinSpeed;
          fx.object.position.y = fx.startY + (fx.endY - fx.startY) * t;
        } else if (fx.kind === 'circle' || fx.kind === 'energyWave') {
          const s = fx.baseScale + (fx.targetScale - fx.baseScale) * easeOut;
          fx.object.scale.setScalar(s);
          fx.object.rotation.z += simDt * fx.spinSpeed;
          fx.object.position.y = fx.startY + (fx.endY - fx.startY) * easeOut;
        } else if (fx.kind === 'lightning') {
          const flicker = Math.random() > 0.25 ? 1 : 0.35;
          fx.materials.forEach((m) => {
            (m as THREE.LineBasicMaterial).opacity = Math.max(0, fade * flicker);
          });
          continue;
        } else {
          const s = fx.baseScale + (fx.targetScale - fx.baseScale) * easeOut;
          fx.object.scale.setScalar(s);
          fx.object.position.y = fx.startY + (fx.endY - fx.startY) * easeOut;
          if (fx.billboard) {
            fx.object.quaternion.copy(this.camera.quaternion);
            if (fx.kind === 'slash' && fx.slashAngle !== undefined) {
              fx.object.rotateZ(fx.slashAngle + t * 0.45);
            } else if (fx.spinSpeed !== 0) {
              fx.object.rotateZ(t * fx.spinSpeed * 2);
            }
          }
        }

        fx.materials.forEach((m) => {
          (m as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, fade));
        });
      }
    }

    // 4. Pooled holographic shards
    let anyActive = false;
    for (let i = 0; i < this.PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= simDt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
      } else {
        p.vel.y -= 4.5 * simDt;
        p.pos.addScaledVector(p.vel, simDt);
        const s = p.scale * (p.life / p.maxLife);
        _scale.set(s, s, s);
        _quat.setFromAxisAngle(_vec3A.set(0, 1, 0), elapsed * 4 + i);
        _mat4.compose(p.pos, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 4a. Pooled 3D Crystalline Glass Shatter Shards + Spiral Absorption into the 3D Graveyard
    let anyGlassActive = false;
    for (let i = 0; i < this.SHARD_COUNT; i++) {
      const g = this.glassShards[i];
      if (!g.active) continue;
      anyGlassActive = true;
      g.life -= simDt;
      if (g.life <= 0) {
        g.active = false;
        _mat4.makeScale(0, 0, 0);
        this.glassShardMesh.setMatrixAt(i, _mat4);
      } else {
        const ageRatio = 1 - g.life / g.maxLife;
        if (g.targetGyPos && ageRatio > 0.28) {
          // After initial explosion, pull shards into a magnetic spiral vortex toward the owner's 3D Graveyard!
          const pullStrength = Math.min(1, (ageRatio - 0.28) * 2.8);
          _vec3A.subVectors(g.targetGyPos, g.pos);
          g.pos.addScaledVector(_vec3A, simDt * (4.5 + pullStrength * 7.5));
          g.pos.y += Math.sin(ageRatio * Math.PI) * simDt * 1.6;
        } else {
          g.vel.y -= 7.4 * simDt;
          g.pos.addScaledVector(g.vel, simDt);
          if (g.pos.y < 0.08) {
            g.pos.y = 0.08;
            g.vel.y *= -0.35;
            g.vel.x *= 0.72;
            g.vel.z *= 0.72;
          }
        }
        g.rotAngle += g.rotSpeed * simDt;
        const ratio = g.life / g.maxLife;
        const s = g.scale * Math.min(1, ratio * 1.4);
        _scale.set(s * 1.25, s * 0.45, s);
        _quat.setFromAxisAngle(g.rotAxis, g.rotAngle);
        _mat4.compose(g.pos, _quat, _scale);
        this.glassShardMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyGlassActive) {
      this.glassShardMesh.instanceMatrix.needsUpdate = true;
    }

    // 4b. Animate Physical 3D Dragged Card, Magnetic Lock-On & Drop Slam
    if (this.dragActive) {
      const followRate = 1 - Math.exp(-18 * dt);
      this.dragLastPos.copy(this.dragCardGroup.position);
      this.dragCardGroup.position.lerp(this.dragTargetPos, followRate);

      const vx = (this.dragCardGroup.position.x - this.dragLastPos.x) / Math.max(dt, 0.008);
      const vz = (this.dragCardGroup.position.z - this.dragLastPos.z) / Math.max(dt, 0.008);

      const isLocked = this.dragHoveredZone !== null;
      const targetPitch = isLocked ? 0.1 : 0.48;
      const targetBankZ = Math.max(-0.42, Math.min(0.42, -vx * 0.022));
      const targetTiltX = targetPitch + Math.max(-0.28, Math.min(0.28, vz * 0.018));
      const targetScale = isLocked ? 0.88 : 1.08;

      this.dragCardGroup.rotation.x += (targetTiltX - this.dragCardGroup.rotation.x) * Math.min(1, dt * 14);
      this.dragCardGroup.rotation.z += (targetBankZ - this.dragCardGroup.rotation.z) * Math.min(1, dt * 14);
      this.dragCardGroup.rotation.y += (0 - this.dragCardGroup.rotation.y) * Math.min(1, dt * 14);
      const currScale = this.dragCardGroup.scale.x;
      const nextScale = currScale + (targetScale - currScale) * Math.min(1, dt * 12);
      this.dragCardGroup.scale.setScalar(nextScale);

      // Update contact shadow directly beneath the lifted 3D card
      const heightRatio = Math.max(0, Math.min(1, this.dragCardGroup.position.y / 1.8));
      this.dragShadowMesh.position.set(
        this.dragCardGroup.position.x,
        0.028,
        this.dragCardGroup.position.z
      );
      this.dragShadowMesh.scale.setScalar(0.82 + heightRatio * 0.42);
      this.dragShadowMat.opacity = 0.56 - heightRatio * 0.24;

      // Pulse legal pads + spin lock-on ring
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 6.5);
      for (const pad of this.dragPads) {
        if (!pad.group.visible) continue;
        const hovered =
          this.dragHoveredZone?.kind === pad.kind && this.dragHoveredZone?.index === pad.index;
        if (!hovered) {
          pad.fillMat.opacity = 0.14 + pulse * 0.14;
        }
      }
      if (this.dragLockBeamGroup.visible) {
        this.dragLockRing.rotation.z += dt * 3.4;
        this.dragLockBeamMat.opacity = 0.24 + pulse * 0.18;
      }
    } else if (this.dragSlamTimer > 0) {
      this.dragSlamTimer = Math.max(0, this.dragSlamTimer - dt);
      const t = 1 - this.dragSlamTimer / this.dragSlamDuration;
      // Snappy ease-in-quad physical slam onto the playmat
      const ease = t * t;
      this.dragCardGroup.position.set(
        this.dragSlamTargetX,
        this.dragSlamStartY * (1 - ease) + 0.04 * ease,
        this.dragSlamTargetZ
      );
      this.dragCardGroup.rotation.x *= 1 - ease;
      this.dragCardGroup.rotation.z *= 1 - ease;
      this.dragCardGroup.scale.setScalar(0.88 - ease * 0.08);
      this.dragShadowMesh.position.set(this.dragSlamTargetX, 0.028, this.dragSlamTargetZ);
      this.dragShadowMesh.scale.setScalar(0.85);
      this.dragShadowMat.opacity = 0.55 * (1 - t);
      if (this.dragSlamTimer <= 0) {
        this.dragCardGroup.visible = false;
        this.dragShadowMesh.visible = false;
      }
    }

    if (this.dragSlamRingTimer > 0) {
      this.dragSlamRingTimer = Math.max(0, this.dragSlamRingTimer - dt);
      const progress = 1 - this.dragSlamRingTimer / 0.42;
      this.dragSlamRingMesh.scale.setScalar(0.35 + progress * 2.1);
      this.dragSlamRingMat.opacity = (1 - progress) * 0.92;
      if (this.dragSlamRingTimer <= 0) {
        this.dragSlamRingMesh.visible = false;
      }
    }

    // 5. Camera framing: 3D Colosseum Intro Fly-In OR 3D Hologram Close-Up Inspection OR Boss/Lethal Cinematic Dive OR Free Spherical Orbit
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    const shake = this.reducedMotion ? 0 : this.trauma * this.trauma;

    if (this.introFlyInTimer > 0 && !this.reducedMotion) {
      this.introFlyInTimer = Math.max(0, this.introFlyInTimer - dt);
      const t = 1 - this.introFlyInTimer / this.introFlyInDuration;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const arcX = Math.sin((1 - easeOut) * 1.4) * 3.4;
      _vec3B.set(
        arcX,
        17.5 + (this.baseCamPos.y - 17.5) * easeOut,
        19.5 + (this.baseCamPos.z - 19.5) * easeOut
      );
      _vec3C.set(
        0,
        1.5 + (this.baseCamTarget.y - 1.5) * easeOut,
        -1.0 + (this.baseCamTarget.z - -1.0) * easeOut
      );
      this.camera.position.copy(_vec3B);
      this.camera.lookAt(_vec3C);
    } else if (this.inspectedZone) {
      // Heroic Eye-Level Close-Up 3D Hologram Inspection Mode (triggered by double-click/3D button)
      const zonePos = this.getMonsterZoneWorldPosition(
        this.inspectedZone.owner,
        this.inspectedZone.zoneIndex
      );
      const targetY = 1.28;
      const radius = 2.55 * this.orbitZoom;
      const yaw = this.orbitYaw + (this.reducedMotion ? 0 : Math.sin(elapsed * 0.55) * 0.22);
      const pitch = Math.max(-0.18, Math.min(0.38, 0.1 + this.orbitPitch));

      _vec3B.set(
        zonePos.x + Math.sin(yaw) * Math.cos(pitch) * radius,
        targetY + Math.sin(pitch) * radius + 0.18,
        zonePos.z + Math.cos(yaw) * Math.cos(pitch) * radius
      );
      _vec3C.set(zonePos.x, targetY, zonePos.z);

      this.camera.position.lerp(_vec3B, 1 - Math.exp(-13.5 * dt));
      this.camera.lookAt(_vec3C);
    } else {
      if (this.cinematicTimer > 0 && !this.reducedMotion) {
        this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);
        _vec3B.set(
          this.cinematicFocus.x * 0.55,
          4.1,
          this.cinematicFocus.z + 5.2
        );
        _vec3C.copy(this.cinematicFocus);
      } else {
        // Apply Free Orbit Yaw / Pitch / Zoom around the base tactical camera framing
        const offsetX = this.baseCamPos.x - this.baseCamTarget.x;
        const offsetY = this.baseCamPos.y - this.baseCamTarget.y;
        const offsetZ = this.baseCamPos.z - this.baseCamTarget.z;
        const baseRadius = Math.hypot(offsetX, offsetY, offsetZ) * this.orbitZoom;
        const basePolar = Math.asin(offsetY / Math.max(0.1, Math.hypot(offsetX, offsetY, offsetZ)));
        const polar = Math.max(0.22, Math.min(1.32, basePolar + this.orbitPitch));
        const azimuth = this.orbitYaw;

        const orbX = Math.sin(azimuth) * Math.cos(polar) * baseRadius;
        const orbY = Math.sin(polar) * baseRadius;
        const orbZ = Math.cos(azimuth) * Math.cos(polar) * baseRadius;

        _vec3B.set(
          this.baseCamTarget.x +
            orbX +
            (this.reducedMotion ? 0 : Math.sin(elapsed * 0.3) * 0.22) +
            (Math.random() - 0.5) * shake * 0.45,
          this.baseCamTarget.y +
            orbY +
            (this.reducedMotion ? 0 : Math.cos(elapsed * 0.25) * 0.09) +
            (Math.random() - 0.5) * shake * 0.35,
          this.baseCamTarget.z + orbZ
        );
        _vec3C.copy(this.baseCamTarget);
      }

      this.camera.position.lerp(_vec3B, 1 - Math.exp(-6.5 * dt));
      this.camera.lookAt(_vec3C);
    }

    if (Math.abs(this.fovPunch) > 0.03) {
      this.fovPunch *= Math.exp(-9.5 * dt);
      this.camera.fov = this.baseFov + this.fovPunch;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== this.baseFov) {
      this.fovPunch = 0;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }

    // 4c. Animate Live 3D Battle Phase Targeting Arc & Reticle
    if (this.targetArcActive && this.targetArcGroup.visible) {
      const pulse = 0.88 + 0.16 * Math.sin(elapsed * 8.5);
      this.targetReticleRing.scale.setScalar(pulse);
      this.targetReticleRing.rotation.z = elapsed * 2.2;
      this.targetReticleInner.rotation.z = -elapsed * 3.4;
      const travelT = (elapsed * 1.65) % 1;
      const bx =
        this.targetArcOrigin.x + (this.targetArcEnd.x - this.targetArcOrigin.x) * travelT;
      const bz =
        this.targetArcOrigin.z + (this.targetArcEnd.z - this.targetArcOrigin.z) * travelT;
      const by =
        this.targetArcOrigin.y +
        (this.targetArcEnd.y - this.targetArcOrigin.y) * travelT +
        Math.sin(travelT * Math.PI) * 1.45;
      this.targetEnergyBead.position.set(bx, by, bz);
      this.targetEnergyBead.rotation.y = elapsed * 6;
      this.targetEnergyBead.rotation.x = elapsed * 4;
    }

    this.renderFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    for (const key of Array.from(this.holograms.keys())) {
      this.removeHologram(key);
    }
    for (const dying of this.dyingHolograms) {
      this.disposeHologramGroup(dying.holo.group);
    }
    this.dyingHolograms = [];
    this.dragRoot.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
    this.targetArcGroup.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    });
    for (const fx of this.activeVfx) {
      this.fxRoot.remove(fx.object);
      fx.object.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
          child.geometry.dispose();
        }
      });
      fx.materials.forEach((m) => m.dispose());
    }
    this.activeVfx = [];

    this.cardTextures.forEach((tex) => tex.dispose());
    this.cardTextures.clear();
    Object.values(this.vfxTextures).forEach((tex) => tex.dispose());
    this.cardBackTex.dispose();
    this.contactShadowTex.dispose();

    if (this.universeWorldHandles) {
      disposeUniverseWorld(this.universeWorldHandles);
      this.universeWorldHandles = null;
    }

    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.glassShardMesh.geometry.dispose();
    (this.glassShardMesh.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
