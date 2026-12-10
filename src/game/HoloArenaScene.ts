import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
import { ArenaSkinId, CompanionId, DuelState, FieldMonsterSlot, MonsterAttribute } from './types';
import vfxMagicCircleUrl from '../assets/images/vfx_magic_circle_1796671097180.jpg';
import vfxSwordSlashUrl from '../assets/images/vfx_sword_slash_1796671098006.jpg';
import vfxGlassShatterUrl from '../assets/images/vfx_glass_shatter_1796671098111.jpg';
import vfxDivinePillarUrl from '../assets/images/vfx_divine_pillar_1796671100461.jpg';
import vfxElementalAuraUrl from '../assets/images/vfx_elemental_aura_1796671101019.jpg';
import vfxGoldenBurstUrl from '../assets/images/vfx_golden_burst_1796669127144.jpg';
import arenaColosseumSkyUrl from '../assets/images/arena_colosseum_sky_1796673699607.jpg';
import arenaStoneTileUrl from '../assets/images/arena_stone_tile_1796673700051.jpg';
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

const ARENA_THEMES: Record<
  ArenaSkinId,
  {
    bg: number;
    matBase: string;
    grid: string;
    gold: string;
    accent: number;
    secondary: number;
    rim: number;
  }
> = {
  millennium_gold: {
    bg: 0x090b12,
    matBase: '#111624',
    grid: '#e2b346',
    gold: '#facc15',
    accent: 0xeab308,
    secondary: 0x38bdf8,
    rim: 0xf59e0b,
  },
  kaibacorp_cyan: {
    bg: 0x060b14,
    matBase: '#0b1526',
    grid: '#22d3ee',
    gold: '#38bdf8',
    accent: 0x22d3ee,
    secondary: 0xeab308,
    rim: 0x38bdf8,
  },
  battle_city_crimson: {
    bg: 0x10070c,
    matBase: '#1c0d16',
    grid: '#f43f5e',
    gold: '#fbbf24',
    accent: 0xf43f5e,
    secondary: 0xf59e0b,
    rim: 0xfb7185,
  },
  shadow_realm_void: {
    bg: 0x0c0416,
    matBase: '#170a29',
    grid: '#c084fc',
    gold: '#e879f9',
    accent: 0xa855f7,
    secondary: 0xf43f5e,
    rim: 0xd946ef,
  },
  pharaoh_sanctuary: {
    bg: 0x120d05,
    matBase: '#221708',
    grid: '#fbbf24',
    gold: '#fde047',
    accent: 0xf59e0b,
    secondary: 0xfacc15,
    rim: 0xfbbf24,
  },
  cyber_dome: {
    bg: 0x04110e,
    matBase: '#07211b',
    grid: '#10b981',
    gold: '#34d399',
    accent: 0x10b981,
    secondary: 0x22d3ee,
    rim: 0x34d399,
  },
  nordic_frost: {
    bg: 0x04101f,
    matBase: '#071b33',
    grid: '#38bdf8',
    gold: '#7dd3fc',
    accent: 0x38bdf8,
    secondary: 0x2dd4bf,
    rim: 0x67e8f9,
  },
};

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
    },
    vertexShader: `
      uniform float uTime;
      uniform float uGlitch;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLocalY;

      void main() {
        vec3 pos = position;
        float scan = sin(pos.y * 18.0 - uTime * 8.0);
        float crack = sin(pos.y * 42.0 + uTime * 22.0) * step(0.65, fract(uTime * 3.7));
        pos.x += (scan * 0.008 + crack * 0.06 * uGlitch) * (1.0 + uGlitch * 3.5);
        vLocalY = pos.y;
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
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vLocalY;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndv, 1.8);
        float scanlines = 0.74 + 0.26 * sin(vLocalY * 36.0 - uTime * 8.5);
        float pulseBand = smoothstep(0.86, 1.0, sin(vLocalY * 4.0 - uTime * 2.8));

        vec3 glitchTint = mix(uColor, vec3(1.0, 0.25, 0.38), clamp(uGlitch * 0.7, 0.0, 0.7));
        vec3 coreColor = mix(glitchTint * 0.8, vec3(0.96, 0.99, 1.0), fresnel * 0.78 + pulseBand * 0.42);
        float alpha = clamp((0.36 + fresnel * 0.64 + pulseBand * 0.22) * scanlines * uOpacity, 0.22, 0.94);

        gl_FragColor = vec4(coreColor + glitchTint * uGlitch * 0.4, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Generates an authentic Master Duel Neo-Egyptian & KaibaCorp Playmat texture
 * with engraved Millennium Eye medallion, Egyptian border glyphs, and official zone frames.
 */
function createMasterDuelMatTexture(
  theme: (typeof ARENA_THEMES)[ArenaSkinId],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich lapis/obsidian stone playmat base
  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 680);
  grad.addColorStop(0, '#182238');
  grad.addColorStop(0.55, theme.matBase);
  grad.addColorStop(1, '#060911');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle geometric stone/circuit lines
  ctx.strokeStyle = 'rgba(226, 179, 70, 0.09)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Ornate Neo-Egyptian double gold border frame
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 984, 984);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.6;
  ctx.strokeRect(36, 36, 952, 952);
  ctx.globalAlpha = 1;

  // Center Duel Dividing Line + Millennium Pyramid & Eye Medallion
  ctx.strokeStyle = theme.grid;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 512);
  ctx.lineTo(988, 512);
  ctx.stroke();

  // Center Medallion
  ctx.beginPath();
  ctx.arc(512, 512, 92, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.gold;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 512, 68, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.grid;
  ctx.stroke();

  // Inverted Millennium Triangle + Eye inside medallion
  ctx.beginPath();
  ctx.moveTo(512, 566);
  ctx.lineTo(462, 474);
  ctx.lineTo(562, 474);
  ctx.closePath();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(512, 506, 22, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 506, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#22d3ee';
  ctx.fill();
  ctx.globalAlpha = 1;

  // Draw official Yu-Gi-Oh! Zone Outlines on the Playmat
  const drawZoneBox = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    stroke: string,
    label: string
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 20, 0.55)';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12);
    ctx.fillStyle = stroke;
    ctx.globalAlpha = 0.55;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
    ctx.restore();
  };

  // 5 Monster Zones & 5 Spell/Trap Zones per side
  const colXs = [232, 372, 512, 652, 792];
  for (let i = 0; i < 5; i++) {
    // Opponent Spell/Trap (top back) & Monster (top front)
    drawZoneBox(colXs[i], 148, 108, 134, 'rgba(244, 114, 182, 0.65)', 'M / P');
    drawZoneBox(colXs[i], 332, 114, 142, 'rgba(250, 204, 21, 0.8)', 'MONSTRE');

    // Player Monster (bottom front) & Spell/Trap (bottom back)
    drawZoneBox(colXs[i], 692, 114, 142, 'rgba(56, 189, 248, 0.85)', 'MONSTRE');
    drawZoneBox(colXs[i], 876, 108, 134, 'rgba(45, 212, 191, 0.72)', 'M / P');
  }

  // Side official zones (Field Spell, Extra Deck, Graveyard, Deck)
  drawZoneBox(102, 692, 92, 128, 'rgba(52, 211, 153, 0.75)', 'TERRAIN');
  drawZoneBox(102, 876, 92, 128, 'rgba(192, 132, 252, 0.75)', 'EXTRA');
  drawZoneBox(922, 692, 92, 128, 'rgba(148, 163, 184, 0.75)', 'CIM.');
  drawZoneBox(922, 876, 92, 128, 'rgba(250, 204, 21, 0.85)', 'DECK');

  drawZoneBox(922, 332, 92, 128, 'rgba(52, 211, 153, 0.65)', 'TERRAIN');
  drawZoneBox(922, 148, 92, 128, 'rgba(192, 132, 252, 0.65)', 'EXTRA');
  drawZoneBox(102, 332, 92, 128, 'rgba(148, 163, 184, 0.65)', 'CIM.');
  drawZoneBox(102, 148, 92, 128, 'rgba(250, 204, 21, 0.75)', 'DECK');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export class HoloArenaScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private lastNow = performance.now();
  private elapsed = 0;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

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
    colosseumSky: THREE.Texture;
    stoneTile: THREE.Texture;
  };

  // Animated Colosseum architectural elements
  private obeliskPyramids: THREE.Mesh[] = [];
  private brazierFlames: THREE.Mesh[] = [];
  private overheadHaloRing: THREE.Group | null = null;
  private skyBeamMeshes: THREE.Mesh[] = [];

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

  // Free 3D Orbit Camera & Hologram Inspection Zoom State
  private orbitYaw = 0;
  private orbitPitch = 0;
  private orbitZoom = 1.0;
  private inspectedZone: { owner: 'player' | 'opponent'; zoneIndex: number; cardId: string } | null =
    null;

  // Reactive <2000 LP Critical Arena Destruction & Storm Lighting
  private isCriticalLpArena = false;
  private criticalCrackGroup = new THREE.Group();
  private criticalCrackMats: THREE.MeshBasicMaterial[] = [];
  private criticalStormCooldown = 1.5;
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
      colosseumSky: loadVfxTex(arenaColosseumSkyUrl),
      stoneTile: loadVfxTex(arenaStoneTileUrl),
    };
    this.vfxTextures.stoneTile.wrapS = THREE.RepeatWrapping;
    this.vfxTextures.stoneTile.wrapT = THREE.RepeatWrapping;
    this.vfxTextures.stoneTile.repeat.set(9, 9);

    this.scene = new THREE.Scene();
    const theme = ARENA_THEMES[initialSkin];
    this.scene.background = new THREE.Color(theme.bg);
    this.scene.fog = new THREE.FogExp2(theme.bg, 0.0115);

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
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.setupLighting(theme);
    this.buildMasterDuelArena(theme);
    this.buildDragPreviewSystem();
    this.scene.add(this.arenaRoot);
    this.scene.add(this.holoRoot);
    this.scene.add(this.fxRoot);
    this.scene.add(this.companionGroup);
    this.scene.add(this.dragRoot);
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
    while (this.companionGroup.children.length > 0) {
      const child = this.companionGroup.children[0];
      this.companionGroup.remove(child);
    }
    if (companion === 'none') return;

    const color =
      companion === 'kuriboh'
        ? '#f59e0b'
        : companion === 'bebe_dragon'
          ? '#fb923c'
          : '#e879f9';
    const mat = createHologramShaderMaterial(color, 0.85);
    const core = new THREE.Mesh(
      companion === 'kuriboh'
        ? new THREE.IcosahedronGeometry(0.42, 1)
        : new THREE.ConeGeometry(0.32, 0.78, 7),
      mat
    );
    core.position.y = 0.72;
    this.companionGroup.add(core);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.025, 8, 24),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.25;
    this.companionGroup.add(halo);
    this.companionGroup.position.set(-6.05, 0.15, 2.35);
  }

  private setupLighting(theme: (typeof ARENA_THEMES)[ArenaSkinId]): void {
    const hemi = new THREE.HemisphereLight(0xb8dcff, 0x16121f, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.85);
    key.position.set(7, 15, 9);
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

    const rim = new THREE.PointLight(theme.rim, 22, 34, 1.4);
    rim.position.set(-8.5, 6.2, -6.5);
    this.scene.add(rim);
    this.rimLight1 = rim;

    const rim2 = new THREE.PointLight(theme.secondary, 20, 34, 1.4);
    rim2.position.set(8.5, 6.2, -6.5);
    this.scene.add(rim2);
    this.rimLight2 = rim2;

    const warmCore = new THREE.PointLight(0xf59e0b, 14, 24, 1.6);
    warmCore.position.set(0, 4.8, 0);
    this.scene.add(warmCore);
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
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitZoom = 1.0;
    this.inspectedZone = null;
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

  private buildMasterDuelArena(theme: (typeof ARENA_THEMES)[ArenaSkinId]): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.vfxTextures.stoneTile.anisotropy = maxAniso;

    // 1. Panoramic Night Egyptian Colosseum & KaibaCorp Stadium Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(62, 32, 18),
      new THREE.MeshBasicMaterial({
        map: this.vfxTextures.colosseumSky,
        side: THREE.BackSide,
        fog: false,
        color: 0xd8e2f5,
      })
    );
    skyDome.position.y = 4.5;
    skyDome.rotation.y = Math.PI * 0.5;
    this.arenaRoot.add(skyDome);

    // 2. Carved Obsidian & Gold Egyptian Courtyard Floor
    const outerFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 30, 0.7, 36),
      new THREE.MeshStandardMaterial({
        map: this.vfxTextures.stoneTile,
        color: 0x9aa4bd,
        roughness: 0.72,
        metalness: 0.28,
      })
    );
    outerFloor.position.y = -0.78;
    this.arenaRoot.add(outerFloor);

    // 3. Stepped Hollow Egyptian Colosseum Amphitheater Tiers framing the back & flanks
    const sandstoneDark = new THREE.MeshStandardMaterial({
      color: 0x221d2b,
      roughness: 0.78,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    const sandstoneTop = new THREE.MeshStandardMaterial({
      map: this.vfxTextures.stoneTile,
      color: 0x3b3347,
      roughness: 0.76,
      metalness: 0.22,
      side: THREE.DoubleSide,
    });
    const goldInlayMat = new THREE.MeshStandardMaterial({
      color: theme.accent,
      emissive: theme.accent,
      emissiveIntensity: 0.65,
      roughness: 0.26,
      metalness: 0.85,
    });

    // True hollow amphitheater horseshoe arcs (open toward camera at +Z, centered around -Z backdrop)
    const tierSpecs = [
      { inner: 10.6, outer: 13.8, baseY: -0.45, h: 0.85 },
      { inner: 13.6, outer: 17.2, baseY: 0.4, h: 1.05 },
      { inner: 17.0, outer: 21.4, baseY: 1.45, h: 1.35 },
    ];
    for (const tier of tierSpecs) {
      // Inner vertical riser wall (openEnded = true -> NO solid interior cap blocking the arena!)
      const riserWall = new THREE.Mesh(
        new THREE.CylinderGeometry(
          tier.inner,
          tier.inner,
          tier.h,
          40,
          1,
          true,
          Math.PI * 0.42,
          Math.PI * 1.16
        ),
        sandstoneDark
      );
      riserWall.position.set(0, tier.baseY + tier.h * 0.5, -1.0);
      this.arenaRoot.add(riserWall);

      // Hollow horizontal step tread ring around the back & flanks
      const stepTread = new THREE.Mesh(
        new THREE.RingGeometry(
          tier.inner,
          tier.outer,
          40,
          1,
          Math.PI * 0.08,
          Math.PI * 0.84
        ),
        sandstoneTop
      );
      stepTread.rotation.x = -Math.PI / 2;
      stepTread.position.set(0, tier.baseY + tier.h, -1.0);
      this.arenaRoot.add(stepTread);

      // Luminous gold architectural trim inlay along each step rim
      const trimRing = new THREE.Mesh(
        new THREE.TorusGeometry(tier.inner + 0.04, 0.065, 8, 48, Math.PI * 0.84),
        goldInlayMat
      );
      trimRing.rotation.x = Math.PI / 2;
      trimRing.rotation.z = Math.PI * 1.08;
      trimRing.position.set(0, tier.baseY + tier.h + 0.02, -1.0);
      this.arenaRoot.add(trimRing);
    }

    // 4. Instanced Egyptian Colonnade Temple Pillars Ring (18 monumental pillars crowning the amphitheater)
    const pillarCount = 18;
    const pillarShaftGeo = new THREE.CylinderGeometry(0.4, 0.54, 6.2, 8);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x2e2838,
      roughness: 0.65,
      metalness: 0.34,
    });
    const pillarInst = new THREE.InstancedMesh(pillarShaftGeo, pillarMat, pillarCount);
    const capGeo = new THREE.BoxGeometry(1.36, 0.42, 1.36);
    const capInst = new THREE.InstancedMesh(capGeo, goldInlayMat, pillarCount);
    const pillarRadius = 15.4;

    for (let i = 0; i < pillarCount; i++) {
      // Span smoothly across left flank -> center north backdrop -> right flank (strictly behind duel stage)
      const t = i / (pillarCount - 1);
      const angle = Math.PI * 1.1 + t * Math.PI * 0.8;
      const px = Math.cos(angle) * pillarRadius;
      const pz = Math.sin(angle) * pillarRadius - 1.0;

      _mat4.makeTranslation(px, 4.45, pz);
      pillarInst.setMatrixAt(i, _mat4);
      _mat4.makeTranslation(px, 7.65, pz);
      capInst.setMatrixAt(i, _mat4);
    }
    pillarInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    this.arenaRoot.add(pillarInst, capInst);

    // 5. Overhead Rotating KaibaCorp / Neo-Egyptian Holographic Stadium Halo Ring
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 7.8, -1.6);
    const outerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(9.6, 0.075, 8, 64),
      new THREE.MeshBasicMaterial({
        color: theme.secondary,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    outerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(outerHalo);

    const innerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(8.9, 0.04, 8, 48),
      new THREE.MeshBasicMaterial({
        color: theme.accent,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    innerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(innerHalo);
    this.overheadHaloRing = haloGroup;
    this.arenaRoot.add(haloGroup);

    // 6. Raised Master Duel Obsidian & Gold Bezel Duel Stage Platform
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x161d2e,
      roughness: 0.34,
      metalness: 0.76,
    });
    const platform = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.44, 9.4), baseMat);
    platform.position.y = -0.21;
    platform.receiveShadow = !this.isSoftwareGl;
    this.arenaRoot.add(platform);

    // Subtle stepped stage skirt underneath platform
    const platformSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(13.3, 0.24, 10.3),
      new THREE.MeshStandardMaterial({ color: 0x0f1524, roughness: 0.55, metalness: 0.5 })
    );
    platformSkirt.position.y = -0.48;
    this.arenaRoot.add(platformSkirt);

    // Engraved Millennium/KaibaCorp Master Duel Playmat Plane
    const matTex = createMasterDuelMatTexture(theme, maxAniso);
    const matPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 8.6),
      new THREE.MeshStandardMaterial({
        map: matTex,
        color: 0xffffff,
        roughness: 0.42,
        metalness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    matPlane.rotation.x = -Math.PI / 2;
    matPlane.position.y = 0.015;
    this.matMesh = matPlane;
    this.arenaRoot.add(matPlane);

    // Gold/Cyan Bezel Rails around all 4 sides of the Playmat
    const railMat = new THREE.MeshStandardMaterial({
      color: theme.accent,
      emissive: theme.accent,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.85,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.1, 0.14), railMat);
    topRail.position.set(0, 0.05, -4.68);
    this.arenaRoot.add(topRail);
    const botRail = topRail.clone();
    botRail.position.z = 4.68;
    this.arenaRoot.add(botRail);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 9.48), railMat);
    leftRail.position.set(-6.18, 0.05, 0);
    this.arenaRoot.add(leftRail);
    const rightRail = leftRail.clone();
    rightRail.position.x = 6.18;
    this.arenaRoot.add(rightRail);

    // 7. 4 Monumental Corner Neo-Egyptian Obelisks + Levitating Millennium Pyramids + Fire Braziers + Stadium Sky Beams
    this.obeliskPyramids = [];
    this.brazierFlames = [];
    this.skyBeamMeshes = [];
    const pylonCoords: [number, number][] = [
      [-6.85, -5.05],
      [6.85, -5.05],
      [-6.85, 5.05],
      [6.85, 5.05],
    ];
    for (const [px, pz] of pylonCoords) {
      const pylon = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.62, 1.25),
        new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.6, metalness: 0.45 })
      );
      plinth.position.y = 0.31;
      pylon.add(plinth);

      const obelisk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.46, 3.1, 4),
        new THREE.MeshStandardMaterial({ color: 0x20283d, roughness: 0.34, metalness: 0.76 })
      );
      obelisk.rotation.y = Math.PI / 4;
      obelisk.position.y = 2.05;
      pylon.add(obelisk);

      // Gold Egyptian collar bands on obelisk
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), goldInlayMat);
      collar.position.y = 3.55;
      pylon.add(collar);

      // Levitating Spinning Golden Millennium Pyramid
      const pyramid = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 0.75,
          roughness: 0.18,
          metalness: 0.94,
        })
      );
      pyramid.position.y = 4.25;
      pylon.add(pyramid);
      this.obeliskPyramids.push(pyramid);

      // Flickering Fire Brazier Flame Core beside back obelisks
      if (pz < 0) {
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0xffa726,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 6), flameMat);
        flame.position.set(px > 0 ? -0.95 : 0.95, 1.25, 0.4);
        pylon.add(flame);
        this.brazierFlames.push(flame);

        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.22, 0.55, 8),
          new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.5, metalness: 0.7 })
        );
        bowl.position.set(px > 0 ? -0.95 : 0.95, 0.68, 0.4);
        pylon.add(bowl);

        // Vertical KaibaCorp Stadium Sky-Projector Light Beam
        const beamMat = new THREE.MeshBasicMaterial({
          color: theme.secondary,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.16, 15, 10, 1, true), beamMat);
        skyBeam.position.y = 11.4;
        pylon.add(skyBeam);
        this.skyBeamMeshes.push(skyBeam);
      }

      pylon.position.set(px, -0.45, pz);
      this.arenaRoot.add(pylon);
    }

    // Physical 3D Card Stacks (Deck, Extra Deck, Graveyard) on the Playmat wings!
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

    // Player wings: Deck (bottom-right), GY (mid-right), Extra (bottom-left)
    this.stackMeshes.pDeck = makeStack(4.65, 3.18, 0xeab308, true);
    this.stackMeshes.pGy = makeStack(4.65, 1.62, 0x64748b, false);
    this.stackMeshes.pExtra = makeStack(-4.65, 3.18, 0x9333ea, true);

    // Opponent wings: Deck (top-left), GY (mid-left), Extra (top-right)
    this.stackMeshes.oDeck = makeStack(-4.65, -3.18, 0xeab308, true);
    this.stackMeshes.oGy = makeStack(-4.65, -1.62, 0x64748b, false);
    this.stackMeshes.oExtra = makeStack(4.65, -3.18, 0x9333ea, true);

    // 8. Reactive <2000 LP Volcanic Magma / Energy Fissures embedded in the Colosseum Floor & Platform Edges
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

    // Glowing critical perimeter ring around the stage when LP < 2000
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

    // 9. Multi-Universe 3D Environmental Architecture Group
    this.arenaRoot.add(this.universeDecorGroup);
    this.rebuildUniverseDecor(this.currentSkin, theme);
  }

  private rebuildUniverseDecor(
    skin: ArenaSkinId,
    theme: { accent: number; secondary: number; rim: number }
  ): void {
    while (this.universeDecorGroup.children.length > 0) {
      const child = this.universeDecorGroup.children[0];
      this.universeDecorGroup.remove(child);
    }

    if (skin === 'pharaoh_sanctuary' || skin === 'millennium_gold') {
      // Universe 1: Sanctuaire Égyptien Millénaire — Step Pyramids, Solar Obelisks & Floating Millennium Eye
      const sandstoneMat = new THREE.MeshStandardMaterial({
        color: 0xc28e38,
        roughness: 0.45,
        metalness: 0.35,
      });
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        metalness: 0.85,
        roughness: 0.2,
      });
      for (const [px, pz, scale] of [
        [-19, -24, 1.35],
        [19, -24, 1.35],
        [0, -30, 1.85],
      ] as const) {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(5.2 * scale, 6.8 * scale, 4), sandstoneMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.position.set(px, 2.2 * scale, pz);
        this.universeDecorGroup.add(pyr);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 1.9 * scale, 4), goldTrimMat);
        cap.rotation.y = Math.PI / 4;
        cap.position.set(px, 5.1 * scale, pz);
        this.universeDecorGroup.add(cap);
      }

      // Levitating Solar Disk behind opponent
      const sunRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.2, 0.24, 12, 36),
        goldTrimMat
      );
      sunRing.position.set(0, 8.8, -19.5);
      this.universeDecorGroup.add(sunRing);
    } else if (skin === 'kaibacorp_cyan') {
      // Universe 2: Toit de la Tour KaibaCorp — Neon Skyscrapers, Holographic Ring & Helipad Beams
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0x09192e,
        roughness: 0.25,
        metalness: 0.85,
      });
      const neonCyanMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.82,
      });
      const skyscraperCoords: Array<[number, number, number, number]> = [
        [-21, -20, 3.6, 18],
        [-14, -25, 4.2, 23],
        [14, -25, 4.2, 23],
        [21, -20, 3.6, 18],
        [-24, -8, 3.2, 15],
        [24, -8, 3.2, 15],
      ];
      for (const [sx, sz, w, h] of skyscraperCoords) {
        const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
        bld.position.set(sx, h / 2 - 4, sz);
        this.universeDecorGroup.add(bld);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.35, w + 0.12), neonCyanMat);
        strip.position.set(sx, h - 4.4, sz);
        this.universeDecorGroup.add(strip);
      }

      const holoOrbit = new THREE.Mesh(
        new THREE.TorusGeometry(13.5, 0.14, 10, 48),
        neonCyanMat
      );
      holoOrbit.rotation.x = Math.PI / 2;
      holoOrbit.position.y = 4.2;
      this.universeDecorGroup.add(holoOrbit);
    } else if (skin === 'shadow_realm_void') {
      // Universe 3: Royaume des Ombres — Floating Basalt Islands, Chains & Dimensional Vortex Portal
      const islandMat = new THREE.MeshStandardMaterial({
        color: 0x1e0b36,
        roughness: 0.7,
        metalness: 0.25,
      });
      const portalMat = new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      });
      const islands: Array<[number, number, number, number]> = [
        [-15, 3.2, -14, 2.6],
        [15, 3.6, -14, 2.8],
        [-18, 1.8, 4, 2.1],
        [18, 2.1, 4, 2.2],
        [0, 5.2, -22, 3.8],
      ];
      for (const [ix, iy, iz, rad] of islands) {
        const rock = new THREE.Mesh(new THREE.ConeGeometry(rad, rad * 1.6, 6), islandMat);
        rock.rotation.x = Math.PI;
        rock.position.set(ix, iy, iz);
        this.universeDecorGroup.add(rock);
      }

      const vortexOuter = new THREE.Mesh(new THREE.RingGeometry(3.6, 5.4, 36), portalMat);
      vortexOuter.position.set(0, 7.8, -19.5);
      this.universeDecorGroup.add(vortexOuter);
    } else if (skin === 'battle_city_crimson') {
      // Universe 4: Sanctuaire Draconique Volcanique — Obsidian Fangs & Incandescent Lava Rings
      const obsidianMat = new THREE.MeshStandardMaterial({
        color: 0x1f090d,
        roughness: 0.45,
        metalness: 0.55,
      });
      const magmaMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
      });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const r = 16.5;
        const fang = new THREE.Mesh(new THREE.ConeGeometry(1.6, 7.5, 5), obsidianMat);
        fang.position.set(Math.cos(angle) * r, 2.4, Math.sin(angle) * r - 2);
        fang.rotation.z = (Math.cos(angle) * -0.22);
        this.universeDecorGroup.add(fang);
      }
      const lavaPool = new THREE.Mesh(new THREE.RingGeometry(10.5, 13.8, 40), magmaMat);
      lavaPool.rotation.x = -Math.PI / 2;
      lavaPool.position.y = -1.45;
      this.universeDecorGroup.add(lavaPool);
    } else if (skin === 'cyber_dome') {
      // Universe 5: Citadelle Spatiale Cyber-Numérique — Hexagonal Data Gateways & Orbital Rings
      const cyberMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.72,
        wireframe: true,
      });
      const coreGate = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.28, 8, 6), cyberMat);
      coreGate.position.set(0, 6.4, -18.5);
      this.universeDecorGroup.add(coreGate);

      const orbitalRing = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.16, 8, 48), cyberMat);
      orbitalRing.rotation.x = Math.PI / 2.3;
      orbitalRing.position.y = 2.5;
      this.universeDecorGroup.add(orbitalRing);
    } else if (skin === 'nordic_frost') {
      // Universe 6: Temple de Glace Nordique — Crystalline Ice Spires & Boreal Aurora Ribbon
      const crystalMat = new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.15,
        metalness: 0.75,
        transparent: true,
        opacity: 0.88,
      });
      const auroraMat = new THREE.MeshBasicMaterial({
        color: 0x2dd4bf,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const spireCoords: Array<[number, number, number]> = [
        [-15, -14, 7.5],
        [-11, -18, 9.2],
        [11, -18, 9.2],
        [15, -14, 7.5],
        [-17, 2, 6.0],
        [17, 2, 6.0],
      ];
      for (const [cx, cz, h] of spireCoords) {
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.45, h, 6), crystalMat);
        crystal.position.set(cx, h / 2 - 1.2, cz);
        this.universeDecorGroup.add(crystal);
      }

      const auroraArch = new THREE.Mesh(
        new THREE.CylinderGeometry(18, 18, 4.5, 32, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        auroraMat
      );
      auroraArch.position.set(0, 9.2, -4);
      this.universeDecorGroup.add(auroraArch);
    }

    // Shared Universe Perimeter Energy Ring & Twin Accent Beacons (Element 5)
    const energyRingMat = new THREE.MeshBasicMaterial({
      color: theme.accent,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerHaloRing = new THREE.Mesh(
      new THREE.TorusGeometry(11.8, 0.08, 8, 64),
      energyRingMat
    );
    outerHaloRing.rotation.x = Math.PI / 2;
    outerHaloRing.position.y = 0.08;
    this.universeDecorGroup.add(outerHaloRing);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: theme.secondary,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const bx of [-10.8, 10.8]) {
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), beaconMat);
      beacon.position.set(bx, 3.4, -8.5);
      this.universeDecorGroup.add(beacon);
    }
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
    flatCard.position.y = 0.02;
    if (slot.position === 'DEF') {
      flatCard.rotation.y = Math.PI / 2;
    }
    group.add(flatCard);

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

    // 1. Update arena theme if changed
    if (state.arenaSkin !== this.currentSkin) {
      this.currentSkin = state.arenaSkin;
      const theme = ARENA_THEMES[state.arenaSkin] ?? ARENA_THEMES.millennium_gold;
      this.scene.background = new THREE.Color(theme.bg);
      this.scene.fog = new THREE.FogExp2(theme.bg, 0.0115);
      this.rebuildUniverseDecor(state.arenaSkin, theme);
      if (this.matMesh) {
        const mat = this.matMesh.material as THREE.MeshStandardMaterial;
        const oldMap = mat.map;
        mat.map = createMasterDuelMatTexture(
          theme,
          this.renderer.capabilities.getMaxAnisotropy()
        );
        mat.needsUpdate = true;
        oldMap?.dispose();
      }
    }

    // 1b. Reactive <2000 LP Arena Destruction & Storm state
    const minLp = Math.min(state.players.player.lp, state.players.opponent.lp);
    const nextCrit = minLp > 0 && minLp < 2000;
    if (nextCrit !== this.isCriticalLpArena) {
      this.isCriticalLpArena = nextCrit;
      this.criticalCrackGroup.visible = nextCrit;
      const theme = ARENA_THEMES[this.currentSkin];
      if (this.rimLight1 && this.rimLight2) {
        this.rimLight1.color.setHex(nextCrit ? 0xf43f5e : theme.rim);
        this.rimLight2.color.setHex(nextCrit ? 0xfb923c : theme.secondary);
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

        // Layer Fighting-Game Impact VFX + Lore-Accurate 3D Signature Attack Projectile!
        this.spawnHitSparks(to, cardColor, isCritical);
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
          ev.type === 'TRAP' ? '#ec4899' : ev.type === 'SPELL' ? '#2dd4bf' : cardColor;
        this.spawnMagicCircle(center, circleColor, 2.9, 1.2);
        this.spawnEnergyWave(center, circleColor, false);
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
      this.baseFov = 40;
      this.baseCamPos.set(0, 6.7, 10.6);
      this.baseCamTarget.set(0, 0.72, 0.1);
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

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // 50ms micro-hitstop freeze frame on critical damage
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.renderer.render(this.scene, this.camera);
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

    // 0. Animate Egyptian Colosseum Architecture (Levitating Pyramids, Braziers, Stadium Halo)
    if (!this.reducedMotion) {
      for (let i = 0; i < this.obeliskPyramids.length; i++) {
        const pyr = this.obeliskPyramids[i];
        pyr.rotation.y += simDt * 1.35;
        pyr.position.y = 4.25 + Math.sin(elapsed * 2.1 + i * 1.4) * 0.14;
      }
      for (let i = 0; i < this.brazierFlames.length; i++) {
        const f = this.brazierFlames[i];
        const flicker = 0.88 + Math.sin(elapsed * 16 + i * 3.1) * 0.16;
        f.scale.set(0.92 + Math.sin(elapsed * 12 + i) * 0.08, flicker, 0.92);
      }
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
      const glitchAmount = Math.max(
        holo.isGlitched ? 0.55 : 0,
        isRecoiling ? 0.85 : 0,
        1 - holo.spawnProgress
      );
      for (const mat of holo.holoMaterials) {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uGlitch.value = glitchAmount;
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

    // 2. Animate holographic companion
    if (this.currentCompanion !== 'none' && !this.reducedMotion) {
      this.companionGroup.position.y = 0.18 + Math.sin(elapsed * 2.8) * 0.14;
      this.companionGroup.rotation.y = elapsed * 0.9;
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

    this.renderer.render(this.scene, this.camera);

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

    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.glassShardMesh.geometry.dispose();
    (this.glassShardMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
