import * as THREE from 'three';
import { ArenaSkinId } from './types';

export type UniverseSkyStyle =
  | 'desert_sunset'
  | 'domino_skyline'
  | 'abyss_nebula'
  | 'volcanic_caldera'
  | 'orbital_cosmos'
  | 'polar_aurora';

export type UniversePlaymatStyle =
  | 'egyptian_sandstone'
  | 'kaiba_solidvision'
  | 'shadow_occult'
  | 'volcanic_obsidian'
  | 'cyber_quantum'
  | 'nordic_glacier';

export type UniverseTerrainStyle =
  | 'desert_dunes'
  | 'kaiba_rooftop'
  | 'shadow_chasm'
  | 'lava_caldera'
  | 'orbital_station'
  | 'frozen_glacier';

export type UniverseMonumentStyle =
  | 'egyptian_obelisk'
  | 'kaiba_projector'
  | 'shadow_monolith'
  | 'dragon_magma_fang'
  | 'cyber_relay_pylon'
  | 'nordic_ice_spire';

export type UniverseParticleStyle =
  | 'sand_gold'
  | 'cyan_data'
  | 'shadow_wisps'
  | 'lava_embers'
  | 'matrix_stream'
  | 'arctic_snow';

export interface ArenaUniverseConfig {
  id: ArenaSkinId;
  canonicalId: Exclude<ArenaSkinId, 'millennium_gold'>;
  sky: {
    style: UniverseSkyStyle;
    zenithHex: string;
    midHex: string;
    horizonHex: string;
    glowHex: string;
    bgHex: number;
    fogHex: number;
    fogDensity: number;
  };
  lighting: {
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    rim1Color: number;
    rim1Intensity: number;
    rim2Color: number;
    rim2Intensity: number;
    coreColor: number;
    coreIntensity: number;
    exposure: number;
  };
  platform: {
    slabColor: number;
    slabRoughness: number;
    slabMetalness: number;
    skirtColor: number;
    railColor: number;
    railEmissive: number;
    railEmissiveIntensity: number;
    haloOuterColor: number;
    haloInnerColor: number;
  };
  playmat: {
    style: UniversePlaymatStyle;
    centerBg: string;
    midBg: string;
    edgeBg: string;
    gridColor: string;
    accentColor: string;
    goldColor: string;
    oppMonsterStroke: string;
    oppSpellStroke: string;
    playerMonsterStroke: string;
    playerSpellStroke: string;
  };
  terrain: {
    style: UniverseTerrainStyle;
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    roughness: number;
    metalness: number;
  };
  monumentStyle: UniverseMonumentStyle;
  particles: {
    style: UniverseParticleStyle;
    colorHex: number;
    count: number;
    size: number;
  };
  hud: {
    headerClass: string;
    dockClass: string;
    badgeClass: string;
    selectTextClass: string;
    turnTextClass: string;
    phaseActiveClass: string;
    tickerClass: string;
    accentBarClass: string;
  };
}

const PHARAOH_CONFIG: ArenaUniverseConfig = {
  id: 'pharaoh_sanctuary',
  canonicalId: 'pharaoh_sanctuary',
  sky: {
    style: 'desert_sunset',
    zenithHex: '#181028',
    midHex: '#59291a',
    horizonHex: '#e08e36',
    glowHex: '#fde047',
    bgHex: 0x2a180d,
    fogHex: 0x3b2110,
    fogDensity: 0.0115,
  },
  lighting: {
    hemiSky: 0xffd59e,
    hemiGround: 0x452612,
    hemiIntensity: 1.2,
    keyColor: 0xffe4a8,
    keyIntensity: 2.25,
    keyPos: [9, 15, 8],
    rim1Color: 0xf59e0b,
    rim1Intensity: 26,
    rim2Color: 0xfacc15,
    rim2Intensity: 24,
    coreColor: 0xfbbf24,
    coreIntensity: 16,
    exposure: 1.18,
  },
  platform: {
    slabColor: 0x4a341c,
    slabRoughness: 0.52,
    slabMetalness: 0.35,
    skirtColor: 0x2c1d0e,
    railColor: 0xfacc15,
    railEmissive: 0xd97706,
    railEmissiveIntensity: 0.85,
    haloOuterColor: 0xf59e0b,
    haloInnerColor: 0xfde047,
  },
  playmat: {
    style: 'egyptian_sandstone',
    centerBg: '#3a2713',
    midBg: '#27190b',
    edgeBg: '#120b05',
    gridColor: '#f5b942',
    accentColor: '#fde047',
    goldColor: '#facc15',
    oppMonsterStroke: 'rgba(251, 146, 60, 0.88)',
    oppSpellStroke: 'rgba(245, 158, 11, 0.72)',
    playerMonsterStroke: 'rgba(250, 204, 21, 0.92)',
    playerSpellStroke: 'rgba(217, 119, 6, 0.82)',
  },
  terrain: {
    style: 'desert_dunes',
    primaryHex: '#b47838',
    secondaryHex: '#804c1e',
    accentHex: '#f59e0b',
    roughness: 0.86,
    metalness: 0.08,
  },
  monumentStyle: 'egyptian_obelisk',
  particles: {
    style: 'sand_gold',
    colorHex: 0xfde047,
    count: 72,
    size: 0.1,
  },
  hud: {
    headerClass: 'bg-[#170f06]/94 border-b border-amber-400/55',
    dockClass: 'bg-[#140d05]/96 border-t border-amber-400/55',
    badgeClass: 'bg-[#2a1b08] border-amber-400/70 text-amber-200',
    selectTextClass: 'text-amber-200',
    turnTextClass: 'text-amber-300',
    phaseActiveClass: 'bg-amber-400 text-slate-950 border-amber-200',
    tickerClass: 'bg-[#241608]/94 border-amber-400/65 text-amber-100',
    accentBarClass: 'from-amber-500 via-yellow-400 to-orange-400',
  },
};

export const ARENA_UNIVERSE_CONFIGS: Record<ArenaSkinId, ArenaUniverseConfig> = {
  millennium_gold: { ...PHARAOH_CONFIG, id: 'millennium_gold' },
  pharaoh_sanctuary: PHARAOH_CONFIG,
  kaibacorp_cyan: {
    id: 'kaibacorp_cyan',
    canonicalId: 'kaibacorp_cyan',
    sky: {
      style: 'domino_skyline',
      zenithHex: '#040a1a',
      midHex: '#0a2548',
      horizonHex: '#155e75',
      glowHex: '#22d3ee',
      bgHex: 0x061326,
      fogHex: 0x0a223d,
      fogDensity: 0.0105,
    },
    lighting: {
      hemiSky: 0x7dd3fc,
      hemiGround: 0x081629,
      hemiIntensity: 1.15,
      keyColor: 0xe0f7ff,
      keyIntensity: 2.0,
      keyPos: [-8, 16, 10],
      rim1Color: 0x22d3ee,
      rim1Intensity: 28,
      rim2Color: 0x38bdf8,
      rim2Intensity: 26,
      coreColor: 0x06b6d4,
      coreIntensity: 16,
      exposure: 1.16,
    },
    platform: {
      slabColor: 0x0f2540,
      slabRoughness: 0.22,
      slabMetalness: 0.9,
      skirtColor: 0x081426,
      railColor: 0x22d3ee,
      railEmissive: 0x0891b2,
      railEmissiveIntensity: 1.15,
      haloOuterColor: 0x22d3ee,
      haloInnerColor: 0xbae6fd,
    },
    playmat: {
      style: 'kaiba_solidvision',
      centerBg: '#0c2745',
      midBg: '#071930',
      edgeBg: '#030b18',
      gridColor: '#22d3ee',
      accentColor: '#7dd3fc',
      goldColor: '#38bdf8',
      oppMonsterStroke: 'rgba(56, 189, 248, 0.88)',
      oppSpellStroke: 'rgba(125, 211, 252, 0.72)',
      playerMonsterStroke: 'rgba(34, 211, 238, 0.95)',
      playerSpellStroke: 'rgba(14, 165, 233, 0.82)',
    },
    terrain: {
      style: 'kaiba_rooftop',
      primaryHex: '#18324d',
      secondaryHex: '#0b1a2d',
      accentHex: '#22d3ee',
      roughness: 0.34,
      metalness: 0.82,
    },
    monumentStyle: 'kaiba_projector',
    particles: {
      style: 'cyan_data',
      colorHex: 0x22d3ee,
      count: 72,
      size: 0.095,
    },
    hud: {
      headerClass: 'bg-[#041122]/94 border-b border-cyan-400/60',
      dockClass: 'bg-[#030e1c]/96 border-t border-cyan-400/60',
      badgeClass: 'bg-[#08223d] border-cyan-400/75 text-cyan-200',
      selectTextClass: 'text-cyan-200',
      turnTextClass: 'text-cyan-300',
      phaseActiveClass: 'bg-cyan-400 text-slate-950 border-cyan-100',
      tickerClass: 'bg-[#061c33]/94 border-cyan-400/65 text-cyan-100',
      accentBarClass: 'from-cyan-400 via-sky-400 to-blue-500',
    },
  },
  shadow_realm_void: {
    id: 'shadow_realm_void',
    canonicalId: 'shadow_realm_void',
    sky: {
      style: 'abyss_nebula',
      zenithHex: '#090214',
      midHex: '#2a0845',
      horizonHex: '#5b147a',
      glowHex: '#e879f9',
      bgHex: 0x120521,
      fogHex: 0x1e0836,
      fogDensity: 0.0125,
    },
    lighting: {
      hemiSky: 0xd8b4fe,
      hemiGround: 0x1a042b,
      hemiIntensity: 1.05,
      keyColor: 0xf3d4ff,
      keyIntensity: 1.85,
      keyPos: [5, 14, -7],
      rim1Color: 0xc084fc,
      rim1Intensity: 30,
      rim2Color: 0xe879f9,
      rim2Intensity: 28,
      coreColor: 0xa855f7,
      coreIntensity: 18,
      exposure: 1.15,
    },
    platform: {
      slabColor: 0x200c36,
      slabRoughness: 0.44,
      slabMetalness: 0.58,
      skirtColor: 0x120521,
      railColor: 0xd946ef,
      railEmissive: 0x9333ea,
      railEmissiveIntensity: 1.1,
      haloOuterColor: 0xc084fc,
      haloInnerColor: 0xf0abfc,
    },
    playmat: {
      style: 'shadow_occult',
      centerBg: '#270e45',
      midBg: '#17072c',
      edgeBg: '#090212',
      gridColor: '#c084fc',
      accentColor: '#f0abfc',
      goldColor: '#e879f9',
      oppMonsterStroke: 'rgba(232, 121, 249, 0.88)',
      oppSpellStroke: 'rgba(244, 114, 182, 0.75)',
      playerMonsterStroke: 'rgba(192, 132, 252, 0.92)',
      playerSpellStroke: 'rgba(168, 85, 247, 0.82)',
    },
    terrain: {
      style: 'shadow_chasm',
      primaryHex: '#250e3d',
      secondaryHex: '#0f041c',
      accentHex: '#d946ef',
      roughness: 0.68,
      metalness: 0.35,
    },
    monumentStyle: 'shadow_monolith',
    particles: {
      style: 'shadow_wisps',
      colorHex: 0xe879f9,
      count: 72,
      size: 0.115,
    },
    hud: {
      headerClass: 'bg-[#140524]/94 border-b border-fuchsia-400/55',
      dockClass: 'bg-[#10041d]/96 border-t border-fuchsia-400/55',
      badgeClass: 'bg-[#2a0c47] border-fuchsia-400/75 text-fuchsia-200',
      selectTextClass: 'text-fuchsia-200',
      turnTextClass: 'text-fuchsia-300',
      phaseActiveClass: 'bg-fuchsia-400 text-slate-950 border-fuchsia-100',
      tickerClass: 'bg-[#210938]/94 border-fuchsia-400/65 text-fuchsia-100',
      accentBarClass: 'from-purple-500 via-fuchsia-400 to-pink-400',
    },
  },
  battle_city_crimson: {
    id: 'battle_city_crimson',
    canonicalId: 'battle_city_crimson',
    sky: {
      style: 'volcanic_caldera',
      zenithHex: '#120406',
      midHex: '#4a1012',
      horizonHex: '#c23616',
      glowHex: '#fb923c',
      bgHex: 0x210808,
      fogHex: 0x380e0a,
      fogDensity: 0.012,
    },
    lighting: {
      hemiSky: 0xfda4af,
      hemiGround: 0x5c1408,
      hemiIntensity: 1.15,
      keyColor: 0xffcfb3,
      keyIntensity: 2.15,
      keyPos: [10, 12, 6],
      rim1Color: 0xf43f5e,
      rim1Intensity: 30,
      rim2Color: 0xf97316,
      rim2Intensity: 28,
      coreColor: 0xea580c,
      coreIntensity: 20,
      exposure: 1.18,
    },
    platform: {
      slabColor: 0x261012,
      slabRoughness: 0.56,
      slabMetalness: 0.48,
      skirtColor: 0x160708,
      railColor: 0xf97316,
      railEmissive: 0xe11d48,
      railEmissiveIntensity: 1.2,
      haloOuterColor: 0xf43f5e,
      haloInnerColor: 0xfb923c,
    },
    playmat: {
      style: 'volcanic_obsidian',
      centerBg: '#2e1010',
      midBg: '#1c090a',
      edgeBg: '#0c0405',
      gridColor: '#fb7185',
      accentColor: '#fb923c',
      goldColor: '#f97316',
      oppMonsterStroke: 'rgba(244, 63, 94, 0.9)',
      oppSpellStroke: 'rgba(251, 113, 133, 0.76)',
      playerMonsterStroke: 'rgba(251, 146, 60, 0.94)',
      playerSpellStroke: 'rgba(249, 115, 22, 0.82)',
    },
    terrain: {
      style: 'lava_caldera',
      primaryHex: '#241212',
      secondaryHex: '#ea580c',
      accentHex: '#f43f5e',
      roughness: 0.62,
      metalness: 0.25,
    },
    monumentStyle: 'dragon_magma_fang',
    particles: {
      style: 'lava_embers',
      colorHex: 0xfb923c,
      count: 72,
      size: 0.11,
    },
    hud: {
      headerClass: 'bg-[#1c070a]/94 border-b border-rose-500/60',
      dockClass: 'bg-[#170608]/96 border-t border-orange-500/60',
      badgeClass: 'bg-[#360d12] border-rose-400/75 text-orange-200',
      selectTextClass: 'text-orange-200',
      turnTextClass: 'text-orange-300',
      phaseActiveClass: 'bg-orange-400 text-slate-950 border-orange-100',
      tickerClass: 'bg-[#2c0b0e]/94 border-orange-400/65 text-orange-100',
      accentBarClass: 'from-rose-600 via-orange-500 to-amber-400',
    },
  },
  cyber_dome: {
    id: 'cyber_dome',
    canonicalId: 'cyber_dome',
    sky: {
      style: 'orbital_cosmos',
      zenithHex: '#020b0a',
      midHex: '#052922',
      horizonHex: '#0c5c4a',
      glowHex: '#34d399',
      bgHex: 0x041714,
      fogHex: 0x06241d,
      fogDensity: 0.0095,
    },
    lighting: {
      hemiSky: 0x6ee7b7,
      hemiGround: 0x051c17,
      hemiIntensity: 1.15,
      keyColor: 0xd1fae5,
      keyIntensity: 2.0,
      keyPos: [-9, 17, 7],
      rim1Color: 0x10b981,
      rim1Intensity: 28,
      rim2Color: 0x2dd4bf,
      rim2Intensity: 26,
      coreColor: 0x34d399,
      coreIntensity: 16,
      exposure: 1.15,
    },
    platform: {
      slabColor: 0x0a241e,
      slabRoughness: 0.24,
      slabMetalness: 0.88,
      skirtColor: 0x051411,
      railColor: 0x10b981,
      railEmissive: 0x059669,
      railEmissiveIntensity: 1.15,
      haloOuterColor: 0x10b981,
      haloInnerColor: 0x6ee7b7,
    },
    playmat: {
      style: 'cyber_quantum',
      centerBg: '#092b24',
      midBg: '#061c17',
      edgeBg: '#020d0b',
      gridColor: '#10b981',
      accentColor: '#34d399',
      goldColor: '#6ee7b7',
      oppMonsterStroke: 'rgba(45, 212, 191, 0.88)',
      oppSpellStroke: 'rgba(52, 211, 153, 0.74)',
      playerMonsterStroke: 'rgba(16, 185, 129, 0.95)',
      playerSpellStroke: 'rgba(110, 231, 183, 0.82)',
    },
    terrain: {
      style: 'orbital_station',
      primaryHex: '#0c2620',
      secondaryHex: '#051412',
      accentHex: '#10b981',
      roughness: 0.32,
      metalness: 0.85,
    },
    monumentStyle: 'cyber_relay_pylon',
    particles: {
      style: 'matrix_stream',
      colorHex: 0x34d399,
      count: 72,
      size: 0.095,
    },
    hud: {
      headerClass: 'bg-[#041713]/94 border-b border-emerald-400/60',
      dockClass: 'bg-[#03120f]/96 border-t border-emerald-400/60',
      badgeClass: 'bg-[#072b23] border-emerald-400/75 text-emerald-200',
      selectTextClass: 'text-emerald-200',
      turnTextClass: 'text-emerald-300',
      phaseActiveClass: 'bg-emerald-400 text-slate-950 border-emerald-100',
      tickerClass: 'bg-[#06241d]/94 border-emerald-400/65 text-emerald-100',
      accentBarClass: 'from-emerald-400 via-teal-400 to-cyan-400',
    },
  },
  nordic_frost: {
    id: 'nordic_frost',
    canonicalId: 'nordic_frost',
    sky: {
      style: 'polar_aurora',
      zenithHex: '#040e1f',
      midHex: '#0d3154',
      horizonHex: '#256c8f',
      glowHex: '#5eead4',
      bgHex: 0x0b2238,
      fogHex: 0x163954,
      fogDensity: 0.01,
    },
    lighting: {
      hemiSky: 0xbae6fd,
      hemiGround: 0x16324a,
      hemiIntensity: 1.35,
      keyColor: 0xe0f2fe,
      keyIntensity: 2.2,
      keyPos: [8, 16, 11],
      rim1Color: 0x38bdf8,
      rim1Intensity: 28,
      rim2Color: 0x2dd4bf,
      rim2Intensity: 26,
      coreColor: 0x7dd3fc,
      coreIntensity: 16,
      exposure: 1.22,
    },
    platform: {
      slabColor: 0x1c3d59,
      slabRoughness: 0.18,
      slabMetalness: 0.45,
      skirtColor: 0x0e2438,
      railColor: 0x7dd3fc,
      railEmissive: 0x0284c7,
      railEmissiveIntensity: 1.05,
      haloOuterColor: 0x38bdf8,
      haloInnerColor: 0x5eead4,
    },
    playmat: {
      style: 'nordic_glacier',
      centerBg: '#153b59',
      midBg: '#0d2842',
      edgeBg: '#061526',
      gridColor: '#7dd3fc',
      accentColor: '#5eead4',
      goldColor: '#bae6fd',
      oppMonsterStroke: 'rgba(125, 211, 252, 0.9)',
      oppSpellStroke: 'rgba(94, 234, 212, 0.78)',
      playerMonsterStroke: 'rgba(56, 189, 248, 0.95)',
      playerSpellStroke: 'rgba(45, 212, 191, 0.84)',
    },
    terrain: {
      style: 'frozen_glacier',
      primaryHex: '#528fb3',
      secondaryHex: '#255273',
      accentHex: '#5eead4',
      roughness: 0.22,
      metalness: 0.28,
    },
    monumentStyle: 'nordic_ice_spire',
    particles: {
      style: 'arctic_snow',
      colorHex: 0xe0f2fe,
      count: 72,
      size: 0.09,
    },
    hud: {
      headerClass: 'bg-[#071a2e]/94 border-b border-sky-300/60',
      dockClass: 'bg-[#061626]/96 border-t border-teal-300/60',
      badgeClass: 'bg-[#0d2e4d] border-sky-300/75 text-sky-100',
      selectTextClass: 'text-sky-100',
      turnTextClass: 'text-sky-200',
      phaseActiveClass: 'bg-sky-300 text-slate-950 border-white',
      tickerClass: 'bg-[#0b2640]/94 border-sky-300/65 text-sky-100',
      accentBarClass: 'from-sky-300 via-cyan-300 to-teal-300',
    },
  },
};

export function getArenaUniverseConfig(skin: ArenaSkinId): ArenaUniverseConfig {
  return ARENA_UNIVERSE_CONFIGS[skin] ?? ARENA_UNIVERSE_CONFIGS.pharaoh_sanctuary;
}

// ============================================================================
// ZERO-GC SCRATCH MATH OBJECTS FOR LIVE UNIVERSE ANIMATIONS
// ============================================================================
const _uMat4 = new THREE.Matrix4();
const _uPos = new THREE.Vector3();
const _uQuat = new THREE.Quaternion();
const _uScale = new THREE.Vector3();
const _uAxis = new THREE.Vector3(0, 1, 0);

interface AmbientParticleSeed {
  angle: number;
  radius: number;
  y: number;
  speed: number;
  phase: number;
  scale: number;
}

export interface UniverseWorldHandles {
  root: THREE.Group;
  spinObjects: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>;
  bobObjects: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }>;
  flickerFlames: THREE.Mesh[];
  pulseMaterials: Array<{ mat: THREE.MeshBasicMaterial; baseOpacity: number; amp: number; speed: number; phase: number }>;
  auroraMeshes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }>;
  searchlights: Array<{ obj: THREE.Object3D; baseRotZ: number; phase: number }>;
  ambientParticles: {
    style: UniverseParticleStyle;
    mesh: THREE.InstancedMesh;
    seeds: AmbientParticleSeed[];
  } | null;
}

// ============================================================================
// PROCEDURAL SKY DOME TEXTURE GENERATOR (6 RADICALLY DISTINCT SKIES)
// ============================================================================
export function createUniverseSkyTexture(cfg: ArenaUniverseConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, cfg.sky.zenithHex);
  grad.addColorStop(0.45, cfg.sky.midHex);
  grad.addColorStop(0.68, cfg.sky.horizonHex);
  grad.addColorStop(1, cfg.sky.zenithHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Deterministic pseudo-random helper so every sky looks hand-composed
  let seed = cfg.sky.bgHex + 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (cfg.sky.style === 'desert_sunset') {
    // Blazing Egyptian sun disk & warm golden desert dusk rays
    const sunGrad = ctx.createRadialGradient(512, 295, 10, 512, 295, 220);
    sunGrad.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
    sunGrad.addColorStop(0.22, 'rgba(253, 224, 71, 0.72)');
    sunGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.28)');
    sunGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle desert heat cloud bands & golden twilight stars
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(254, 215, 170, ${0.06 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(rand() * 1024, 180 + rand() * 140, 90 + rand() * 140, 8 + rand() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = `rgba(255, 248, 220, ${0.35 + rand() * 0.55})`;
      const s = 1 + rand() * 1.8;
      ctx.fillRect(rand() * 1024, rand() * 180, s, s);
    }
  } else if (cfg.sky.style === 'domino_skyline') {
    // Glowing cyan Domino City horizon + distant silhouette skyscrapers + diagonal searchlights
    const cityGlow = ctx.createLinearGradient(0, 210, 0, 340);
    cityGlow.addColorStop(0, 'rgba(34, 211, 238, 0)');
    cityGlow.addColorStop(0.6, 'rgba(34, 211, 238, 0.34)');
    cityGlow.addColorStop(1, 'rgba(6, 182, 212, 0.12)');
    ctx.fillStyle = cityGlow;
    ctx.fillRect(0, 210, 1024, 140);

    // Diagonal stadium searchlights in the sky
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const bx = 90 + i * 170;
      const beamGrad = ctx.createLinearGradient(bx, 340, bx + (i % 2 === 0 ? 75 : -75), 40);
      beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(bx - 12, 340);
      ctx.lineTo(bx + 12, 340);
      ctx.lineTo(bx + (i % 2 === 0 ? 95 : -95), 40);
      ctx.lineTo(bx + (i % 2 === 0 ? 40 : -40), 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant skyline silhouettes with lit cyan windows
    for (let x = 0; x < 1024; x += 26) {
      const bh = 45 + rand() * 95;
      ctx.fillStyle = '#040d1d';
      ctx.fillRect(x, 345 - bh, 22, bh + 40);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      for (let wy = 345 - bh + 6; wy < 335; wy += 9) {
        if (rand() > 0.35) ctx.fillRect(x + 4, wy, 5, 4);
        if (rand() > 0.35) ctx.fillRect(x + 12, wy, 5, 4);
      }
    }
  } else if (cfg.sky.style === 'abyss_nebula') {
    // Swirling occult purple/magenta shadow nebula clouds & eerie crimson rift
    for (let i = 0; i < 24; i++) {
      const cx = rand() * 1024;
      const cy = 70 + rand() * 260;
      const rad = 55 + rand() * 115;
      const nGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      const isPink = i % 3 === 0;
      nGrad.addColorStop(0, isPink ? 'rgba(232, 121, 249, 0.34)' : 'rgba(147, 51, 234, 0.34)');
      nGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Arcane dimensional horizon rift
    const riftGrad = ctx.createRadialGradient(512, 280, 12, 512, 280, 180);
    riftGrad.addColorStop(0, 'rgba(240, 171, 252, 0.72)');
    riftGrad.addColorStop(0.35, 'rgba(168, 85, 247, 0.42)');
    riftGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = riftGrad;
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(240, 171, 252, ${0.3 + rand() * 0.65})`;
      const s = 1 + rand() * 2;
      ctx.fillRect(rand() * 1024, rand() * 290, s, s);
    }
  } else if (cfg.sky.style === 'volcanic_caldera') {
    // Incandescent magma glow from below + swirling dark volcanic ash plumes + bright embers
    const lavaGlow = ctx.createLinearGradient(0, 210, 0, 390);
    lavaGlow.addColorStop(0, 'rgba(239, 68, 68, 0)');
    lavaGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.55)');
    lavaGlow.addColorStop(0.85, 'rgba(250, 204, 21, 0.48)');
    lavaGlow.addColorStop(1, 'rgba(127, 29, 29, 0.6)');
    ctx.fillStyle = lavaGlow;
    ctx.fillRect(0, 210, 1024, 200);

    // Ash smoke clouds
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(28, 12, 12, ${0.26 + rand() * 0.25})`;
      ctx.beginPath();
      ctx.ellipse(rand() * 1024, 90 + rand() * 180, 75 + rand() * 130, 18 + rand() * 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floating glowing embers in sky
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(254, 240, 138, 0.9)';
      const s = 1.2 + rand() * 2.4;
      ctx.fillRect(rand() * 1024, 80 + rand() * 260, s, s);
    }
  } else if (cfg.sky.style === 'orbital_cosmos') {
    // Deep space starfield + emerald cosmic nebula + subtle orbital wireframe latitude/longitude lines
    for (let i = 0; i < 18; i++) {
      const cx = rand() * 1024;
      const cy = 60 + rand() * 240;
      const rad = 60 + rand() * 120;
      const eGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      eGrad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
      eGrad.addColorStop(1, 'rgba(6, 78, 59, 0)');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp cosmic grid lines
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 32; y < 380; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rand() > 0.25 ? 'rgba(209, 250, 229, 0.85)' : 'rgba(52, 211, 153, 0.9)';
      const s = 1 + rand() * 2.1;
      ctx.fillRect(rand() * 1024, rand() * 340, s, s);
    }
  } else if (cfg.sky.style === 'polar_aurora') {
    // Crisp starry Arctic sky + luminous multi-band Aurora Borealis curtains!
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `rgba(224, 242, 254, ${0.35 + rand() * 0.65})`;
      const s = 1 + rand() * 2;
      ctx.fillRect(rand() * 1024, rand() * 270, s, s);
    }
    // Sweeping Aurora Borealis wave bands
    for (let band = 0; band < 4; band++) {
      const baseY = 120 + band * 44;
      const aGrad = ctx.createLinearGradient(0, baseY - 55, 0, baseY + 55);
      aGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
      aGrad.addColorStop(0.4, band % 2 === 0 ? 'rgba(52, 211, 153, 0.42)' : 'rgba(56, 189, 248, 0.42)');
      aGrad.addColorStop(0.7, 'rgba(125, 211, 252, 0.24)');
      aGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 60);
      for (let x = 0; x <= 1024; x += 32) {
        const wave = Math.sin(x * 0.012 + band * 1.4) * 28 + Math.cos(x * 0.025 + band) * 14;
        ctx.lineTo(x, baseY + wave - 42);
      }
      ctx.lineTo(1024, baseY + 60);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// PROCEDURAL OUTER TERRAIN TEXTURE GENERATOR (6 DISTINCT WORLD SURFACES)
// ============================================================================
export function createUniverseOuterTerrainTexture(
  cfg: ArenaUniverseConfig,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = cfg.terrain.primaryHex;
  ctx.fillRect(0, 0, 512, 512);

  if (cfg.terrain.style === 'desert_dunes') {
    // Wind-rippled Sahara sand waves + golden sandstone flagstones
    for (let y = 0; y < 512; y += 24) {
      ctx.strokeStyle = y % 48 === 0 ? 'rgba(254, 240, 138, 0.28)' : 'rgba(92, 48, 12, 0.34)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        const wy = y + Math.sin(x * 0.024 + y * 0.04) * 7;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.strokeRect(i + 4, 4, 120, 120);
      ctx.strokeRect(i + 4, 260, 120, 120);
    }
  } else if (cfg.terrain.style === 'kaiba_rooftop') {
    // Metallic brushed titanium plates + glowing cyan helipad deck grid
    ctx.fillStyle = '#112238';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.38)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.lineWidth = 1;
    for (let y = 16; y < 512; y += 64) {
      for (let x = 16; x < 512; x += 64) {
        ctx.strokeRect(x, y, 32, 32);
      }
    }
  } else if (cfg.terrain.style === 'shadow_chasm') {
    // Cracked dark abyssal stone veined with luminous purple-magenta energy fissures
    ctx.fillStyle = '#150626';
    ctx.fillRect(0, 0, 512, 512);
    const drawCrack = (x0: number, y0: number, x1: number, y1: number) => {
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.65)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo((x0 + x1) * 0.5 + 22, (y0 + y1) * 0.5 - 18);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 208, 254, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    drawCrack(0, 80, 512, 220);
    drawCrack(60, 0, 380, 512);
    drawCrack(480, 20, 120, 490);
    drawCrack(0, 380, 512, 310);
  } else if (cfg.terrain.style === 'lava_caldera') {
    // Glowing molten lava river network slicing dark basalt volcanic crust!
    ctx.fillStyle = '#1c0c0c';
    ctx.fillRect(0, 0, 512, 512);
    const drawLavaVein = (pts: Array<[number, number]>, width: number) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = width + 10;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.95)';
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
      ctx.lineWidth = Math.max(2, width * 0.35);
      ctx.stroke();
    };
    drawLavaVein([[0, 120], [140, 180], [280, 110], [420, 210], [512, 160]], 12);
    drawLavaVein([[100, 0], [160, 170], [240, 340], [320, 512]], 10);
    drawLavaVein([[0, 390], [170, 330], [360, 410], [512, 360]], 11);
    drawLavaVein([[390, 0], [340, 190], [430, 390], [390, 512]], 9);
  } else if (cfg.terrain.style === 'orbital_station') {
    // Emerald hexagonal cyber matrix plating
    ctx.fillStyle = '#071b17';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 2;
    const r = 36;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 12; row++) {
      for (let col = -1; col < 12; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (cfg.terrain.style === 'frozen_glacier') {
    // Translucent-look pale glacier ice sheet with crystalline frost cracks
    const iceGrad = ctx.createRadialGradient(256, 256, 30, 256, 256, 360);
    iceGrad.addColorStop(0, '#7dd3fc');
    iceGrad.addColorStop(0.5, '#3b82a8');
    iceGrad.addColorStop(1, '#1d4c6e');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 2.5;
    const cracks: Array<Array<[number, number]>> = [
      [[0, 90], [180, 140], [340, 80], [512, 160]],
      [[80, 0], [190, 210], [130, 390], [210, 512]],
      [[380, 0], [310, 240], [450, 380], [360, 512]],
      [[0, 360], [220, 310], [410, 420], [512, 340]],
    ];
    for (const c of cracks) {
      ctx.beginPath();
      c.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// PROCEDURAL MASTER DUEL PLAYMAT TEXTURE (6 COMPLETELY BESPOKE BOARD DESIGNS)
// ============================================================================
export function createUniversePlaymatTexture(
  cfg: ArenaUniverseConfig,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const pm = cfg.playmat;

  // 1. Base radial stone / tech / ice / volcanic gradient
  const grad = ctx.createRadialGradient(512, 512, 70, 512, 512, 690);
  grad.addColorStop(0, pm.centerBg);
  grad.addColorStop(0.55, pm.midBg);
  grad.addColorStop(1, pm.edgeBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // 2. Universe-specific full-mat surface pattern
  ctx.save();
  if (pm.style === 'egyptian_sandstone') {
    // Carved temple stone block grid + golden hieroglyphic trim bands
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.lineWidth = 2;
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
    // Sunburst rays emanating from center
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.12)';
    ctx.lineWidth = 3;
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(512 + Math.cos(ang) * 100, 512 + Math.sin(ang) * 100);
      ctx.lineTo(512 + Math.cos(ang) * 580, 512 + Math.sin(ang) * 580);
      ctx.stroke();
    }
  } else if (pm.style === 'kaiba_solidvision') {
    // High-tech cyan Solid-Vision holographic circuit tracks & angular tech brackets
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 32; i < 1024; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 1024);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 3;
    const traces: Array<Array<[number, number]>> = [
      [[40, 440], [220, 440], [280, 500], [420, 500]],
      [[984, 440], [804, 440], [744, 500], [604, 500]],
      [[40, 584], [220, 584], [280, 524], [420, 524]],
      [[984, 584], [804, 584], [744, 524], [604, 524]],
    ];
    for (const tr of traces) {
      ctx.beginPath();
      tr.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  } else if (pm.style === 'shadow_occult') {
    // Concentric occult summoning rings + arcane astral geometry
    ctx.strokeStyle = 'rgba(217, 70, 239, 0.24)';
    ctx.lineWidth = 3;
    for (const r of [180, 290, 410, 475]) {
      ctx.beginPath();
      ctx.arc(512, 512, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 8-point Shadow Seal star
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.22)';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i * Math.PI) / 2 + (k * Math.PI) / 4;
        const px = 512 + Math.cos(a) * 410;
        const py = 512 + Math.sin(a) * 410;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (pm.style === 'volcanic_obsidian') {
    // Glowing molten lava cracks veining across charred basalt stone
    const fissures: Array<Array<[number, number]>> = [
      [[40, 240], [210, 290], [380, 460], [512, 512]],
      [[984, 240], [814, 290], [644, 460], [512, 512]],
      [[40, 784], [210, 734], [380, 564], [512, 512]],
      [[984, 784], [814, 734], [644, 564], [512, 512]],
      [[512, 36], [490, 260], [534, 420], [512, 512]],
      [[512, 988], [534, 764], [490, 604], [512, 512]],
    ];
    for (const f of fissures) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.36)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      f.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (pm.style === 'cyber_quantum') {
    // Full honeycomb emerald hexagon data grid
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.lineWidth = 1.8;
    const hr = 44;
    const dx = hr * 1.5;
    const dy = hr * Math.sqrt(3);
    for (let row = 0; row < 15; row++) {
      for (let col = 0; col < 17; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * hr;
          const py = cy + Math.sin(a) * hr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (pm.style === 'nordic_glacier') {
    // Frosted crystalline ice shards + Nordic Vegvisir compass lines
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = 2.5;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(512 + Math.cos(ang) * 90, 512 + Math.sin(ang) * 90);
      ctx.lineTo(512 + Math.cos(ang) * 470, 512 + Math.sin(ang) * 470);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(512, 512, 340, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Outer Border Frame
  ctx.strokeStyle = pm.gridColor;
  ctx.lineWidth = 7;
  ctx.strokeRect(18, 18, 988, 988);
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.65;
  ctx.strokeRect(34, 34, 956, 956);
  ctx.globalAlpha = 1;

  // Center Duel Dividing Line
  ctx.strokeStyle = pm.gridColor;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(34, 512);
  ctx.lineTo(990, 512);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 4. Center Universe Emblem Medallion (distinct per universe!)
  ctx.save();
  ctx.beginPath();
  ctx.arc(512, 512, 92, 0, Math.PI * 2);
  ctx.fillStyle = pm.edgeBg;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = pm.goldColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512, 512, 70, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = pm.gridColor;
  ctx.stroke();

  if (pm.style === 'egyptian_sandstone') {
    // Millennium Pyramid + Eye of Horus
    ctx.beginPath();
    ctx.moveTo(512, 566);
    ctx.lineTo(462, 474);
    ctx.lineTo(562, 474);
    ctx.closePath();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(512, 506, 22, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 506, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
  } else if (pm.style === 'kaiba_solidvision') {
    // High-tech KaibaCorp Hexagon + Target Reticle + KC Monogram
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 - Math.PI / 6;
      const px = 512 + Math.cos(a) * 50;
      const py = 512 + Math.sin(a) * 50;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KC', 512, 514);
  } else if (pm.style === 'shadow_occult') {
    // Occult Shadow Pentagram Seal & All-Seeing Purple Core
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
      const px = 512 + Math.cos(a) * 54;
      const py = 512 + Math.sin(a) * 54;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 512, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#f0abfc';
    ctx.fill();
  } else if (pm.style === 'volcanic_obsidian') {
    // Fiery Crimson Dragon Twin-Fang Flame Crest
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(512, 456);
    ctx.lineTo(558, 512);
    ctx.lineTo(512, 568);
    ctx.lineTo(466, 512);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(512, 476);
    ctx.lineTo(536, 512);
    ctx.lineTo(512, 548);
    ctx.lineTo(488, 512);
    ctx.closePath();
    ctx.fill();
  } else if (pm.style === 'cyber_quantum') {
    // Quantum Nested Hexagons & Emerald Core Node
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    for (const r of [52, 32]) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = 512 + Math.cos(a) * r;
        const py = 512 + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.arc(512, 512, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (pm.style === 'nordic_glacier') {
    // 6-Point Frost Snowflake / Nordic Valknut Star
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 3.5;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(512, 512);
      ctx.lineTo(512 + Math.cos(a) * 54, 512 + Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(512, 512, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Official Yu-Gi-Oh! Zone Outlines (crisp readability over every universe theme)
  const drawZoneBox = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    stroke: string,
    label: string
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 16, 0.58)';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2 + 6, cy - h / 2 + 6, w - 12, h - 12);
    ctx.fillStyle = stroke;
    ctx.globalAlpha = 0.65;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
    ctx.restore();
  };

  const colXs = [232, 372, 512, 652, 792];
  for (let i = 0; i < 5; i++) {
    drawZoneBox(colXs[i], 148, 108, 134, pm.oppSpellStroke, 'M / P');
    drawZoneBox(colXs[i], 332, 114, 142, pm.oppMonsterStroke, 'MONSTRE');
    drawZoneBox(colXs[i], 692, 114, 142, pm.playerMonsterStroke, 'MONSTRE');
    drawZoneBox(colXs[i], 876, 108, 134, pm.playerSpellStroke, 'M / P');
  }

  drawZoneBox(102, 692, 92, 128, 'rgba(52, 211, 153, 0.78)', 'TERRAIN');
  drawZoneBox(102, 876, 92, 128, 'rgba(192, 132, 252, 0.78)', 'EXTRA');
  drawZoneBox(922, 692, 92, 128, 'rgba(148, 163, 184, 0.78)', 'CIM.');
  drawZoneBox(922, 876, 92, 128, pm.playerMonsterStroke, 'DECK');

  drawZoneBox(922, 332, 92, 128, 'rgba(52, 211, 153, 0.68)', 'TERRAIN');
  drawZoneBox(922, 148, 92, 128, 'rgba(192, 132, 252, 0.68)', 'EXTRA');
  drawZoneBox(102, 332, 92, 128, 'rgba(148, 163, 184, 0.68)', 'CIM.');
  drawZoneBox(102, 148, 92, 128, pm.oppMonsterStroke, 'DECK');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// BUILD COMPLETE 3D UNIVERSE WORLD (SKY + TERRAIN + 4 CORNER MONUMENTS +
// 360° COMPOSITE ARCHITECTURE + AMBIENT PARTICLE SYSTEM)
// ============================================================================
const CORNER_COORDS: Array<[number, number]> = [
  [-6.85, -5.05],
  [6.85, -5.05],
  [-6.85, 5.05],
  [6.85, 5.05],
];

export function buildCompleteUniverseWorld(
  skin: ArenaSkinId,
  maxAnisotropy: number
): UniverseWorldHandles {
  const cfg = getArenaUniverseConfig(skin);
  const root = new THREE.Group();

  const handles: UniverseWorldHandles = {
    root,
    spinObjects: [],
    bobObjects: [],
    flickerFlames: [],
    pulseMaterials: [],
    auroraMeshes: [],
    searchlights: [],
    ambientParticles: null,
  };

  // -------------------------------------------------------------------------
  // 1. PANORAMIC PROCEDURAL SKY DOME (Completely different per universe!)
  // -------------------------------------------------------------------------
  const skyTex = createUniverseSkyTexture(cfg);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(68, 32, 18),
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      color: 0xffffff,
    })
  );
  skyDome.position.y = 4.0;
  skyDome.rotation.y = Math.PI * 0.5;
  root.add(skyDome);

  // -------------------------------------------------------------------------
  // 2. OUTER WORLD TERRAIN / GROUND (Completely different per universe!)
  // -------------------------------------------------------------------------
  const groundTex = createUniverseOuterTerrainTexture(cfg, maxAnisotropy);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    color: 0xffffff,
    roughness: cfg.terrain.roughness,
    metalness: cfg.terrain.metalness,
  });

  if (cfg.canonicalId === 'kaibacorp_cyan') {
    // Elevated futuristic KaibaCorp Tower rooftop helipad floating above Domino City
    const helipadDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(16.2, 14.8, 0.9, 48),
      groundMat
    );
    helipadDeck.position.y = -0.95;
    root.add(helipadDeck);

    // Towering skyscraper shaft descending below the rooftop
    const towerCore = new THREE.Mesh(
      new THREE.CylinderGeometry(11.8, 12.6, 26, 24),
      new THREE.MeshStandardMaterial({ color: 0x071222, roughness: 0.35, metalness: 0.85 })
    );
    towerCore.position.y = -14.2;
    root.add(towerCore);

    // Illuminated Cyan Helipad Perimeter Ring & Outer Runway Beacons
    const heliRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const heliRing = new THREE.Mesh(new THREE.RingGeometry(13.8, 14.3, 48), heliRingMat);
    heliRing.rotation.x = -Math.PI / 2;
    heliRing.position.y = -0.46;
    root.add(heliRing);
    handles.pulseMaterials.push({ mat: heliRingMat, baseOpacity: 0.65, amp: 0.22, speed: 2.2, phase: 0 });
  } else if (cfg.canonicalId === 'shadow_realm_void') {
    // Deep abyssal void floor far below + glowing occult summoning chasm beneath the floating duel stage
    const voidFloor = new THREE.Mesh(
      new THREE.CircleGeometry(56, 36),
      groundMat
    );
    voidFloor.rotation.x = -Math.PI / 2;
    voidFloor.position.y = -3.4;
    root.add(voidFloor);

    // Floating tapered basalt pedestal directly beneath the duel stage so it feels suspended over the abyss!
    const underside = new THREE.Mesh(
      new THREE.ConeGeometry(8.8, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x1b0830, roughness: 0.74, metalness: 0.25 })
    );
    underside.rotation.x = Math.PI;
    underside.position.y = -2.55;
    root.add(underside);

    const abyssRingMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const abyssRing = new THREE.Mesh(new THREE.RingGeometry(10.2, 13.6, 48), abyssRingMat);
    abyssRing.rotation.x = -Math.PI / 2;
    abyssRing.position.y = -1.6;
    root.add(abyssRing);
    handles.spinObjects.push({ obj: abyssRing, axis: 'z', speed: 0.25 });
    handles.pulseMaterials.push({ mat: abyssRingMat, baseOpacity: 0.52, amp: 0.22, speed: 2.5, phase: 0.4 });
  } else if (cfg.canonicalId === 'battle_city_crimson') {
    // Glowing molten lava caldera sea surrounding the obsidian duel island!
    const lavaSeaMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      color: 0xffffff,
      emissive: 0xdc2626,
      emissiveIntensity: 0.42,
      roughness: 0.55,
      metalness: 0.2,
    });
    const lavaSea = new THREE.Mesh(new THREE.CircleGeometry(58, 40), lavaSeaMat);
    lavaSea.rotation.x = -Math.PI / 2;
    lavaSea.position.y = -1.15;
    root.add(lavaSea);

    // Raised scorched obsidian island beneath the duel stage
    const obsidianIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(11.6, 13.4, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a0b0c, roughness: 0.68, metalness: 0.35 })
    );
    obsidianIsland.position.y = -0.98;
    root.add(obsidianIsland);

    // Incandescent magma moat ring glowing right around the island edge
    const magmaGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const magmaMoat = new THREE.Mesh(new THREE.RingGeometry(12.2, 15.8, 40), magmaGlowMat);
    magmaMoat.rotation.x = -Math.PI / 2;
    magmaMoat.position.y = -1.08;
    root.add(magmaMoat);
    handles.pulseMaterials.push({ mat: magmaGlowMat, baseOpacity: 0.62, amp: 0.24, speed: 3.1, phase: 0 });
  } else if (cfg.canonicalId === 'cyber_dome') {
    // Sleek orbital station floor deck + hollow star-abyss perimeter rings
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(15.5, 13.8, 0.75, 6),
      groundMat
    );
    deck.position.y = -0.88;
    root.add(deck);

    const gridGlowMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.55,
      wireframe: true,
    });
    const lowerGrid = new THREE.Mesh(new THREE.RingGeometry(14.5, 32, 24, 3), gridGlowMat);
    lowerGrid.rotation.x = -Math.PI / 2;
    lowerGrid.position.y = -2.2;
    root.add(lowerGrid);
    handles.spinObjects.push({ obj: lowerGrid, axis: 'z', speed: -0.09 });
  } else if (cfg.canonicalId === 'nordic_frost') {
    // Glossy frozen glacial ice lake stretching to the icy horizon
    const iceLake = new THREE.Mesh(new THREE.CircleGeometry(60, 40), groundMat);
    iceLake.rotation.x = -Math.PI / 2;
    iceLake.position.y = -0.78;
    root.add(iceLake);

    // Carved circular Nordic temple dais under the duel platform
    const frostDais = new THREE.Mesh(
      new THREE.CylinderGeometry(11.4, 12.6, 0.52, 16),
      new THREE.MeshStandardMaterial({ color: 0x2a5475, roughness: 0.28, metalness: 0.4 })
    );
    frostDais.position.y = -0.68;
    root.add(frostDais);
  } else {
    // Pharaoh Sanctuary: Sweeping golden desert valley + ancient Egyptian temple flagstones
    const desertFloor = new THREE.Mesh(new THREE.CircleGeometry(62, 42), groundMat);
    desertFloor.rotation.x = -Math.PI / 2;
    desertFloor.position.y = -0.82;
    root.add(desertFloor);

    // Carved golden sandstone stepped courtyard platform under the duel stage
    const templeCourtyard = new THREE.Mesh(
      new THREE.CylinderGeometry(11.8, 13.2, 0.62, 24),
      new THREE.MeshStandardMaterial({ color: 0x7c5021, roughness: 0.68, metalness: 0.22 })
    );
    templeCourtyard.position.y = -0.72;
    root.add(templeCourtyard);
  }

  // -------------------------------------------------------------------------
  // 3. 4 BESPOKE COMPOSITE CORNER MONUMENTS (3-12 PARTS EACH, PER UNIVERSE!)
  // -------------------------------------------------------------------------
  buildCornerMonuments(cfg, root, handles);

  // -------------------------------------------------------------------------
  // 4. 360° MONUMENTAL BACKGROUND LANDMARKS (COMPOSITE ARCHITECTURE!)
  // -------------------------------------------------------------------------
  buildUniverseLandmarks(cfg, root, handles);

  // -------------------------------------------------------------------------
  // 5. UNIVERSE-SPECIFIC AMBIENT 3D PARTICLE SYSTEM (INSTANCED, ZERO-GC!)
  // -------------------------------------------------------------------------
  buildAmbientParticles(cfg, root, handles);

  return handles;
}

function buildCornerMonuments(
  cfg: ArenaUniverseConfig,
  root: THREE.Group,
  handles: UniverseWorldHandles
): void {
  const style = cfg.monumentStyle;

  if (style === 'egyptian_obelisk') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9c6b32, roughness: 0.72, metalness: 0.14 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x4a3115, roughness: 0.62, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.92,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffa726,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.55, 1.42), darkStoneMat);
      base.position.y = 0.275;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.34, 1.08), stoneMat);
      step.position.y = 0.72;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 3.25, 4), stoneMat);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.y = 2.48;
      const collar1 = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.74), goldMat);
      collar1.position.y = 1.65;
      const collar2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), goldMat);
      collar2.position.y = 3.92;
      const pyramid = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
      pyramid.position.y = 4.68;
      g.add(base, step, shaft, collar1, collar2, pyramid);
      handles.spinObjects.push({ obj: pyramid, axis: 'y', speed: 1.35 });
      handles.bobObjects.push({ obj: pyramid, baseY: 4.68, amp: 0.15, speed: 2.1, phase: idx * 1.4 });

      if (pz < 0) {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.24, 0.58, 8), darkStoneMat);
        bowl.position.set(px > 0 ? -0.98 : 0.98, 0.68, 0.42);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.05, 6), flameMat);
        flame.position.set(px > 0 ? -0.98 : 0.98, 1.38, 0.42);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.16, 15, 10, 1, true), beamMat);
        beam.position.y = 11.8;
        g.add(bowl, flame, beam);
        handles.flickerFlames.push(flame);
      }

      g.position.set(px, -0.45, pz);
      root.add(g);
    });
  } else if (style === 'kaiba_projector') {
    const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.26, metalness: 0.88 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.16, metalness: 0.95 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.4,
      roughness: 0.12,
      metalness: 0.5,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 0.45, 8), titaniumMat);
      pad.position.y = 0.225;
      const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), chromeMat);
      strutL.position.set(-0.34, 1.9, 0);
      strutL.rotation.z = -0.09;
      const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), chromeMat);
      strutR.position.set(0.34, 1.9, 0);
      strutR.rotation.z = 0.09;
      const emitterHead = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.72, 12), titaniumMat);
      emitterHead.position.y = 3.55;
      const emitterLens = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), cyanGlowMat);
      emitterLens.position.y = 3.92;

      // Rotating holographic Solid-Vision radar dish / ring
      const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 28), cyanGlowMat);
      holoRing.position.y = 4.35;
      holoRing.rotation.x = Math.PI * 0.35;
      g.add(pad, strutL, strutR, emitterHead, emitterLens, holoRing);
      handles.spinObjects.push({ obj: holoRing, axis: 'y', speed: idx % 2 === 0 ? 1.8 : -1.8 });

      if (pz < 0) {
        const cannonBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.18, 17, 12, 1, true), beamMat);
        cannonBeam.position.y = 12.2;
        g.add(cannonBeam);
      }

      g.position.set(px, -0.45, pz);
      root.add(g);
    });
  } else if (style === 'shadow_monolith') {
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1e0836, roughness: 0.65, metalness: 0.32 });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.7,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      // Hovering jagged monolith (two inverted cones joined as an occult obelisk shard!)
      const shardGroup = new THREE.Group();
      const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.8, 5), obsidianMat);
      topCone.position.y = 2.6;
      const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.35, 5), obsidianMat);
      botCone.rotation.x = Math.PI;
      botCone.position.y = 0.55;
      const eyeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), runeMat);
      eyeCore.position.y = 1.65;
      shardGroup.add(topCone, botCone, eyeCore);
      g.add(shardGroup);
      handles.bobObjects.push({ obj: shardGroup, baseY: 0.45, amp: 0.24, speed: 1.8, phase: idx * 1.5 });
      handles.spinObjects.push({ obj: shardGroup, axis: 'y', speed: 0.45 * (idx % 2 === 0 ? 1 : -1) });

      // Twin tilted glowing astral binding rings orbiting the monolith
      const bindRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 8, 32), ringMat);
      bindRing1.position.y = 2.3;
      bindRing1.rotation.set(0.65, 0, 0.35);
      const bindRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.035, 8, 32), ringMat);
      bindRing2.position.y = 2.3;
      bindRing2.rotation.set(-0.55, 0.4, -0.45);
      g.add(bindRing1, bindRing2);
      handles.spinObjects.push({ obj: bindRing1, axis: 'y', speed: 1.5 });
      handles.spinObjects.push({ obj: bindRing2, axis: 'z', speed: -1.1 });

      g.position.set(px, -0.35, pz);
      root.add(g);
    });
  } else if (style === 'dragon_magma_fang') {
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x241010, roughness: 0.72, metalness: 0.34 });
    const magmaCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.4,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.25, 0.72, 7), basaltMat);
      base.position.y = 0.36;
      const mainFang = new THREE.Mesh(new THREE.ConeGeometry(0.64, 4.1, 5), basaltMat);
      mainFang.position.set(0, 2.55, 0);
      mainFang.rotation.z = px > 0 ? 0.16 : -0.16;
      const sideFang = new THREE.Mesh(new THREE.ConeGeometry(0.36, 2.3, 5), basaltMat);
      sideFang.position.set(px > 0 ? -0.58 : 0.58, 1.45, 0.3);
      sideFang.rotation.z = px > 0 ? -0.26 : 0.26;
      const magmaCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), magmaCoreMat);
      magmaCrystal.position.y = 1.65;

      // Volcanic fire geyser plume
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.65, 6), flameMat);
      flame.position.set(px > 0 ? -0.58 : 0.58, 2.65, 0.3);
      g.add(base, mainFang, sideFang, magmaCrystal, flame);
      handles.flickerFlames.push(flame);
      handles.spinObjects.push({ obj: magmaCrystal, axis: 'y', speed: 1.6 + idx * 0.2 });

      g.position.set(px, -0.48, pz);
      root.add(g);
    });
  } else if (style === 'cyber_relay_pylon') {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0d2621, roughness: 0.28, metalness: 0.88 });
    const emeraldGlowMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.35,
      roughness: 0.15,
      metalness: 0.6,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      wireframe: true,
      transparent: true,
      opacity: 0.88,
    });
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const hexBase = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.04, 0.5, 6), hullMat);
      hexBase.position.y = 0.25;
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), hullMat);
      rail1.position.set(-0.38, 2.1, -0.2);
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), hullMat);
      rail2.position.set(0.38, 2.1, 0.2);
      const coreNode = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.5, 6), emeraldGlowMat);
      coreNode.position.y = 2.05;

      // Levitating rotating quantum wireframe hypercube!
      const cubeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.86), wireMat);
      cubeOuter.position.y = 4.45;
      const cubeInner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), emeraldGlowMat);
      cubeInner.position.y = 4.45;
      g.add(hexBase, rail1, rail2, coreNode, cubeOuter, cubeInner);
      handles.spinObjects.push({ obj: cubeOuter, axis: 'y', speed: 1.25 });
      handles.spinObjects.push({ obj: cubeOuter, axis: 'x', speed: 0.85 });
      handles.spinObjects.push({ obj: cubeInner, axis: 'y', speed: -1.9 });
      handles.bobObjects.push({ obj: cubeOuter, baseY: 4.45, amp: 0.18, speed: 2.3, phase: idx * 1.1 });
      handles.bobObjects.push({ obj: cubeInner, baseY: 4.45, amp: 0.18, speed: 2.3, phase: idx * 1.1 });

      if (pz < 0) {
        const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 16, 6, 1, true), laserMat);
        laser.position.y = 12.2;
        g.add(laser);
      }

      g.position.set(px, -0.45, pz);
      root.add(g);
    });
  } else if (style === 'nordic_ice_spire') {
    const runicStoneMat = new THREE.MeshStandardMaterial({ color: 0x334e68, roughness: 0.72, metalness: 0.2 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.55,
      transparent: true,
      opacity: 0.88,
    });
    const frostHaloMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    CORNER_COORDS.forEach(([px, pz], idx) => {
      const g = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.18, 0.65, 6), runicStoneMat);
      plinth.position.y = 0.325;
      const spireMain = new THREE.Mesh(new THREE.ConeGeometry(0.55, 4.2, 6), crystalMat);
      spireMain.position.y = 2.65;
      const spireSide1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 6), crystalMat);
      spireSide1.position.set(-0.55, 1.55, 0.25);
      spireSide1.rotation.z = 0.22;
      const spireSide2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.1, 6), crystalMat);
      spireSide2.position.set(0.52, 1.4, -0.22);
      spireSide2.rotation.z = -0.24;

      const runeHalo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.045, 6, 6), frostHaloMat);
      runeHalo.position.y = 4.55;
      runeHalo.rotation.x = Math.PI / 2;
      g.add(plinth, spireMain, spireSide1, spireSide2, runeHalo);
      handles.spinObjects.push({ obj: runeHalo, axis: 'z', speed: 0.9 * (idx % 2 === 0 ? 1 : -1) });
      handles.bobObjects.push({ obj: runeHalo, baseY: 4.55, amp: 0.16, speed: 1.9, phase: idx });

      g.position.set(px, -0.48, pz);
      root.add(g);
    });
  }
}

function buildUniverseLandmarks(
  cfg: ArenaUniverseConfig,
  root: THREE.Group,
  handles: UniverseWorldHandles
): void {
  const id = cfg.canonicalId;

  if (id === 'pharaoh_sanctuary') {
    // 1. Stepped Desert Temple Colonnade Arc (golden sandstone pillars behind arena)
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xb07c3c, roughness: 0.72, metalness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.62,
      roughness: 0.2,
      metalness: 0.9,
    });
    const pillarCount = 12;
    const pShaftGeo = new THREE.CylinderGeometry(0.46, 0.58, 5.6, 10);
    const pCapGeo = new THREE.BoxGeometry(1.5, 0.45, 1.5);
    const pShaftInst = new THREE.InstancedMesh(pShaftGeo, sandstoneMat, pillarCount);
    const pCapInst = new THREE.InstancedMesh(pCapGeo, goldMat, pillarCount);
    for (let i = 0; i < pillarCount; i++) {
      const t = i / (pillarCount - 1);
      const ang = Math.PI * 1.12 + t * Math.PI * 0.76;
      const px = Math.cos(ang) * 16.5;
      const pz = Math.sin(ang) * 16.5 - 1.5;
      _uMat4.makeTranslation(px, 2.0, pz);
      pShaftInst.setMatrixAt(i, _uMat4);
      _uMat4.makeTranslation(px, 5.0, pz);
      pCapInst.setMatrixAt(i, _uMat4);
    }
    pShaftInst.instanceMatrix.needsUpdate = true;
    pCapInst.instanceMatrix.needsUpdate = true;
    root.add(pShaftInst, pCapInst);

    // 2. 3 Monumental Composite Step Pyramids framed right along the desert horizon
    const pyramids: Array<[number, number, number]> = [
      [-14.5, -18.5, 1.05],
      [14.5, -18.5, 1.05],
      [0, -23.5, 1.45],
    ];
    for (const [px, pz, sc] of pyramids) {
      const pg = new THREE.Group();
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4 * sc, 4.9 * sc, 2.0 * sc, 4), sandstoneMat);
      tier1.rotation.y = Math.PI / 4;
      tier1.position.y = 1.0 * sc;
      const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.9 * sc, 3.2 * sc, 2.0 * sc, 4), sandstoneMat);
      tier2.rotation.y = Math.PI / 4;
      tier2.position.y = 3.0 * sc;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9 * sc, 2.3 * sc, 4), goldMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 5.15 * sc;
      pg.add(tier1, tier2, cap);
      pg.position.set(px, -0.82, pz);
      root.add(pg);
    }

    // 3. Giant Levitating Golden Solar Millennium Ring behind the opponent
    const solarGroup = new THREE.Group();
    const outerSun = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 12, 42), goldMat);
    const innerSun = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.12, 10, 36), goldMat);
    const sunCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.88, 0), goldMat);
    solarGroup.add(outerSun, innerSun, sunCore);
    solarGroup.position.set(0, 5.2, -14.8);
    root.add(solarGroup);
    handles.spinObjects.push({ obj: innerSun, axis: 'z', speed: 0.45 });
    handles.spinObjects.push({ obj: sunCore, axis: 'y', speed: 1.1 });
    handles.bobObjects.push({ obj: solarGroup, baseY: 5.2, amp: 0.28, speed: 1.2, phase: 0 });
  } else if (id === 'kaibacorp_cyan') {
    // 1. Full 12-Skyscraper Illuminated Domino City Skyline (composite buildings framed cleanly in horizon)
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x0b1c33, roughness: 0.25, metalness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x164e63,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.9,
    });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    const skyline: Array<[number, number, number, number]> = [
      [-21, -14, 3.6, 15],
      [-15, -19, 4.2, 19],
      [-8.5, -22, 4.4, 21],
      [-2.2, -24, 3.8, 17],
      [2.2, -24, 3.8, 17],
      [8.5, -22, 4.4, 21],
      [15, -19, 4.2, 19],
      [21, -14, 3.6, 15],
      [-22, -2, 3.4, 13],
      [22, -2, 3.4, 13],
    ];

    for (const [sx, sz, w, h] of skyline) {
      const bGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
      body.position.y = h * 0.5 - 10;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, h * 0.16, w * 0.68), glassMat);
      crown.position.y = h - 10 + h * 0.08;
      const neonBand1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.32, w + 0.16), neonMat);
      neonBand1.position.y = h - 11.0;
      const neonBand2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.22, w + 0.14), neonMat);
      neonBand2.position.y = h - 13.6;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 3.2, 6), towerMat);
      spire.position.y = h - 10 + h * 0.16 + 1.6;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), beaconMat);
      tip.position.y = h - 10 + h * 0.16 + 3.25;
      bGroup.add(body, crown, neonBand1, neonBand2, spire, tip);
      bGroup.position.set(sx, 0, sz);
      root.add(bGroup);
    }

    // 2. Twin Sweeping KaibaCorp Stadium Searchlights framing the skyline
    const sweepMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const [lx, rotZ, phase] of [
      [-12.5, -0.32, 0],
      [12.5, 0.32, Math.PI],
    ] as const) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, -0.4, -12.5);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 24, 12, 1, true), sweepMat);
      beam.position.y = 12;
      beam.rotation.x = Math.PI;
      pivot.add(beam);
      pivot.rotation.z = rotZ;
      root.add(pivot);
      handles.searchlights.push({ obj: pivot, baseRotZ: rotZ, phase });
    }
  } else if (id === 'shadow_realm_void') {
    // 1. 7 Floating Composite Basalt Islands with Underside Crystals & Hanging Astral Chains
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x220a3d, roughness: 0.78, metalness: 0.22 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 1.3,
      roughness: 0.18,
      metalness: 0.6,
    });
    const chainMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.4, metalness: 0.85 });

    const islands: Array<[number, number, number, number]> = [
      [-12.5, 1.8, -12.5, 2.4],
      [12.5, 2.1, -12.5, 2.6],
      [-16, 0.8, -2, 2.1],
      [16, 1.1, -2, 2.2],
      [-13.5, 3.6, -19.5, 3.0],
      [13.5, 3.9, -19.5, 3.1],
      [0, 1.8, -21, 3.4],
    ];
    islands.forEach(([ix, iy, iz, rad], idx) => {
      const ig = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.85, 0.85, 7), rockMat);
      const under = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.85, rad * 1.8, 7), rockMat);
      under.rotation.x = Math.PI;
      under.position.y = -rad * 0.9 - 0.35;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(rad * 0.35, 0), crystalMat);
      shard.position.y = 1.15;
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), chainMat);
      chain.position.set(rad * 0.45, -2.8, 0);
      ig.add(cap, under, shard, chain);
      ig.position.set(ix, iy, iz);
      root.add(ig);
      handles.bobObjects.push({ obj: ig, baseY: iy, amp: 0.35, speed: 1.1 + (idx % 3) * 0.25, phase: idx * 1.1 });
      handles.spinObjects.push({ obj: shard, axis: 'y', speed: 1.4 });
    });

    // 2. Colossal Multi-Ring Counter-Rotating Dimensional Shadow Vortex Portal framed dead-center on horizon!
    const vortexGroup = new THREE.Group();
    vortexGroup.position.set(0, 5.2, -16.5);
    const vOuter = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.28, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const vMid = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.18, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const vCoreMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vCore = new THREE.Mesh(new THREE.CircleGeometry(3.1, 32), vCoreMat);
    vortexGroup.add(vOuter, vMid, vCore);
    root.add(vortexGroup);
    handles.spinObjects.push({ obj: vOuter, axis: 'z', speed: 0.55 });
    handles.spinObjects.push({ obj: vMid, axis: 'z', speed: -0.95 });
    handles.pulseMaterials.push({ mat: vCoreMat, baseOpacity: 0.34, amp: 0.18, speed: 2.6, phase: 0 });
  } else if (id === 'battle_city_crimson') {
    // 1. Jagged Volcanic Caldera Mountain Ring + Glowing Magma Fissure Spires
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x220c0c, roughness: 0.65, metalness: 0.38 });
    const magmaMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.2,
    });

    for (let i = 0; i < 12; i++) {
      const ang = Math.PI * 1.06 + (i / 11) * Math.PI * 0.88;
      const dist = 16.5 + (i % 2) * 3.2;
      const h = 6.2 + (i % 3) * 2.6;
      const crag = new THREE.Group();
      const peak = new THREE.Mesh(new THREE.ConeGeometry(2.4, h, 5), obsidianMat);
      peak.position.y = h * 0.5 - 1.2;
      const vein = new THREE.Mesh(new THREE.ConeGeometry(0.75, h * 0.62, 5), magmaMat);
      vein.position.set(0, h * 0.3 - 1.0, 0.85);
      crag.add(peak, vein);
      crag.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist - 1.5);
      crag.rotation.z = Math.cos(ang) * -0.18;
      root.add(crag);
    }

    // 2. Colossal Central Erupting Dragon Volcano framed directly on horizon behind opponent
    const volcano = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 9.2, 8.2, 9), obsidianMat);
    cone.position.y = 3.0;
    const craterGlow = new THREE.Mesh(new THREE.CircleGeometry(2.5, 18), magmaMat);
    craterGlow.rotation.x = -Math.PI / 2;
    craterGlow.position.y = 7.15;
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const plume = new THREE.Mesh(new THREE.ConeGeometry(3.4, 7.5, 10, 1, true), plumeMat);
    plume.rotation.x = Math.PI;
    plume.position.y = 10.6;
    volcano.add(cone, craterGlow, plume);
    volcano.position.set(0, -1.2, -22.5);
    root.add(volcano);
    handles.pulseMaterials.push({ mat: plumeMat, baseOpacity: 0.42, amp: 0.2, speed: 3.4, phase: 0 });
  } else if (id === 'cyber_dome') {
    // 1. Massive Tilted Orbital Space-Station Ring with Emerald Nodes
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x0e2a24, roughness: 0.26, metalness: 0.9 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.6,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      wireframe: true,
      transparent: true,
      opacity: 0.6,
    });

    const orbitalStation = new THREE.Group();
    const mainRing = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.34, 8, 48), metalMat);
    const glowTrack = new THREE.Mesh(new THREE.TorusGeometry(11.15, 0.11, 8, 48), glowMat);
    orbitalStation.add(mainRing, glowTrack);
    orbitalStation.rotation.x = Math.PI * 0.36;
    orbitalStation.rotation.y = 0.16;
    orbitalStation.position.set(0, 5.4, -16.5);
    root.add(orbitalStation);
    handles.spinObjects.push({ obj: orbitalStation, axis: 'z', speed: 0.14 });

    // 2. Giant Hexagonal Quantum Stargate & Ringed Exoplanet framed in upper sky!
    const stargate = new THREE.Group();
    const gateOuter = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.26, 6, 6), glowMat);
    const gateInner = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.14, 6, 6), wireMat);
    stargate.add(gateOuter, gateInner);
    stargate.position.set(0, 5.2, -16.2);
    root.add(stargate);
    handles.spinObjects.push({ obj: gateOuter, axis: 'z', speed: 0.28 });
    handles.spinObjects.push({ obj: gateInner, axis: 'z', speed: -0.52 });

    const planetGroup = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 20, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        emissive: 0x064e3b,
        emissiveIntensity: 0.55,
        roughness: 0.45,
        metalness: 0.25,
      })
    );
    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(4.8, 7.2, 36),
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
      })
    );
    pRing.rotation.x = Math.PI * 0.38;
    pRing.rotation.y = 0.24;
    planetGroup.add(sphere, pRing);
    planetGroup.position.set(12.5, 8.8, -24);
    root.add(planetGroup);
    handles.spinObjects.push({ obj: sphere, axis: 'y', speed: 0.12 });
  } else if (id === 'nordic_frost') {
    // 1. Towering Jagged Glacial Peaks & Translucent Ice Crystal Arches framed on horizon
    const glacierMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.45,
      transparent: true,
      opacity: 0.9,
    });
    const snowRockMat = new THREE.MeshStandardMaterial({
      color: 0x476b87,
      roughness: 0.65,
      metalness: 0.18,
    });

    const peaks: Array<[number, number, number, number]> = [
      [-17, -14, 3.2, 9.2],
      [-11, -18, 3.8, 11.4],
      [-4.8, -21, 3.1, 8.6],
      [4.8, -21, 3.1, 8.6],
      [11, -18, 3.8, 11.4],
      [17, -14, 3.2, 9.2],
      [-18, -2, 2.8, 7.2],
      [18, -2, 2.8, 7.2],
    ];
    for (const [px, pz, rad, h] of peaks) {
      const peakG = new THREE.Group();
      const base = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), snowRockMat);
      base.position.y = h * 0.5 - 1.2;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.58, h * 0.72, 6), glacierMat);
      crystal.position.set(px > 0 ? -rad * 0.32 : rad * 0.32, h * 0.38 - 1.0, 0.8);
      crystal.rotation.z = px > 0 ? 0.18 : -0.18;
      peakG.add(base, crystal);
      peakG.position.set(px, 0, pz);
      root.add(peakG);
    }

    // 2. Radiant Bifrost Crystal Bridge stretching behind the opponent
    const bifrostMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 22), bifrostMat);
    bridge.position.set(0, -0.42, -16.5);
    root.add(bridge);
    handles.pulseMaterials.push({ mat: bifrostMat, baseOpacity: 0.48, amp: 0.2, speed: 2.0, phase: 0 });

    // 3. 3 Layered Animated Aurora Borealis Ribbons visible right across the upper polar sky!
    const auroraColors = [0x34d399, 0x2dd4bf, 0x38bdf8];
    auroraColors.forEach((hex, idx) => {
      const aMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.36 - idx * 0.04,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ribbon = new THREE.Mesh(
        new THREE.CylinderGeometry(16 + idx * 2.8, 16 + idx * 2.8, 4.2, 36, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        aMat
      );
      const baseY = 6.2 + idx * 1.5;
      ribbon.position.set(0, baseY, -4 - idx * 1.5);
      root.add(ribbon);
      handles.auroraMeshes.push({ mesh: ribbon, baseY, phase: idx * 1.6 });
    });
  }
}

function buildAmbientParticles(
  cfg: ArenaUniverseConfig,
  root: THREE.Group,
  handles: UniverseWorldHandles
): void {
  const { style, colorHex, count, size } = cfg.particles;
  const geo =
    style === 'cyan_data' || style === 'matrix_stream'
      ? new THREE.BoxGeometry(size, size * 2.4, size)
      : style === 'arctic_snow'
        ? new THREE.OctahedronGeometry(size, 0)
        : new THREE.TetrahedronGeometry(size * 1.15, 0);

  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const seeds: AmbientParticleSeed[] = [];
  let s = colorHex + count * 97;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    // Keep ambient particles gracefully behind/flanking the duel stage so none giant-clip right in front of the camera lens
    const seedItem: AmbientParticleSeed = {
      angle: Math.PI * 0.92 + rand() * Math.PI * 1.16,
      radius: 8.5 + rand() * 13.5,
      y: 0.4 + rand() * 11.5,
      speed: 0.35 + rand() * 0.9,
      phase: rand() * Math.PI * 2,
      scale: 0.55 + rand() * 0.85,
    };
    seeds.push(seedItem);
    _uPos.set(
      Math.cos(seedItem.angle) * seedItem.radius,
      seedItem.y,
      Math.sin(seedItem.angle) * seedItem.radius
    );
    _uScale.setScalar(seedItem.scale);
    _uQuat.identity();
    _uMat4.compose(_uPos, _uQuat, _uScale);
    mesh.setMatrixAt(i, _uMat4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  root.add(mesh);

  handles.ambientParticles = { style, mesh, seeds };
}

// ============================================================================
// ZERO-GC PER-FRAME ANIMATION FOR THE ACTIVE UNIVERSE WORLD
// ============================================================================
export function animateUniverseWorld(
  handles: UniverseWorldHandles | null,
  elapsed: number,
  dt: number
): void {
  if (!handles) return;

  for (let i = 0; i < handles.spinObjects.length; i++) {
    const s = handles.spinObjects[i];
    if (s.axis === 'x') s.obj.rotation.x += dt * s.speed;
    else if (s.axis === 'y') s.obj.rotation.y += dt * s.speed;
    else s.obj.rotation.z += dt * s.speed;
  }

  for (let i = 0; i < handles.bobObjects.length; i++) {
    const b = handles.bobObjects[i];
    b.obj.position.y = b.baseY + Math.sin(elapsed * b.speed + b.phase) * b.amp;
  }

  for (let i = 0; i < handles.flickerFlames.length; i++) {
    const f = handles.flickerFlames[i];
    const flicker = 0.86 + Math.sin(elapsed * 16 + i * 3.1) * 0.18;
    f.scale.set(0.92 + Math.sin(elapsed * 12 + i) * 0.08, flicker, 0.92);
  }

  for (let i = 0; i < handles.pulseMaterials.length; i++) {
    const p = handles.pulseMaterials[i];
    p.mat.opacity = Math.max(0.08, p.baseOpacity + Math.sin(elapsed * p.speed + p.phase) * p.amp);
  }

  for (let i = 0; i < handles.auroraMeshes.length; i++) {
    const a = handles.auroraMeshes[i];
    a.mesh.position.y = a.baseY + Math.sin(elapsed * 0.9 + a.phase) * 0.65;
    a.mesh.rotation.y = Math.sin(elapsed * 0.35 + a.phase) * 0.14;
  }

  for (let i = 0; i < handles.searchlights.length; i++) {
    const l = handles.searchlights[i];
    l.obj.rotation.z = l.baseRotZ + Math.sin(elapsed * 0.75 + l.phase) * 0.28;
  }

  // Animate universe-specific ambient particles (zero GC!)
  const ap = handles.ambientParticles;
  if (ap) {
    const { style, mesh, seeds } = ap;
    for (let i = 0; i < seeds.length; i++) {
      const p = seeds[i];
      if (style === 'sand_gold') {
        const ang = p.angle + elapsed * 0.14 * p.speed;
        const y = 0.6 + ((p.y + elapsed * 0.35 * p.speed) % 10.5);
        _uPos.set(Math.cos(ang) * p.radius, y, Math.sin(ang) * p.radius);
      } else if (style === 'cyan_data') {
        const y = 0.4 + ((p.y + elapsed * 1.45 * p.speed) % 12.0);
        _uPos.set(Math.cos(p.angle) * p.radius, y, Math.sin(p.angle) * p.radius);
      } else if (style === 'shadow_wisps') {
        const ang = p.angle + elapsed * 0.32 * p.speed;
        const y = p.y + Math.sin(elapsed * 1.8 + p.phase) * 1.2;
        _uPos.set(Math.cos(ang) * p.radius, Math.max(0.5, y), Math.sin(ang) * p.radius);
      } else if (style === 'lava_embers') {
        const ang = p.angle + Math.sin(elapsed + p.phase) * 0.15;
        const y = 0.3 + ((p.y + elapsed * 2.15 * p.speed) % 13.0);
        _uPos.set(Math.cos(ang) * p.radius, y, Math.sin(ang) * p.radius);
      } else if (style === 'matrix_stream') {
        const y = 12.5 - ((p.y + elapsed * 2.4 * p.speed) % 12.2);
        _uPos.set(Math.cos(p.angle) * p.radius, y, Math.sin(p.angle) * p.radius);
      } else {
        // arctic_snow
        const y = 12.5 - ((p.y + elapsed * 0.95 * p.speed) % 12.0);
        const swayX = Math.sin(elapsed * 1.3 + p.phase) * 0.7;
        const swayZ = Math.cos(elapsed * 1.1 + p.phase) * 0.7;
        _uPos.set(Math.cos(p.angle) * p.radius + swayX, y, Math.sin(p.angle) * p.radius + swayZ);
      }
      _uQuat.setFromAxisAngle(_uAxis, elapsed * 1.6 + p.phase);
      _uScale.setScalar(p.scale);
      _uMat4.compose(_uPos, _uQuat, _uScale);
      mesh.setMatrixAt(i, _uMat4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// SAFE GPU MEMORY DISPOSAL WHEN SWAPPING ARENA UNIVERSES LIVE
// ============================================================================
export function disposeUniverseWorld(handles: UniverseWorldHandles | null): void {
  if (!handles) return;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  handles.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}
