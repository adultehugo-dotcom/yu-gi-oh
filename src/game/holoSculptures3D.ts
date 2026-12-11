import * as THREE from 'three';
import { CardDefinition } from './types';
import {
  SolidVisionUniforms,
  SurfaceTextureKind,
  createBeveledPlateGeometry,
  createSculptedFeatherGeometry,
  createSolidVisionPbrMaterial,
  createTaperedTubeGeometry,
  getClockDialTexture,
} from './holoMaterials3D';
export type { SolidVisionUniforms, SurfaceTextureKind } from './holoMaterials3D';

export type HoloMorphologyId =
  | 'serpentine_sky_dragon'
  | 'colossus_tormentor'
  | 'solar_phoenix_god'
  | 'twin_wing_lightning_dragon'
  | 'three_headed_ultimate_dragon'
  | 'crimson_inferno_dragon'
  | 'fluffy_kuriboh'
  | 'clockwork_time_wizard'
  | 'arcane_dark_magician'
  | 'forbidden_exodia_titan'
  | 'cyber_psionic_android'
  | 'dual_blade_paladin'
  | 'fiend_archdemon'
  | 'primal_fang_beast'
  | 'armored_scarab_insect'
  | 'crystalline_dragon_egg'
  | 'luminous_twin_elves'
  | 'spell_swords_of_light'
  | 'spell_dark_hole_vortex'
  | 'spell_monster_reborn_ankh'
  | 'spell_pot_of_greed_chalice'
  | 'trap_mirror_force_dome'
  | 'trap_magic_cylinder_turret'
  | 'trap_chain_shackles';

export type AttackSignatureId =
  | 'burst_stream_lightning'
  | 'dark_magic_spiral'
  | 'god_fist_meteor'
  | 'crimson_fireball'
  | 'solar_phoenix_blaze'
  | 'thunderforce_bolt'
  | 'excalibur_twin_slash'
  | 'cyber_plasma_barrage'
  | 'abyssal_claw_rend';

export type MonsterRoarProfile =
  | 'dragon_roar'
  | 'divine_thunder'
  | 'arcane_chant'
  | 'cyber_discharge'
  | 'blade_clang'
  | 'fiend_growl';

export type SummonEntranceKind =
  | 'sky_descent'
  | 'runic_portal'
  | 'cyber_materialize'
  | 'flame_eruption';

export type HoloAnimState =
  | 'ENTERING'
  | 'IDLE'
  | 'READY_TAUNT'
  | 'HOVER_OR_INSPECT'
  | 'ATTACK_CHOREOGRAPHY'
  | 'GUARD_IMPACT'
  | 'KO_FALL';

export interface HoloAnimContext {
  elapsed: number;
  dt?: number; // Frame delta in seconds for smooth 0.35s organic pose interpolation
  zoneIndex: number;
  state: HoloAnimState;
  stateProgress?: number; // 0..1 for ENTERING, ATTACK_CHOREOGRAPHY, GUARD_IMPACT, KO_FALL
  isAttacking?: boolean;
  isDefense?: boolean;
  isHoveredOrInspected?: boolean;
  isReadyToAttack?: boolean;
  targetYawOffset?: number;
}

export interface ComputedHoloPose {
  entranceY: number;
  entranceSpinY: number;
  entranceScale: number;
  torsoLeanX: number;
  torsoBreathScale: number;
  headYaw: number;
  headPitch: number;
  jawOpen: number;
  wingBaseY: number;
  wingFlapAngle: number;
  wingOuterLagAngle: number;
  armRaiseX: number;
  weaponSwingX: number;
  weaponSwingZ: number;
  tailWaveAmp: number;
  tailWaveFreq: number;
  orbitSpeed: number;
  shieldVisible: boolean;
  shieldScale: number;
  shieldVibrate: number;
  eyeEmissive: number;
  rimIntensity: number;
  chargeGlow: number;
  hoverGridIntensity: number;
  deathCrackIntensity: number;
  koTiltX: number;
  koSinkY: number;
  glitchSpike: number;
}

export interface HoloSculptBlueprint {
  cardId: string;
  morphology: HoloMorphologyId;
  entranceKind?: SummonEntranceKind;
  sculptTitle: string;
  loreHighlight: string;
  attackSignature: AttackSignatureId;
  attackName: string;
  roarProfile: MonsterRoarProfile;
  runicTier: 1 | 2 | 3 | 4;
  wingSpanScale: number;
  breathingRate: number;
  hoverAmplitude: number;
  parallaxDepth: number;
}

export interface ArticulatedHoloParts {
  root: THREE.Group;
  bodyGroup?: THREE.Group;
  bodyBaseRotY?: number;
  headGroup?: THREE.Object3D;
  headBaseY?: number;
  extraHeadGroups?: THREE.Object3D[];
  jawMesh?: THREE.Object3D;
  extraJaws?: THREE.Object3D[];
  torsoMesh?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  leftWingOuter?: THREE.Object3D;
  rightWingOuter?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  weaponGroup?: THREE.Object3D;
  tailOrCape?: THREE.Object3D;
  tailSegments?: THREE.Object3D[];
  capeSegments?: THREE.Object3D[];
  energyCoreMesh?: THREE.Object3D;
  floatingParticles?: Array<{
    mesh: THREE.Object3D;
    baseAngle: number;
    radius: number;
    baseY: number;
    speed: number;
    bobAmp: number;
  }>;
  haloRing?: THREE.Object3D;
  secondaryHaloRing?: THREE.Object3D;
  orbitGroup?: THREE.Group;
  defenseShield?: THREE.Group;
  defenseShieldMat?: THREE.MeshStandardMaterial;
  eyeMaterial?: THREE.MeshStandardMaterial;
  clockHands?: THREE.Object3D[];
  uniforms: SolidVisionUniforms;
  // Persistent smooth-blending state (eliminates instant snaps on hover or stance transitions!)
  smoothedPose?: ComputedHoloPose;
  lastAnimElapsed?: number;
  orbitAngle?: number;
  haloAngle?: number;
  tailPhase?: number;
}

interface MonsterPalette {
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  holoRim: string;
  membrane: string;
  primaryMetal: number;
  primaryRough: number;
  surfaceKind?: SurfaceTextureKind;
}

/**
 * Resolves the signature cinematic 3D summon entrance for any morphology.
 */
export function resolveSummonEntranceKind(morphology: HoloMorphologyId): SummonEntranceKind {
  switch (morphology) {
    case 'serpentine_sky_dragon':
    case 'solar_phoenix_god':
    case 'twin_wing_lightning_dragon':
    case 'three_headed_ultimate_dragon':
      return 'sky_descent';
    case 'arcane_dark_magician':
    case 'forbidden_exodia_titan':
    case 'clockwork_time_wizard':
    case 'fluffy_kuriboh':
      return 'runic_portal';
    case 'cyber_psionic_android':
    case 'dual_blade_paladin':
      return 'cyber_materialize';
    default:
      return 'flame_eruption';
  }
}

/**
 * Pure deterministic 3D Hologram Animation Pose Calculator covering all 7 live states:
 * ENTERING (4 archetype entrances), IDLE, READY_TAUNT, HOVER_OR_INSPECT,
 * ATTACK_CHOREOGRAPHY (4-phase charge -> leap -> discharge -> recoil), GUARD_IMPACT, and KO_FALL.
 */
export function computeHoloAnimPose(
  ctx: HoloAnimContext,
  blueprint: HoloSculptBlueprint
): ComputedHoloPose {
  const { elapsed, zoneIndex, state } = ctx;
  const p = Math.max(0, Math.min(1, ctx.stateProgress ?? 0));
  const phase = elapsed * blueprint.breathingRate + zoneIndex * 1.1;
  const breath = Math.sin(phase);
  const entranceKind = blueprint.entranceKind ?? resolveSummonEntranceKind(blueprint.morphology);

  const pose: ComputedHoloPose = {
    entranceY: 0,
    entranceSpinY: 0,
    entranceScale: 1,
    torsoLeanX: 0,
    torsoBreathScale: 1 + breath * 0.036,
    headYaw: (ctx.targetYawOffset ?? 0) * 0.65 + Math.sin(phase * 0.55) * 0.06,
    headPitch: breath * 0.08,
    jawOpen: Math.max(0, breath) * 0.2,
    wingBaseY: 0.34,
    wingFlapAngle: Math.sin(phase * 1.55) * 0.24,
    wingOuterLagAngle: Math.sin(phase * 1.55 - 0.72) * 0.28,
    armRaiseX: breath * 0.12,
    weaponSwingX: 0.22 + breath * 0.06,
    weaponSwingZ: -0.26 + Math.cos(phase * 0.9) * 0.08,
    tailWaveAmp: 0.14,
    tailWaveFreq: 1.0,
    orbitSpeed: 1.05,
    shieldVisible: Boolean(ctx.isDefense),
    shieldScale: ctx.isDefense ? 1.0 : 0.0,
    shieldVibrate: 0,
    eyeEmissive: 2.4 + Math.sin(phase * 1.4) * 0.35,
    rimIntensity: 1.08,
    chargeGlow: 0,
    hoverGridIntensity: 0,
    deathCrackIntensity: 0,
    koTiltX: 0,
    koSinkY: 0,
    glitchSpike: 0,
  };

  if (state === 'ENTERING') {
    const easeOut = 1 - Math.pow(1 - p, 3);
    if (entranceKind === 'sky_descent') {
      // Swoops down from high altitude with wide braking wing-spread and impact landing crouch
      pose.entranceY = (1 - easeOut) * 4.4;
      pose.entranceScale = 0.55 + 0.45 * easeOut;
      pose.wingBaseY = 0.15 + (1 - easeOut) * 0.35;
      pose.wingFlapAngle = Math.sin(p * Math.PI * 3.5) * (0.55 * (1 - p * 0.5));
      pose.wingOuterLagAngle = Math.sin(p * Math.PI * 3.5 - 0.6) * 0.48;
      pose.torsoLeanX = p > 0.72 ? Math.sin(((p - 0.72) / 0.28) * Math.PI) * 0.26 : -0.18 * (1 - p);
      pose.jawOpen = p > 0.6 ? Math.sin(((p - 0.6) / 0.4) * Math.PI) * 0.52 : 0.18;
      pose.chargeGlow = 1 - p * 0.6;
      pose.rimIntensity = 1.8 - p * 0.6;
    } else if (entranceKind === 'runic_portal') {
      // Emerges vertically out of a glowing runic portal with twisting arcane ascent
      pose.entranceY = -1.65 * (1 - easeOut);
      pose.entranceSpinY = (1 - easeOut) * Math.PI * 1.45;
      pose.entranceScale = 0.35 + 0.65 * easeOut;
      pose.armRaiseX = -0.45 * (1 - p);
      pose.orbitSpeed = 3.2 - p * 1.8;
      pose.chargeGlow = 1 - p * 0.55;
      pose.rimIntensity = 1.95 - p * 0.75;
    } else if (entranceKind === 'cyber_materialize') {
      // Digital wireframe-to-solid scan convergence with glitch lock-in
      pose.entranceY = (1 - easeOut) * 0.85;
      pose.entranceScale = 0.7 + 0.3 * easeOut;
      pose.glitchSpike = Math.max(0, 1 - p * 1.25);
      pose.orbitSpeed = 2.8;
      pose.chargeGlow = (1 - p) * 0.9;
      pose.rimIntensity = 2.1 - p * 0.9;
    } else {
      // Flame eruption: volcanic surge up from the arena floor with roaring stance
      pose.entranceY = -1.1 * (1 - easeOut) + Math.sin(p * Math.PI) * 0.65;
      pose.entranceScale = 0.45 + 0.55 * easeOut;
      pose.jawOpen = Math.sin(p * Math.PI) * 0.58;
      pose.wingFlapAngle = Math.sin(p * Math.PI * 2.5) * 0.44;
      pose.chargeGlow = Math.sin(p * Math.PI) * 0.95;
      pose.rimIntensity = 1.85 - p * 0.65;
    }
    return pose;
  }

  if (state === 'KO_FALL') {
    // Dramatic stagger backward -> buckle -> eyes flicker out -> glitch overload right before shatter!
    const collapse = Math.pow(p, 1.35);
    pose.koTiltX = -collapse * 0.82;
    pose.koSinkY = -collapse * 0.55;
    pose.torsoLeanX = -collapse * 0.48;
    pose.headPitch = -0.35 * collapse;
    pose.jawOpen = 0.46 * (1 - p * 0.4);
    pose.wingBaseY = 0.34 + collapse * 0.42;
    pose.wingFlapAngle = -collapse * 0.45 + Math.sin(p * 34) * 0.08;
    pose.wingOuterLagAngle = -collapse * 0.55;
    pose.armRaiseX = 0.55 * collapse;
    pose.eyeEmissive = Math.max(0.05, 2.4 * (1 - p) * (Math.sin(p * 42) > -0.2 ? 1 : 0.15));
    pose.rimIntensity = 1.35 + collapse * 1.85;
    pose.chargeGlow = 0.25 + collapse * 0.9;
    pose.deathCrackIntensity = Math.min(1, Math.pow(p, 0.75) * 1.15);
    pose.glitchSpike = Math.min(1, 0.28 + collapse * 0.95);
    pose.orbitSpeed = 3.8 + collapse * 2.2;
    return pose;
  }

  if (state === 'ATTACK_CHOREOGRAPHY') {
    // Full 4-phase 3D combat choreography:
    // 0.00..0.28 Charge/Anticipation | 0.28..0.56 Leap/Lunge | 0.56..0.78 Impact/Discharge | 0.78..1.00 Recoil/Return
    pose.orbitSpeed = 3.4;
    if (p < 0.28) {
      const k = p / 0.28;
      pose.torsoLeanX = -0.28 * k;
      pose.headPitch = -0.18 * k;
      pose.jawOpen = 0.56 * k;
      pose.wingBaseY = 0.34 + 0.24 * k; // pull wings tightly back
      pose.wingFlapAngle = -0.32 * k;
      pose.wingOuterLagAngle = -0.38 * k;
      pose.armRaiseX = -0.68 * k;
      pose.weaponSwingX = -0.58 * k;
      pose.weaponSwingZ = -0.52 * k;
      pose.chargeGlow = k;
      pose.eyeEmissive = 2.6 + k * 2.2;
      pose.rimIntensity = 1.2 + k * 1.1;
    } else if (p < 0.56) {
      const k = (p - 0.28) / 0.28;
      pose.torsoLeanX = -0.28 + 0.74 * k;
      pose.headPitch = -0.18 + 0.48 * k;
      pose.jawOpen = 0.56 + 0.14 * k;
      pose.wingBaseY = 0.58 - 0.44 * k; // explosive forward wing thrust
      pose.wingFlapAngle = 0.52 * k;
      pose.wingOuterLagAngle = 0.44 * k;
      pose.armRaiseX = -0.68 + 1.15 * k;
      pose.weaponSwingX = -0.58 + 1.48 * k;
      pose.weaponSwingZ = -0.52 + 0.84 * k;
      pose.chargeGlow = 1.0;
      pose.eyeEmissive = 4.8;
      pose.rimIntensity = 2.35;
      pose.tailWaveAmp = 0.32;
      pose.tailWaveFreq = 2.4;
    } else if (p < 0.78) {
      const k = (p - 0.56) / 0.22;
      pose.torsoLeanX = 0.46 - 0.14 * k;
      pose.headPitch = 0.3 - 0.08 * k;
      pose.jawOpen = 0.68 * (1 - k * 0.25);
      pose.wingBaseY = 0.14 + 0.1 * k;
      pose.wingFlapAngle = 0.52 - 0.22 * k;
      pose.wingOuterLagAngle = 0.48 - 0.18 * k;
      pose.armRaiseX = 0.47 - 0.18 * k;
      pose.weaponSwingX = 0.9 - 0.22 * k;
      pose.weaponSwingZ = 0.32 - 0.18 * k;
      pose.chargeGlow = 1.0 - k * 0.45;
      pose.eyeEmissive = 4.2 - k * 1.0;
      pose.rimIntensity = 2.1 - k * 0.5;
    } else {
      const k = (p - 0.78) / 0.22;
      const ease = 1 - k;
      pose.torsoLeanX = 0.32 * ease;
      pose.headPitch = 0.22 * ease;
      pose.jawOpen = 0.48 * ease;
      pose.wingBaseY = 0.24 + 0.1 * k;
      pose.wingFlapAngle = 0.3 * ease + Math.sin(phase * 1.55) * 0.24 * k;
      pose.wingOuterLagAngle = 0.3 * ease;
      pose.armRaiseX = 0.29 * ease;
      pose.weaponSwingX = 0.22 + 0.46 * ease;
      pose.weaponSwingZ = -0.26 + 0.4 * ease;
      pose.chargeGlow = 0.55 * ease;
      pose.eyeEmissive = 2.4 + 0.8 * ease;
      pose.rimIntensity = 1.08 + 0.52 * ease;
    }
    return pose;
  }

  if (state === 'GUARD_IMPACT') {
    const shock = Math.sin(p * Math.PI);
    pose.shieldVisible = true;
    pose.shieldVibrate = (1 - p) * Math.sin(p * Math.PI * 14);
    pose.torsoLeanX = -0.26 * shock;
    pose.wingBaseY = 0.56; // wings tucked tightly in defensive guard
    pose.wingFlapAngle = -0.14 * shock;
    pose.armRaiseX = -0.45; // arms braced forward against shield
    pose.eyeEmissive = 3.2 + shock * 1.4;
    pose.rimIntensity = 1.5 + shock * 1.1;
    pose.chargeGlow = 0.65 * shock;
    pose.glitchSpike = 0.42 * (1 - p);
    return pose;
  }

  if (ctx.isDefense) {
    // Active defense guard stance: braced crouch, wings guarding flanks, hexagonal 3D shield active
    pose.shieldVisible = true;
    pose.torsoLeanX = -0.12;
    pose.wingBaseY = 0.54;
    pose.wingFlapAngle = Math.sin(phase * 1.2) * 0.1;
    pose.armRaiseX = -0.34;
    pose.weaponSwingZ = 0.14;
    pose.orbitSpeed = 0.85;
  }

  if (state === 'HOVER_OR_INSPECT' || ctx.isHoveredOrInspected) {
    // Organic heroic flare when hovering or inspecting in 3D Close-Up (smoothly blended over 0.35s!)
    pose.torsoBreathScale = 1.045 + breath * 0.03;
    pose.wingBaseY = 0.16; // spreads wings wide smoothly
    pose.wingFlapAngle = Math.sin(phase * 2.1) * 0.34;
    pose.wingOuterLagAngle = Math.sin(phase * 2.1 - 0.65) * 0.38;
    pose.headYaw = Math.sin(elapsed * 1.35) * 0.14;
    pose.headPitch = 0.08 + breath * 0.06;
    pose.jawOpen = 0.24 + Math.max(0, breath) * 0.24;
    pose.weaponSwingX = 0.06 + breath * 0.09;
    pose.eyeEmissive = 3.85 + Math.sin(phase * 2.2) * 0.45;
    pose.rimIntensity = 1.72;
    pose.chargeGlow = 0.45;
    pose.hoverGridIntensity = 1.0;
    pose.orbitSpeed = 2.15;
    pose.tailWaveAmp = 0.22;
    return pose;
  }

  if (state === 'READY_TAUNT' || ctx.isReadyToAttack) {
    // Battle Phase combat readiness micro-taunt: aggressive lean, rhythmic energy flex!
    const tauntPulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4 + zoneIndex);
    pose.torsoLeanX = 0.14 + tauntPulse * 0.06;
    pose.wingBaseY = 0.22;
    pose.wingFlapAngle = Math.sin(phase * 2.35) * 0.34;
    pose.wingOuterLagAngle = Math.sin(phase * 2.35 - 0.7) * 0.36;
    pose.jawOpen = 0.16 + tauntPulse * 0.26;
    pose.weaponSwingX = 0.34 + tauntPulse * 0.18;
    pose.armRaiseX = -0.22 - tauntPulse * 0.14;
    pose.eyeEmissive = 3.2 + tauntPulse * 1.1;
    pose.rimIntensity = 1.48 + tauntPulse * 0.35;
    pose.chargeGlow = 0.35 + tauntPulse * 0.3;
    pose.orbitSpeed = 2.0;
    pose.tailWaveAmp = 0.22;
    pose.tailWaveFreq = 1.45;
  }

  return pose;
}

/**
 * Pure frame-rate-independent exponential damping pose blender.
 * Calibrated so `transitionSeconds = 0.35` produces a silky, organic 0.35s transition
 * with soft inertia between any two 3D poses (hover, inspect, idle, defense, ready taunt, attack).
 */
export function blendHoloPose(
  current: ComputedHoloPose,
  target: ComputedHoloPose,
  dt: number,
  transitionSeconds = 0.35
): ComputedHoloPose {
  const safeDt = Math.max(0.001, Math.min(0.12, dt));
  const lambda = 3.6 / Math.max(0.05, transitionSeconds);
  const alpha = 1 - Math.exp(-lambda * safeDt);
  const lerp = (a: number, b: number) => a + (b - a) * alpha;

  const shieldScale = lerp(current.shieldScale, target.shieldScale);
  return {
    entranceY: lerp(current.entranceY, target.entranceY),
    entranceSpinY: lerp(current.entranceSpinY, target.entranceSpinY),
    entranceScale: lerp(current.entranceScale, target.entranceScale),
    torsoLeanX: lerp(current.torsoLeanX, target.torsoLeanX),
    torsoBreathScale: lerp(current.torsoBreathScale, target.torsoBreathScale),
    headYaw: lerp(current.headYaw, target.headYaw),
    headPitch: lerp(current.headPitch, target.headPitch),
    jawOpen: lerp(current.jawOpen, target.jawOpen),
    wingBaseY: lerp(current.wingBaseY, target.wingBaseY),
    wingFlapAngle: lerp(current.wingFlapAngle, target.wingFlapAngle),
    wingOuterLagAngle: lerp(current.wingOuterLagAngle, target.wingOuterLagAngle),
    armRaiseX: lerp(current.armRaiseX, target.armRaiseX),
    weaponSwingX: lerp(current.weaponSwingX, target.weaponSwingX),
    weaponSwingZ: lerp(current.weaponSwingZ, target.weaponSwingZ),
    tailWaveAmp: lerp(current.tailWaveAmp, target.tailWaveAmp),
    tailWaveFreq: lerp(current.tailWaveFreq, target.tailWaveFreq),
    orbitSpeed: lerp(current.orbitSpeed, target.orbitSpeed),
    shieldVisible: target.shieldVisible || shieldScale > 0.04,
    shieldScale,
    shieldVibrate: lerp(current.shieldVibrate, target.shieldVibrate),
    eyeEmissive: lerp(current.eyeEmissive, target.eyeEmissive),
    rimIntensity: lerp(current.rimIntensity, target.rimIntensity),
    chargeGlow: lerp(current.chargeGlow, target.chargeGlow),
    hoverGridIntensity: lerp(current.hoverGridIntensity, target.hoverGridIntensity),
    deathCrackIntensity: lerp(current.deathCrackIntensity, target.deathCrackIntensity),
    koTiltX: lerp(current.koTiltX, target.koTiltX),
    koSinkY: lerp(current.koSinkY, target.koSinkY),
    glitchSpike: lerp(current.glitchSpike, target.glitchSpike),
  };
}

/**
 * Analyzes a card's visual identity, archetype, attribute, level, and lore/effect text
 * to produce a deterministic 3D Solid-Vision hologram blueprint.
 */
export function getHoloSculptBlueprint(card: CardDefinition): HoloSculptBlueprint {
  const id = card.id.toLowerCase();
  const name = card.name.toLowerCase();
  const lore = `${card.loreText ?? card.lore ?? ''} ${card.effectText}`.toLowerCase();
  const level = card.level ?? card.rank ?? (card.linkRating ? card.linkRating * 2 : 4);

  const runicTier: 1 | 2 | 3 | 4 =
    card.isEgyptianGod || level >= 10 ? 4 : level >= 7 ? 3 : level >= 5 ? 2 : 1;

  // 1. Egyptian Gods
  if (card.isEgyptianGod === 'SLIFER' || id.includes('slifer')) {
    return {
      cardId: card.id,
      morphology: 'serpentine_sky_dragon',
      sculptTitle: 'Serpent Céleste à Double Mâchoire & Anneaux de Tonnerre',
      loreHighlight: card.loreText || 'Les cieux se déchirent sous le rugissement de sa double gueule.',
      attackSignature: 'thunderforce_bolt',
      attackName: 'Foudre Céleste Destructrice !',
      roarProfile: 'divine_thunder',
      runicTier: 4,
      wingSpanScale: 1.48,
      breathingRate: 2.2,
      hoverAmplitude: 0.14,
      parallaxDepth: 0.18,
    };
  }

  if (card.isEgyptianGod === 'OBELISK' || id.includes('obelisk')) {
    return {
      cardId: card.id,
      morphology: 'colossus_tormentor',
      sculptTitle: 'Titan Colossal Cuirassé & Poings Sismiques',
      loreHighlight: card.loreText || 'Sa descente écrase la terre sous une onde de choc divine.',
      attackSignature: 'god_fist_meteor',
      attackName: 'Poing du Destin Divin (God Hand Crusher) !',
      roarProfile: 'divine_thunder',
      runicTier: 4,
      wingSpanScale: 1.4,
      breathingRate: 1.7,
      hoverAmplitude: 0.08,
      parallaxDepth: 0.18,
    };
  }

  if (card.isEgyptianGod === 'RA' || id.includes('dragon_aile_ra')) {
    return {
      cardId: card.id,
      morphology: 'solar_phoenix_god',
      sculptTitle: 'Phénix Solaire Doré & Couronne Héliopolitaine',
      loreHighlight: card.loreText || 'Règne sur les cieux dans un brasier solaire immortel.',
      attackSignature: 'solar_phoenix_blaze',
      attackName: 'Embrasement du Phénix Solaire !',
      roarProfile: 'divine_thunder',
      runicTier: 4,
      wingSpanScale: 1.5,
      breathingRate: 2.4,
      hoverAmplitude: 0.15,
      parallaxDepth: 0.19,
    };
  }

  // 2. Exodia
  if (id.includes('exodia')) {
    return {
      cardId: card.id,
      morphology: 'forbidden_exodia_titan',
      sculptTitle: 'Gardien Millénaire Enchaîné & Sceau de l’Interdit',
      loreHighlight: card.loreText || 'Puissance infinie scellée derrière l’Ankh doré.',
      attackSignature: 'god_fist_meteor',
      attackName: 'Flamme d’Oblitération d’Exodia !',
      roarProfile: 'divine_thunder',
      runicTier: 4,
      wingSpanScale: 1.35,
      breathingRate: 1.8,
      hoverAmplitude: 0.1,
      parallaxDepth: 0.16,
    };
  }

  // 3. Spells & Traps 3D Hologram Props
  if (card.category === 'SPELL') {
    if (card.effectType === 'SWORDS_REVEALING' || name.includes('épées') || lore.includes('lumière')) {
      return {
        cardId: card.id,
        morphology: 'spell_swords_of_light',
        sculptTitle: 'Trinité d’Épées Célestes Scellant le Terrain',
        loreHighlight: card.effectText,
        attackSignature: 'excalibur_twin_slash',
        attackName: 'Cage d’Épées de Lumière !',
        roarProfile: 'blade_clang',
        runicTier: 3,
        wingSpanScale: 1.15,
        breathingRate: 2.0,
        hoverAmplitude: 0.1,
        parallaxDepth: 0.12,
      };
    }
    if (
      card.effectType === 'DESTROY_ALL_MONSTERS' ||
      card.effectType === 'DESTROY_OPP_MONSTERS' ||
      name.includes('trou noir') ||
      name.includes('raigeki')
    ) {
      return {
        cardId: card.id,
        morphology: 'spell_dark_hole_vortex',
        sculptTitle: 'Singularité Gravitationnelle & Vortex d’Annihilation',
        loreHighlight: card.effectText,
        attackSignature: 'thunderforce_bolt',
        attackName: 'Effondrement Cosmique !',
        roarProfile: 'divine_thunder',
        runicTier: 3,
        wingSpanScale: 1.2,
        breathingRate: 3.0,
        hoverAmplitude: 0.12,
        parallaxDepth: 0.14,
      };
    }
    if (card.effectType === 'REVIVE_MONSTER' || name.includes('reborn')) {
      return {
        cardId: card.id,
        morphology: 'spell_monster_reborn_ankh',
        sculptTitle: 'Ankh Égyptien de Résurrection Solaire',
        loreHighlight: card.effectText,
        attackSignature: 'solar_phoenix_blaze',
        attackName: 'Renaissance Millénaire !',
        roarProfile: 'arcane_chant',
        runicTier: 3,
        wingSpanScale: 1.15,
        breathingRate: 2.2,
        hoverAmplitude: 0.12,
        parallaxDepth: 0.13,
      };
    }
    return {
      cardId: card.id,
      morphology: 'spell_pot_of_greed_chalice',
      sculptTitle: 'Relique Arcanique & Glyphes d’Invocation',
      loreHighlight: card.effectText,
      attackSignature: 'dark_magic_spiral',
      attackName: 'Activation Magique !',
      roarProfile: 'arcane_chant',
      runicTier: 2,
      wingSpanScale: 1.05,
      breathingRate: 2.1,
      hoverAmplitude: 0.1,
      parallaxDepth: 0.12,
    };
  }

  if (card.category === 'TRAP') {
    if (card.effectType === 'TRAP_MIRROR_FORCE' || name.includes('miroir')) {
      return {
        cardId: card.id,
        morphology: 'trap_mirror_force_dome',
        sculptTitle: 'Dôme Hexagonal de Boucliers Prismatiques Réfléchissants',
        loreHighlight: card.effectText,
        attackSignature: 'burst_stream_lightning',
        attackName: 'Réflexion Totale Force de Miroir !',
        roarProfile: 'cyber_discharge',
        runicTier: 3,
        wingSpanScale: 1.25,
        breathingRate: 2.4,
        hoverAmplitude: 0.08,
        parallaxDepth: 0.14,
      };
    }
    if (card.effectType === 'TRAP_MAGIC_CYLINDER' || name.includes('cylindre')) {
      return {
        cardId: card.id,
        morphology: 'trap_magic_cylinder_turret',
        sculptTitle: 'Double Canon Cylindrique de Renvoi Dimensionnel',
        loreHighlight: card.effectText,
        attackSignature: 'cyber_plasma_barrage',
        attackName: 'Renvoi du Cylindre Magique !',
        roarProfile: 'cyber_discharge',
        runicTier: 3,
        wingSpanScale: 1.15,
        breathingRate: 2.4,
        hoverAmplitude: 0.09,
        parallaxDepth: 0.12,
      };
    }
    return {
      cardId: card.id,
      morphology: 'trap_chain_shackles',
      sculptTitle: 'Chaînes d’Entrave Runiques & Sceau de Piège',
      loreHighlight: card.effectText,
      attackSignature: 'abyssal_claw_rend',
      attackName: 'Déclenchement de Piège !',
      roarProfile: 'blade_clang',
      runicTier: 2,
      wingSpanScale: 1.05,
      breathingRate: 2.2,
      hoverAmplitude: 0.09,
      parallaxDepth: 0.12,
    };
  }

  // 4. Specific Iconic Mascots & Boss Monsters
  if (id.includes('kuriboh') || name.includes('kuriboh')) {
    return {
      cardId: card.id,
      morphology: 'fluffy_kuriboh',
      sculptTitle: 'Kuriboh Hérissé 3D · Fourrure Étoilée & Griffes Émeraude',
      loreHighlight: card.loreText || 'Petite créature touffue qui se multiplie pour protéger son duelliste.',
      attackSignature: 'dark_magic_spiral',
      attackName: 'Multiplication Détonante !',
      roarProfile: 'arcane_chant',
      runicTier: 1,
      wingSpanScale: 0.95,
      breathingRate: 3.1,
      hoverAmplitude: 0.14,
      parallaxDepth: 0.12,
    };
  }

  if (id.includes('magicien_du_temps') || name.includes('magicien du temps')) {
    return {
      cardId: card.id,
      morphology: 'clockwork_time_wizard',
      sculptTitle: 'Magicien du Temps · Cadran Solaire 3D & Aiguilles Temporelles',
      loreHighlight: card.loreText || 'Maître des rouages du temps capable de vieillir ses adversaires.',
      attackSignature: 'dark_magic_spiral',
      attackName: 'Roulette Temporelle !',
      roarProfile: 'arcane_chant',
      runicTier: 2,
      wingSpanScale: 1.0,
      breathingRate: 2.4,
      hoverAmplitude: 0.12,
      parallaxDepth: 0.14,
    };
  }

  // Bespoke 3D Sculptures for Man-Eater Bug, White Stone of Legend & Gemini Elf (fixes mismatched generic models!)
  if (
    id === 'insecte_mangeur_hommes' ||
    card.monsterType === 'Insecte' ||
    name.includes('insecte')
  ) {
    return {
      cardId: card.id,
      morphology: 'armored_scarab_insect',
      sculptTitle: 'Scarabée Prédateur Blindé · Mandibules de Chitine & Carapace',
      loreHighlight:
        card.loreText || 'Insecte géant embusqué dont les mandibules broient même les titans.',
      attackSignature: 'abyssal_claw_rend',
      attackName: 'Embuscade Mandibulaire Mortelle !',
      roarProfile: 'fiend_growl',
      runicTier: 2,
      wingSpanScale: 1.08,
      breathingRate: 2.9,
      hoverAmplitude: 0.08,
      parallaxDepth: 0.13,
    };
  }

  if (id === 'pierre_blanche_legende' || name.includes('pierre blanche')) {
    return {
      cardId: card.id,
      morphology: 'crystalline_dragon_egg',
      sculptTitle: 'Relique Ovoïde Cristalline · Noyau Draconique aux Yeux Bleus',
      loreHighlight:
        card.loreText || 'Œuf draconique sacré renfermant l’essence lumineuse du Dragon Blanc.',
      attackSignature: 'burst_stream_lightning',
      attackName: 'Résonance de la Pierre Blanche !',
      roarProfile: 'arcane_chant',
      runicTier: 2,
      wingSpanScale: 1.0,
      breathingRate: 2.2,
      hoverAmplitude: 0.16,
      parallaxDepth: 0.14,
    };
  }

  if (id === 'soldat_gemini' || id === 'elfes_gemeaux' || name.includes('gémeau')) {
    return {
      cardId: card.id,
      morphology: 'luminous_twin_elves',
      sculptTitle: 'Duo d’Elfes Gémeaux Synchronisés · Lames jumelles & Diadèmes',
      loreHighlight:
        card.loreText || 'Deux guerrières elfes qui attaquent en parfaite harmonie céleste.',
      attackSignature: 'excalibur_twin_slash',
      attackName: 'Frappe Synchronisée des Gémeaux !',
      roarProfile: 'arcane_chant',
      runicTier: 2,
      wingSpanScale: 1.12,
      breathingRate: 2.3,
      hoverAmplitude: 0.11,
      parallaxDepth: 0.14,
    };
  }

  if (id.includes('ultime') || name.includes('ultime')) {
    return {
      cardId: card.id,
      morphology: 'three_headed_ultimate_dragon',
      sculptTitle: 'Hydre Draconique à Trois Têtes & Ailes de Platine',
      loreHighlight: card.loreText || 'Trois dragons légendaires fusionnés en une tempête de lumière.',
      attackSignature: 'burst_stream_lightning',
      attackName: 'Triple Rafale d’Éclairs Ultimes (Ultimate Burst) !',
      roarProfile: 'dragon_roar',
      runicTier: 4,
      wingSpanScale: 1.5,
      breathingRate: 2.1,
      hoverAmplitude: 0.12,
      parallaxDepth: 0.18,
    };
  }

  if (
    id.includes('dragon_blanc') ||
    (card.archetype === 'Dragon' && (card.attribute === 'LUMIÈRE' || card.attribute === 'VENT'))
  ) {
    return {
      cardId: card.id,
      morphology: 'twin_wing_lightning_dragon',
      sculptTitle: 'Dragon Légendaire Articulé · Gueule Foudroyante & Ailes Cristallines',
      loreHighlight:
        card.loreText || 'Moteur de destruction légendaire crachant un souffle de lumière pure.',
      attackSignature: 'burst_stream_lightning',
      attackName: 'Souffle Destructeur de Lumière Blanche (Burst Stream) !',
      roarProfile: 'dragon_roar',
      runicTier,
      wingSpanScale: level >= 7 ? 1.38 : 1.12,
      breathingRate: 2.3,
      hoverAmplitude: 0.11,
      parallaxDepth: 0.16,
    };
  }

  if (card.archetype === 'Dragon' || card.holoForm === 'dragon') {
    return {
      cardId: card.id,
      morphology: 'crimson_inferno_dragon',
      sculptTitle: 'Vouivre Volcanique à Cornes d’Obsidienne & Ailes de Braise',
      loreHighlight: card.loreText || 'Un dragon féroce dont le souffle carbonise toute l’arène.',
      attackSignature: 'crimson_fireball',
      attackName: 'Météore de Flammes Noires !',
      roarProfile: 'dragon_roar',
      runicTier,
      wingSpanScale: level >= 7 ? 1.32 : 1.08,
      breathingRate: 2.4,
      hoverAmplitude: 0.11,
      parallaxDepth: 0.15,
    };
  }

  if (card.archetype === 'Magicien' || card.holoForm === 'mage') {
    return {
      cardId: card.id,
      morphology: 'arcane_dark_magician',
      sculptTitle: 'Archimage Lévitant · Sceptre Astral & Anneaux Runiques',
      loreHighlight:
        card.loreText || 'Le sorcier suprême maîtrisant les arcanes de l’attaque et de la défense.',
      attackSignature: 'dark_magic_spiral',
      attackName: 'Attaque de Magie Noire (Dark Magic Attack) !',
      roarProfile: 'arcane_chant',
      runicTier,
      wingSpanScale: level >= 7 ? 1.24 : 1.05,
      breathingRate: 2.0,
      hoverAmplitude: 0.13,
      parallaxDepth: 0.15,
    };
  }

  if (card.archetype === 'Machine' || card.holoForm === 'mecha' || id.includes('jinzo')) {
    return {
      cardId: card.id,
      morphology: 'cyber_psionic_android',
      sculptTitle: 'Châssis Cybernétique KaibaCorp · Visière Psionique & Réacteurs',
      loreHighlight:
        card.loreText || 'Unité blindée émettant des impulsions électromagnétiques.',
      attackSignature: 'cyber_plasma_barrage',
      attackName: 'Onde de Choc Cyber-Psionique !',
      roarProfile: 'cyber_discharge',
      runicTier,
      wingSpanScale: level >= 6 ? 1.22 : 1.04,
      breathingRate: 2.6,
      hoverAmplitude: 0.08,
      parallaxDepth: 0.14,
    };
  }

  if (card.archetype === 'Guerrier' || card.holoForm === 'knight') {
    return {
      cardId: card.id,
      morphology: 'dual_blade_paladin',
      sculptTitle: 'Paladin en Armure Lourde · Lames Énergétiques Croisées',
      loreHighlight:
        card.loreText || 'Combattant d’élite dont la lame fend les ténèbres en un éclair.',
      attackSignature: 'excalibur_twin_slash',
      attackName: 'Entaille Spirale Supersonique !',
      roarProfile: 'blade_clang',
      runicTier,
      wingSpanScale: level >= 7 ? 1.22 : 1.04,
      breathingRate: 2.1,
      hoverAmplitude: 0.07,
      parallaxDepth: 0.14,
    };
  }

  if (card.archetype === 'Démon' || card.holoForm === 'fiend') {
    return {
      cardId: card.id,
      morphology: 'fiend_archdemon',
      sculptTitle: 'Seigneur Démon Cornu · Griffes d’Ombre & Éclairs Maudits',
      loreHighlight:
        card.loreText || 'Invoque la foudre des abysses pour foudroyer ses proies.',
      attackSignature: 'thunderforce_bolt',
      attackName: 'Éclair Démoniaque des Abysses !',
      roarProfile: 'fiend_growl',
      runicTier,
      wingSpanScale: level >= 6 ? 1.26 : 1.06,
      breathingRate: 2.2,
      hoverAmplitude: 0.1,
      parallaxDepth: 0.15,
    };
  }

  return {
    cardId: card.id,
    morphology: 'primal_fang_beast',
    sculptTitle: 'Prédateur Fauve Chimérique · Crocs & Crinière Énergétique',
    loreHighlight: card.loreText || 'Créature sauvage bondissant à une vitesse fulgurante.',
    attackSignature: 'abyssal_claw_rend',
    attackName: 'Assaut Sauvage Déchirant !',
    roarProfile: 'fiend_growl',
    runicTier,
    wingSpanScale: 1.08,
    breathingRate: 2.7,
    hoverAmplitude: 0.09,
    parallaxDepth: 0.13,
  };
}

function getMonsterPalette(card: CardDefinition, blueprint: HoloSculptBlueprint): MonsterPalette {
  const id = card.id.toLowerCase();

  // Bespoke High-Definition Palettes for Community FanCards ('FAN')
  if (id === 'fan_chronos_dragon') {
    return {
      primary: '#059669',
      secondary: '#064e3b',
      accent: '#facc15',
      glow: '#fde047',
      holoRim: '#34d399',
      membrane: '#10b981',
      primaryMetal: 0.78,
      primaryRough: 0.2,
      surfaceKind: 'scales',
    };
  }
  if (id === 'fan_cyber_valkyrie') {
    return {
      primary: '#e2e8f0',
      secondary: '#0f172a',
      accent: '#22d3ee',
      glow: '#38bdf8',
      holoRim: '#06b6d4',
      membrane: '#38bdf8',
      primaryMetal: 0.88,
      primaryRough: 0.16,
      surfaceKind: 'armor',
    };
  }
  if (id === 'fan_pharaoh_shadow') {
    return {
      primary: '#312e81',
      secondary: '#09090b',
      accent: '#facc15',
      glow: '#c084fc',
      holoRim: '#a855f7',
      membrane: '#7c3aed',
      primaryMetal: 0.45,
      primaryRough: 0.42,
      surfaceKind: 'runeCloth',
    };
  }
  if (id === 'fan_kuriboh_emperor') {
    return {
      primary: '#4c1d95',
      secondary: '#1e1b4b',
      accent: '#facc15',
      glow: '#34d399',
      holoRim: '#10b981',
      membrane: '#fde047',
      primaryMetal: 0.18,
      primaryRough: 0.72,
      surfaceKind: 'fur',
    };
  }
  if (id === 'fan_eclipse_leviathan') {
    return {
      primary: '#1e3a8a',
      secondary: '#0c0a09',
      accent: '#f97316',
      glow: '#fbbf24',
      holoRim: '#f97316',
      membrane: '#ea580c',
      primaryMetal: 0.72,
      primaryRough: 0.24,
      surfaceKind: 'scales',
    };
  }
  if (id === 'fan_astral_knight') {
    return {
      primary: '#0f766e',
      secondary: '#042f2e',
      accent: '#67e8f9',
      glow: '#34d399',
      holoRim: '#2dd4bf',
      membrane: '#34d399',
      primaryMetal: 0.86,
      primaryRough: 0.18,
      surfaceKind: 'crystal',
    };
  }
  if (id === 'fan_exodia_necros_prime') {
    return {
      primary: '#1c1917',
      secondary: '#451a03',
      accent: '#facc15',
      glow: '#10b981',
      holoRim: '#facc15',
      membrane: '#34d399',
      primaryMetal: 0.82,
      primaryRough: 0.22,
      surfaceKind: 'armor',
    };
  }
  if (id === 'fan_crimson_nova_wyvern') {
    return {
      primary: '#be123c',
      secondary: '#4c0519',
      accent: '#fde047',
      glow: '#fb7185',
      holoRim: '#f43f5e',
      membrane: '#fb7185',
      primaryMetal: 0.68,
      primaryRough: 0.25,
      surfaceKind: 'scales',
    };
  }

  if (blueprint.morphology === 'armored_scarab_insect') {
    return {
      primary: '#3f6212',
      secondary: '#1a2e05',
      accent: '#eab308',
      glow: '#ef4444',
      holoRim: '#84cc16',
      membrane: '#a3e635',
      primaryMetal: 0.72,
      primaryRough: 0.24,
      surfaceKind: 'armor',
    };
  }
  if (blueprint.morphology === 'crystalline_dragon_egg') {
    return {
      primary: '#e0f2fe',
      secondary: '#38bdf8',
      accent: '#facc15',
      glow: '#22d3ee',
      holoRim: '#67e8f9',
      membrane: '#bae6fd',
      primaryMetal: 0.88,
      primaryRough: 0.12,
      surfaceKind: 'crystal',
    };
  }
  if (blueprint.morphology === 'luminous_twin_elves') {
    return {
      primary: '#fef3c7',
      secondary: '#0284c7',
      accent: '#facc15',
      glow: '#38bdf8',
      holoRim: '#fde047',
      membrane: '#7dd3fc',
      primaryMetal: 0.65,
      primaryRough: 0.22,
      surfaceKind: 'runeCloth',
    };
  }
  if (blueprint.morphology === 'fluffy_kuriboh') {
    return {
      primary: '#5a3921',
      secondary: '#3d2414',
      accent: '#22c55e',
      glow: '#fde047',
      holoRim: '#f59e0b',
      membrane: '#fde68a',
      primaryMetal: 0.08,
      primaryRough: 0.82,
      surfaceKind: 'fur',
    };
  }
  if (blueprint.morphology === 'clockwork_time_wizard') {
    return {
      primary: '#eab308',
      secondary: '#f8fafc',
      accent: '#3b82f6',
      glow: '#38bdf8',
      holoRim: '#fbbf24',
      membrane: '#93c5fd',
      primaryMetal: 0.82,
      primaryRough: 0.24,
    };
  }
  if (blueprint.morphology === 'serpentine_sky_dragon') {
    return {
      primary: '#dc2626',
      secondary: '#991b1b',
      accent: '#facc15',
      glow: '#fef08a',
      holoRim: '#f87171',
      membrane: '#ef4444',
      primaryMetal: 0.52,
      primaryRough: 0.28,
    };
  }
  if (blueprint.morphology === 'colossus_tormentor') {
    return {
      primary: '#1d4ed8',
      secondary: '#0f172a',
      accent: '#60a5fa',
      glow: '#f43f5e',
      holoRim: '#38bdf8',
      membrane: '#2563eb',
      primaryMetal: 0.8,
      primaryRough: 0.22,
    };
  }
  if (blueprint.morphology === 'solar_phoenix_god') {
    return {
      primary: '#f59e0b',
      secondary: '#b45309',
      accent: '#fef08a',
      glow: '#ef4444',
      holoRim: '#fde047',
      membrane: '#fbbf24',
      primaryMetal: 0.88,
      primaryRough: 0.18,
    };
  }
  if (blueprint.morphology === 'forbidden_exodia_titan') {
    return {
      primary: '#ca8a04',
      secondary: '#451a03',
      accent: '#fde047',
      glow: '#ef4444',
      holoRim: '#facc15',
      membrane: '#eab308',
      primaryMetal: 0.78,
      primaryRough: 0.26,
    };
  }
  if (
    blueprint.morphology === 'three_headed_ultimate_dragon' ||
    blueprint.morphology === 'twin_wing_lightning_dragon'
  ) {
    if (id.includes('alexandrite')) {
      return {
        primary: '#0891b2',
        secondary: '#164e63',
        accent: '#67e8f9',
        glow: '#fde047',
        holoRim: '#22d3ee',
        membrane: '#38bdf8',
        primaryMetal: 0.75,
        primaryRough: 0.2,
      };
    }
    return {
      primary: '#a7c4e8',
      secondary: '#486fa3',
      accent: '#e2f1ff',
      glow: '#0ea5e9',
      holoRim: '#38bdf8',
      membrane: '#2563eb',
      primaryMetal: 0.66,
      primaryRough: 0.28,
    };
  }
  if (blueprint.morphology === 'crimson_inferno_dragon') {
    if (id.includes('bebe_dragon')) {
      return {
        primary: '#f97316',
        secondary: '#fed7aa',
        accent: '#fbbf24',
        glow: '#22c55e',
        holoRim: '#fb923c',
        membrane: '#fdba74',
        primaryMetal: 0.25,
        primaryRough: 0.55,
      };
    }
    if (id.includes('millenaire')) {
      return {
        primary: '#d97706',
        secondary: '#78350f',
        accent: '#fde047',
        glow: '#38bdf8',
        holoRim: '#facc15',
        membrane: '#fbbf24',
        primaryMetal: 0.72,
        primaryRough: 0.28,
      };
    }
    return {
      primary: '#1f2336',
      secondary: '#0f111c',
      accent: '#64748b',
      glow: '#ef4444',
      holoRim: '#f43f5e',
      membrane: '#dc2626',
      primaryMetal: 0.68,
      primaryRough: 0.26,
    };
  }
  if (blueprint.morphology === 'arcane_dark_magician') {
    if (id.includes('magicienne')) {
      return {
        primary: '#2563eb',
        secondary: '#ec4899',
        accent: '#facc15',
        glow: '#f472b6',
        holoRim: '#e879f9',
        membrane: '#60a5fa',
        primaryMetal: 0.25,
        primaryRough: 0.58,
      };
    }
    if (id.includes('elfe')) {
      return {
        primary: '#0ea5e9',
        secondary: '#e0f2fe',
        accent: '#fde047',
        glow: '#38bdf8',
        holoRim: '#38bdf8',
        membrane: '#7dd3fc',
        primaryMetal: 0.22,
        primaryRough: 0.6,
      };
    }
    return {
      primary: '#4c1d95',
      secondary: '#1e1b4b',
      accent: '#f59e0b',
      glow: '#10b981',
      holoRim: '#c084fc',
      membrane: '#a855f7',
      primaryMetal: 0.34,
      primaryRough: 0.52,
    };
  }
  if (blueprint.morphology === 'cyber_psionic_android') {
    return {
      primary: '#334155',
      secondary: '#1e293b',
      accent: '#f59e0b',
      glow: '#ef4444',
      holoRim: '#22d3ee',
      membrane: '#38bdf8',
      primaryMetal: 0.85,
      primaryRough: 0.2,
    };
  }
  if (blueprint.morphology === 'dual_blade_paladin') {
    if (id.includes('spadassin')) {
      return {
        primary: '#ea580c',
        secondary: '#7c2d12',
        accent: '#fde047',
        glow: '#fb923c',
        holoRim: '#f97316',
        membrane: '#fb923c',
        primaryMetal: 0.72,
        primaryRough: 0.25,
      };
    }
    if (id.includes('garde_celte')) {
      return {
        primary: '#059669',
        secondary: '#064e3b',
        accent: '#facc15',
        glow: '#34d399',
        holoRim: '#10b981',
        membrane: '#34d399',
        primaryMetal: 0.6,
        primaryRough: 0.32,
      };
    }
    return {
      primary: '#1e40af',
      secondary: '#0f172a',
      accent: '#facc15',
      glow: '#38bdf8',
      holoRim: '#60a5fa',
      membrane: '#38bdf8',
      primaryMetal: 0.82,
      primaryRough: 0.22,
    };
  }
  if (blueprint.morphology === 'fiend_archdemon') {
    if (id.includes('crane')) {
      return {
        primary: '#3b0764',
        secondary: '#e2e8f0',
        accent: '#cbd5e1',
        glow: '#fde047',
        holoRim: '#c084fc',
        membrane: '#7e22ce',
        primaryMetal: 0.32,
        primaryRough: 0.56,
      };
    }
    return {
      primary: '#581c87',
      secondary: '#1f102e',
      accent: '#f43f5e',
      glow: '#fbbf24',
      holoRim: '#a855f7',
      membrane: '#9333ea',
      primaryMetal: 0.36,
      primaryRough: 0.54,
    };
  }

  return {
    primary: card.holoColor || '#b45309',
    secondary: '#292524',
    accent: '#f59e0b',
    glow: '#fde047',
    holoRim: card.holoColor || '#f59e0b',
    membrane: '#fb923c',
    primaryMetal: 0.28,
    primaryRough: 0.62,
  };
}

function inferSurfaceKind(blueprint: HoloSculptBlueprint, palette: MonsterPalette): SurfaceTextureKind {
  if (palette.surfaceKind) return palette.surfaceKind;
  switch (blueprint.morphology) {
    case 'serpentine_sky_dragon':
    case 'twin_wing_lightning_dragon':
    case 'three_headed_ultimate_dragon':
    case 'crimson_inferno_dragon':
      return 'scales';
    case 'solar_phoenix_god':
    case 'forbidden_exodia_titan':
      return 'pharaohGold';
    case 'fluffy_kuriboh':
    case 'primal_fang_beast':
      return 'fur';
    case 'arcane_dark_magician':
    case 'fiend_archdemon':
      return 'runeCloth';
    case 'crystalline_dragon_egg':
      return 'crystal';
    default:
      return 'armor';
  }
}

/**
 * Helper: Builds a museum-grade TWO-STAGE articulated dragon/phoenix wing (`inner` + `outer` elbow pivot!)
 * with organically tapered wing spars, armored elbow joint + dual curved thumb talons, radiating tapered
 * phalange ribs, scalloped beveled energy membranes, and tiered 3D sculpted flight feathers when feathered!
 */
function buildArticulatedDragonWing(
  span: number,
  height: number,
  boneMat: THREE.Material,
  membraneMat: THREE.Material,
  clawMat: THREE.Material,
  feathered = false
): { inner: THREE.Group; outer: THREE.Group } {
  const inner = new THREE.Group();
  const elbowPos = new THREE.Vector3(span * 0.44, height * 0.56, -0.05);

  // 1. Muscular Tapered Inner Arm Spar (shoulder -> elbow)
  const innerArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(span * 0.22, height * 0.34, 0.02),
    elbowPos.clone(),
  ]);
  const innerArmMesh = new THREE.Mesh(
    createTaperedTubeGeometry(innerArmCurve, 12, 0.072, 0.048, 8, { dorsalRidge: 0.22, capEnds: true }),
    boneMat
  );
  inner.add(innerArmMesh);

  // Shoulder armor scute + Elbow joint ball + twin curved thumb talons
  const shoulderScute = new THREE.Mesh(
    createBeveledPlateGeometry(
      [
        [-0.08, -0.06],
        [0.18, 0.08],
        [0.14, 0.22],
        [-0.06, 0.14],
      ],
      0.05,
      0.015
    ),
    clawMat
  );
  shoulderScute.position.set(0.06, 0.06, 0.01);
  inner.add(shoulderScute);

  const elbowJoint = new THREE.Mesh(new THREE.DodecahedronGeometry(0.074, 1), boneMat);
  elbowJoint.position.copy(elbowPos);
  inner.add(elbowJoint);

  // Curved primary thumb talon + secondary claw spur at elbow
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(elbowPos.x, elbowPos.y + 0.02, elbowPos.z + 0.01),
    new THREE.Vector3(elbowPos.x - 0.03, elbowPos.y + 0.18, elbowPos.z + 0.09),
    new THREE.Vector3(elbowPos.x + 0.06, elbowPos.y + 0.32, elbowPos.z + 0.14),
  ]);
  inner.add(new THREE.Mesh(createTaperedTubeGeometry(thumbCurve, 8, 0.034, 0.005, 6, { capEnds: true }), clawMat));

  // Inner scalloped membrane (shoulder -> elbow -> trailing rib)
  const innerMemShape = new THREE.Shape();
  innerMemShape.moveTo(0, 0.02);
  innerMemShape.lineTo(elbowPos.x, elbowPos.y);
  innerMemShape.lineTo(span * 0.38, -height * 0.26);
  innerMemShape.quadraticCurveTo(span * 0.18, -height * 0.1, 0, -height * 0.22);
  innerMemShape.closePath();
  const innerMemMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(innerMemShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
    membraneMat
  );
  innerMemMesh.position.z = -0.06;
  inner.add(innerMemMesh);

  // Inner trailing bone rib
  const innerRibCurve = new THREE.CatmullRomCurve3([
    elbowPos.clone(),
    new THREE.Vector3(span * 0.42, height * 0.14, -0.04),
    new THREE.Vector3(span * 0.38, -height * 0.26, -0.04),
  ]);
  inner.add(new THREE.Mesh(createTaperedTubeGeometry(innerRibCurve, 8, 0.026, 0.008, 6), boneMat));

  // 2. ARTICULATED OUTER WING GROUP pivoted at the elbow (enables silky wave-lag flapping!)
  const outer = new THREE.Group();
  outer.position.copy(elbowPos);
  inner.add(outer);

  const outerSpan = span * 0.62;
  const outerHeight = height * 0.5;

  // Sweeping tapered outer leading wing-spar
  const outerSparCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(outerSpan * 0.52, outerHeight * 0.66, -0.03),
    new THREE.Vector3(outerSpan, outerHeight * 0.92, -0.1),
  ]);
  outer.add(
    new THREE.Mesh(
      createTaperedTubeGeometry(outerSparCurve, 12, 0.046, 0.012, 7, { dorsalRidge: 0.2, capEnds: true }),
      boneMat
    )
  );

  // Razor wing-tip spur claw
  const tipSpurCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(outerSpan * 0.96, outerHeight * 0.88, -0.1),
    new THREE.Vector3(outerSpan * 1.12, outerHeight * 1.06, -0.08),
  ]);
  outer.add(new THREE.Mesh(createTaperedTubeGeometry(tipSpurCurve, 6, 0.024, 0.004, 6), clawMat));

  // 3 Radiating tapered wing-finger phalanges + knuckle studs + terminal talons
  const outerRibTargets = [
    new THREE.Vector3(outerSpan * 0.96, -outerHeight * 0.22, -0.08),
    new THREE.Vector3(outerSpan * 0.62, -outerHeight * 1.05, -0.05),
    new THREE.Vector3(outerSpan * 0.24, -outerHeight * 1.48, -0.03),
  ];
  for (const target of outerRibTargets) {
    const mid = target.clone().multiplyScalar(0.52);
    mid.z += 0.035;
    mid.y += 0.06;
    const ribCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), mid, target]);
    outer.add(new THREE.Mesh(createTaperedTubeGeometry(ribCurve, 8, 0.025, 0.007, 6), boneMat));

    const knuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), clawMat);
    knuckle.position.copy(mid);
    outer.add(knuckle);
  }

  // Sculpted scalloped outer membrane
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 0);
  outerShape.lineTo(outerSpan * 0.52, outerHeight * 0.66);
  outerShape.lineTo(outerSpan, outerHeight * 0.92);
  if (feathered) {
    outerShape.lineTo(outerSpan * 0.96, outerHeight * 0.28);
    outerShape.lineTo(outerSpan * 0.78, 0.02);
    outerShape.lineTo(outerSpan * 0.82, -outerHeight * 0.55);
    outerShape.lineTo(outerSpan * 0.52, -outerHeight * 0.88);
    outerShape.lineTo(outerSpan * 0.22, -outerHeight * 1.38);
    outerShape.lineTo(-span * 0.06, -height * 0.82);
  } else {
    outerShape.quadraticCurveTo(outerSpan * 0.82, outerHeight * 0.35, outerSpan * 0.96, -outerHeight * 0.22);
    outerShape.quadraticCurveTo(outerSpan * 0.66, -outerHeight * 0.48, outerSpan * 0.62, -outerHeight * 1.05);
    outerShape.quadraticCurveTo(outerSpan * 0.36, -outerHeight * 1.02, outerSpan * 0.24, -outerHeight * 1.48);
    outerShape.quadraticCurveTo(0.06, -outerHeight * 1.05, -span * 0.06, -height * 0.82);
  }
  outerShape.closePath();

  const outerMemMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
    membraneMat
  );
  outerMemMesh.position.z = -0.05;
  outer.add(outerMemMesh);

  if (feathered) {
    // Museum-grade 2-tier overlapping sculpted 3D flight feathers fanning outward across both wing stages!
    const innerFeatherGeo = createSculptedFeatherGeometry(0.46, 0.14);
    for (let f = 0; f < 4; f++) {
      const t = f / 3;
      const plume = new THREE.Mesh(innerFeatherGeo, f % 2 === 0 ? boneMat : clawMat);
      plume.position.set(span * (0.08 + t * 0.34), height * (0.02 + t * 0.42), -0.02);
      plume.rotation.z = -2.35 + t * 0.32;
      plume.rotation.y = -0.14;
      inner.add(plume);
    }
    const outerFeatherGeo = createSculptedFeatherGeometry(0.62, 0.15);
    for (let f = 0; f < 7; f++) {
      const t = f / 6;
      const plume = new THREE.Mesh(outerFeatherGeo, f % 2 === 0 ? clawMat : boneMat);
      plume.position.set(outerSpan * (0.06 + t * 0.9), outerHeight * (-0.08 + t * 0.92), -0.02);
      plume.rotation.z = -2.18 + t * 0.68;
      plume.rotation.y = -0.16;
      plume.scale.setScalar(0.85 + t * 0.32);
      outer.add(plume);
    }
  }

  return { inner, outer };
}

/**
 * Helper: Builds a collector-statue sculpted 3D Dragon Head facing +Z with beveled angular cranium,
 * armored supraorbital brow crests, recessed orbital sockets, fierce glowing slit eyes, tapered swept horns,
 * tapered dorsal-crested snout, articulated hinged lower jaw with chin spur & curved fangs, and glowing throat core!
 */
function buildSculptedDragonHead(
  scale: number,
  primaryMat: THREE.Material,
  secondaryMat: THREE.Material,
  hornMat: THREE.Material,
  eyeMat: THREE.Material,
  doubleJaw = false
): { group: THREE.Group; jaw: THREE.Group } {
  const head = new THREE.Group();
  head.scale.setScalar(scale);

  // Armored cervical collar plates transitioning smoothly from neck into skull
  for (let v = 0; v < 2; v++) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135 + v * 0.024, 0.165 + v * 0.024, 0.15, 10),
      v === 0 ? secondaryMat : primaryMat
    );
    collar.rotation.x = Math.PI * 0.45;
    collar.position.set(0, -0.02 - v * 0.04, -0.22 - v * 0.14);
    head.add(collar);
    const spine = new THREE.Mesh(
      createBeveledPlateGeometry(
        [
          [-0.025, 0],
          [0.025, 0],
          [0.01, 0.18],
          [-0.02, 0.14],
        ],
        0.04,
        0.01
      ),
      hornMat
    );
    spine.rotation.y = Math.PI / 2;
    spine.rotation.z = -0.45;
    spine.position.set(0, 0.12 - v * 0.02, -0.22 - v * 0.14);
    head.add(spine);
  }

  // Sculpted Aerodynamic Organic Dragon Cranium (sleek, fierce, symmetrical silhouette)
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.215, 1), primaryMat);
  skull.scale.set(0.95, 0.82, 1.32);
  skull.position.set(0, 0.045, 0.0);
  head.add(skull);

  // Swept Tapered Upper Snout Bridge with sharp dorsal ridge
  const snoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.075, 0.08),
    new THREE.Vector3(0, 0.06, 0.34),
    new THREE.Vector3(0, 0.015, 0.58),
  ]);
  const snoutMesh = new THREE.Mesh(
    createTaperedTubeGeometry(snoutCurve, 12, 0.142, 0.056, 10, {
      widthScale: 1.08,
      heightScale: 0.72,
      dorsalRidge: 0.3,
      capEnds: true,
    }),
    primaryMat
  );
  head.add(snoutMesh);

  // Symmetrical Sculpted Tapered Brow Ridges, Cheek Blades, Recessed Glowing Eyes & Horns
  for (const s of [-1, 1]) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.09, 0.12, 0.24),
      new THREE.Vector3(s * 0.175, 0.155, 0.12),
      new THREE.Vector3(s * 0.2, 0.17, -0.08),
    ]);
    const browCrest = new THREE.Mesh(
      createTaperedTubeGeometry(browCurve, 8, 0.036, 0.012, 6, { capEnds: true }),
      secondaryMat
    );
    head.add(browCrest);

    // Swept Cheekbone Frill Blade
    const cheekBladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.15, -0.02, 0.04),
      new THREE.Vector3(s * 0.24, -0.05, -0.14),
      new THREE.Vector3(s * 0.28, -0.08, -0.34),
    ]);
    head.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(cheekBladeCurve, 7, 0.044, 0.008, 6, { capEnds: true }),
        secondaryMat
      )
    );

    // Upper Jaw Curved Needle Fangs
    for (const zOff of [0.26, 0.42]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.115, 6), hornMat);
      fang.rotation.x = Math.PI + 0.14;
      fang.position.set(s * (zOff > 0.35 ? 0.058 : 0.095), -0.04, zOff);
      head.add(fang);
    }

    // Recessed Dark Eye Socket + Fierce Slanted Glowing Dragon Eye
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), secondaryMat);
    socket.scale.set(0.75, 0.62, 1.35);
    socket.position.set(s * 0.138, 0.085, 0.145);
    head.add(socket);

    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.054, 1), eyeMat);
    eye.scale.set(0.65, 0.56, 1.48);
    eye.position.set(s * 0.152, 0.085, 0.165);
    eye.rotation.z = s * -0.26;
    head.add(eye);

    // Sweeping Tapered Primary Dragon Crown Horn + Secondary Temporal Horn!
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.11, 0.14, -0.04),
      new THREE.Vector3(s * 0.24, 0.28, -0.28),
      new THREE.Vector3(s * 0.34, 0.42, -0.66),
    ]);
    head.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(hornCurve, 12, 0.054, 0.006, 8, { dorsalRidge: 0.2, capEnds: true }),
        hornMat
      )
    );

    const subHornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.17, 0.06, -0.08),
      new THREE.Vector3(s * 0.28, 0.12, -0.26),
      new THREE.Vector3(s * 0.32, 0.16, -0.44),
    ]);
    head.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(subHornCurve, 8, 0.036, 0.005, 6, { capEnds: true }),
        hornMat
      )
    );
  }

  // Swept Nose Horn Blade + Glowing Forehead Diadem Gem
  const noseHornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, 0.42),
    new THREE.Vector3(0, 0.19, 0.34),
    new THREE.Vector3(0, 0.25, 0.24),
  ]);
  head.add(new THREE.Mesh(createTaperedTubeGeometry(noseHornCurve, 7, 0.036, 0.006, 6), hornMat));

  const browGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), eyeMat);
  browGem.scale.set(0.72, 1.15, 0.72);
  browGem.position.set(0, 0.185, 0.15);
  head.add(browGem);

  // Articulated Sculpted Hinged Lower Jaw + Curved Chin Spur + 4 Fangs + Glowing Plasma Throat
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.055, 0.08);
  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.01, -0.02),
    new THREE.Vector3(0, -0.035, 0.22),
    new THREE.Vector3(0, -0.02, 0.44),
  ]);
  const jawMesh = new THREE.Mesh(
    createTaperedTubeGeometry(jawCurve, 8, 0.105, 0.048, 8, {
      widthScale: 1.15,
      heightScale: 0.55,
      capEnds: true,
    }),
    secondaryMat
  );
  jawGroup.add(jawMesh);

  // Armored Chin Spur
  const chinSpur = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.14, 5), hornMat);
  chinSpur.position.set(0, -0.08, 0.32);
  chinSpur.rotation.x = -2.4;
  jawGroup.add(chinSpur);

  const throatCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), eyeMat);
  throatCore.position.set(0, 0.01, 0.16);
  jawGroup.add(throatCore);

  for (const s of [-1, 1]) {
    for (const zOff of [0.22, 0.36]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 6), hornMat);
      fang.position.set(s * (zOff > 0.3 ? 0.068 : 0.09), 0.045, zOff);
      jawGroup.add(fang);
    }
  }

  if (doubleJaw) {
    // Slifer's iconic colossal second Thunder-Force Jaw underneath!
    const lowerJawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.14, -0.04),
      new THREE.Vector3(0, -0.22, 0.2),
      new THREE.Vector3(0, -0.18, 0.42),
    ]);
    jawGroup.add(
      new THREE.Mesh(
        createTaperedTubeGeometry(lowerJawCurve, 8, 0.115, 0.052, 8, {
          widthScale: 1.18,
          heightScale: 0.56,
          capEnds: true,
        }),
        primaryMat
      )
    );
    const thunderCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.098, 1), eyeMat);
    thunderCore.position.set(0, -0.12, 0.22);
    jawGroup.add(thunderCore);
  }

  head.add(jawGroup);
  return { group: head, jaw: jawGroup };
}

/**
 * Builds a complete, volumetric, multi-part (25 to 56+ meshes) Solid-Vision 3D Monster Sculpture
 * with PBR lighting, 512px procedural bump/roughness maps, Fresnel anime contour rim, hover grid,
 * death fracture cracks, internal energy cores, multi-segment capes/chains, and elemental micro-particles.
 */
export function buildBespoke3DHologramSculpture(
  card: CardDefinition,
  blueprint: HoloSculptBlueprint,
  artScale: number,
  isPlayerOwner: boolean,
  zoneIndex: number,
  baseGlitch = 0
): ArticulatedHoloParts {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const palette = getMonsterPalette(card, blueprint);
  const surfaceKind = inferSurfaceKind(blueprint, palette);
  const uniforms: SolidVisionUniforms = {
    uHoloTime: { value: 0 },
    uHoloRimColor: { value: new THREE.Color(palette.holoRim) },
    uHoloRimIntensity: { value: 1.08 },
    uHoloGlitch: { value: baseGlitch },
    uHoloCharge: { value: 0 },
    uHoloHoverGrid: { value: 0 },
    uHoloDeathCrack: { value: 0 },
  };

  // Distinct HD PBR material tiers with high-contrast procedural bump/roughness maps (eliminates white blowout!)
  const primaryMat = createSolidVisionPbrMaterial(palette.primary, uniforms, {
    metalness: palette.primaryMetal,
    roughness: Math.max(0.28, palette.primaryRough),
    emissive: palette.primary,
    emissiveIntensity: 0.06,
    surfaceKind,
    bumpScale: surfaceKind === 'scales' ? 0.072 : surfaceKind === 'fur' ? 0.078 : 0.056,
  });
  const secondaryMat = createSolidVisionPbrMaterial(palette.secondary, uniforms, {
    metalness: Math.min(0.88, palette.primaryMetal + 0.14),
    roughness: Math.min(0.84, palette.primaryRough + 0.24),
    emissive: palette.secondary,
    emissiveIntensity: 0.05,
    surfaceKind: surfaceKind === 'fur' ? 'runeCloth' : 'armor',
    bumpScale: 0.052,
  });
  const accentMat = createSolidVisionPbrMaterial(palette.accent, uniforms, {
    metalness: 0.9,
    roughness: 0.18,
    emissive: palette.accent,
    emissiveIntensity: 0.12,
    surfaceKind: 'pharaohGold',
    bumpScale: 0.036,
  });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.glow),
    emissive: new THREE.Color(palette.glow),
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.1,
  });
  const membraneMat = createSolidVisionPbrMaterial(palette.membrane, uniforms, {
    metalness: 0.22,
    roughness: 0.28,
    emissive: palette.membrane,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
    surfaceKind: 'crystal',
    bumpScale: 0.024,
  });
  const darkMat = createSolidVisionPbrMaterial('#0f172a', uniforms, {
    metalness: 0.28,
    roughness: 0.68,
    emissive: '#020617',
    emissiveIntensity: 0.02,
    surfaceKind: 'armor',
    bumpScale: 0.032,
  });

  // Heroic 3/4 Stance facing the camera/center of the duel field so every 3D monster's face, eyes,
  // jaws, weapons, and spread wings are unmistakably readable from the default camera AND 360° orbit!
  if (isPlayerOwner) {
    // Player group already has rotation.y = Math.PI; adding Math.PI ± 0.44 faces diagonally toward viewer/center
    bodyGroup.rotation.y = Math.PI + (zoneIndex <= 2 ? 0.44 : -0.44);
  } else {
    bodyGroup.rotation.y = zoneIndex <= 2 ? 0.28 : -0.28;
  }

  // Scale normalization based on card level/boss tier
  const sizeFactor = artScale / 1.65;
  bodyGroup.scale.setScalar(sizeFactor);
  // Sit cleanly hovering just above the physical card & runic emitter pad
  bodyGroup.position.y = 0.18;

  const parts: ArticulatedHoloParts = {
    root,
    bodyGroup,
    bodyBaseRotY: bodyGroup.rotation.y,
    eyeMaterial: eyeGlowMat,
    uniforms,
  };

  switch (blueprint.morphology) {
    // =========================================================================
    // 1. FLUFFY KURIBOH — Instantly Recognizable 3D Spiky Fur Sphere + Big Eyes + Green Paws
    // =========================================================================
    case 'fluffy_kuriboh': {
      const torso = new THREE.Group();
      torso.position.set(0, 0.92, 0);

      // Core plush brown sphere
      const furBody = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 16), primaryMat);
      furBody.scale.set(1.06, 0.98, 0.96);
      torso.add(furBody);

      // 22 sculpted radial fur tufts around the body for Kuriboh's iconic spiky fluffy silhouette!
      const tuftGeo = new THREE.ConeGeometry(0.16, 0.34, 6);
      const tuftDirs: [number, number, number][] = [
        [0, 1, 0],
        [0.65, 0.75, 0],
        [-0.65, 0.75, 0],
        [0.98, 0.18, 0],
        [-0.98, 0.18, 0],
        [0.82, -0.48, 0],
        [-0.82, -0.48, 0],
        [0, 0.78, -0.62],
        [0.6, 0.55, -0.58],
        [-0.6, 0.55, -0.58],
        [0.72, -0.1, -0.68],
        [-0.72, -0.1, -0.68],
        [0, 0.12, -0.98],
        [0, -0.55, -0.82],
        [0.52, 0.76, 0.38],
        [-0.52, 0.76, 0.38],
        [0.86, 0.36, 0.35],
        [-0.86, 0.36, 0.35],
        [0.82, -0.25, 0.42],
        [-0.82, -0.25, 0.42],
        [0.35, -0.78, -0.42],
        [-0.35, -0.78, -0.42],
      ];
      const upVec = new THREE.Vector3(0, 1, 0);
      const dirVec = new THREE.Vector3();
      for (const [dx, dy, dz] of tuftDirs) {
        dirVec.set(dx, dy, dz).normalize();
        const tuft = new THREE.Mesh(tuftGeo, secondaryMat);
        tuft.position.copy(dirVec).multiplyScalar(0.52);
        tuft.quaternion.setFromUnitVectors(upVec, dirVec);
        torso.add(tuft);
      }

      // Huge Iconic Glowing Golden-Yellow Kuriboh Eyes + Dark Pupils!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.08, 0.48);
      for (const s of [-1, 1]) {
        const eyeBg = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), eyeGlowMat);
        eyeBg.scale.set(0.88, 1.25, 0.45);
        eyeBg.position.set(s * 0.2, 0.04, 0.02);
        headGroup.add(eyeBg);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), darkMat);
        pupil.scale.set(0.75, 1.32, 0.5);
        pupil.position.set(s * 0.19, 0.04, 0.085);
        headGroup.add(pupil);

        // Cute brow rim
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), secondaryMat);
        brow.position.set(s * 0.2, 0.2, 0.04);
        brow.rotation.z = s * -0.18;
        headGroup.add(brow);
      }
      torso.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 0.08;

      // Iconic Emerald-Green Clawed Paws raised in front + Cute Green Feet
      for (const s of [-1, 1]) {
        const armGroup = new THREE.Group();
        armGroup.position.set(s * 0.48, -0.14, 0.34);
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), accentMat);
        paw.scale.set(1.0, 0.85, 1.15);
        armGroup.add(paw);
        // 3 little white/yellow claws per hand
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 4), eyeGlowMat);
          claw.position.set(c * 0.055, -0.02, 0.15);
          claw.rotation.x = Math.PI * 0.5;
          armGroup.add(claw);
        }
        torso.add(armGroup);
        if (s === 1) parts.leftArm = armGroup;
        else parts.rightArm = armGroup;

        // Cute little emerald feet
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accentMat);
        foot.scale.set(0.95, 0.62, 1.35);
        foot.position.set(s * 0.26, -0.58, 0.16);
        torso.add(foot);
      }

      // Translucent Golden Halo Wings behind Kuriboh (Winged Kuriboh holographic vibe)
      const wingGeo = new THREE.ExtrudeGeometry(
        (() => {
          const sh = new THREE.Shape();
          sh.moveTo(0, 0);
          sh.quadraticCurveTo(0.26, 0.34, 0.52, 0.26);
          sh.quadraticCurveTo(0.38, 0.04, 0.44, -0.14);
          sh.quadraticCurveTo(0.18, -0.18, 0, -0.1);
          sh.closePath();
          return sh;
        })(),
        { depth: 0.025, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }
      );
      const lw = new THREE.Mesh(wingGeo, membraneMat);
      lw.position.set(0.38, 0.12, -0.25);
      lw.rotation.y = -0.35;
      torso.add(lw);
      parts.leftWing = lw;

      const rw = new THREE.Mesh(wingGeo, membraneMat);
      rw.scale.x = -1;
      rw.position.set(-0.38, 0.12, -0.25);
      rw.rotation.y = 0.35;
      torso.add(rw);
      parts.rightWing = rw;

      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      break;
    }

    // =========================================================================
    // 2. THREE-HEADED ULTIMATE DRAGON & ARTICULATED DRAGONS (Blue-Eyes / Red-Eyes / Ultimate)
    // =========================================================================
    case 'three_headed_ultimate_dragon':
    case 'twin_wing_lightning_dragon':
    case 'crimson_inferno_dragon': {
      const isThreeHeaded = blueprint.morphology === 'three_headed_ultimate_dragon';
      const isBaby = card.id.toLowerCase().includes('bebe_dragon');
      const dScale = isBaby ? 0.78 : isThreeHeaded ? 1.12 : 1.04;

      const dragonRoot = new THREE.Group();
      dragonRoot.scale.setScalar(dScale);
      bodyGroup.add(dragonRoot);

      // Sculpted Muscular Bipedal Dragon Torso (smooth 20-seg LatheGeometry + Layered Ventral Armor Plates!)
      const torsoProfile = [
        new THREE.Vector2(0.02, -0.46),
        new THREE.Vector2(0.26, -0.36),
        new THREE.Vector2(0.32, -0.14),
        new THREE.Vector2(0.42, 0.12),
        new THREE.Vector2(0.49, 0.34),
        new THREE.Vector2(0.36, 0.54),
        new THREE.Vector2(0.18, 0.65),
      ];
      const torso = new THREE.Group();
      torso.position.set(0, 0.92, -0.04);
      const torsoCore = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 20), primaryMat);
      torsoCore.scale.set(0.98, 1.02, 1.2);
      torso.add(torsoCore);

      // 5 Interlocking Segmented Sternum / Abdominal Armored Keel Plates along the front chest!
      for (let p = 0; p < 5; p++) {
        const w = 0.28 - Math.abs(p - 1.5) * 0.045;
        const plate = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-w, -0.055],
              [w, -0.055],
              [w * 0.82, 0.06],
              [0, 0.095],
              [-w * 0.82, 0.06],
            ],
            0.06,
            0.016
          ),
          secondaryMat
        );
        plate.position.set(0, 0.36 - p * 0.155, 0.44 - Math.abs(p - 1) * 0.045);
        plate.rotation.x = -0.18 + p * 0.09;
        torso.add(plate);
      }

      // Glowing Recessed Chest Plasma Reactor Core + Gold Bezel Crest
      const chestBezel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 20), accentMat);
      chestBezel.scale.set(0.85, 1.25, 0.6);
      chestBezel.position.set(0, 0.2, 0.46);
      torso.add(chestBezel);
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), eyeGlowMat);
      chestCore.scale.set(0.82, 1.22, 0.55);
      chestCore.position.set(0, 0.2, 0.47);
      torso.add(chestCore);
      parts.energyCoreMesh = chestCore;

      // Dorsal Back Spine Blades along upper spine
      for (let ds = 0; ds < 3; ds++) {
        const backSpine = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.03, 0],
              [0.03, 0],
              [0.01, 0.22 - ds * 0.02],
              [-0.025, 0.16],
            ],
            0.03,
            0.008
          ),
          accentMat
        );
        backSpine.rotation.y = Math.PI / 2;
        backSpine.rotation.z = -0.6;
        backSpine.position.set(0, 0.46 - ds * 0.24, -0.44 - ds * 0.03);
        torso.add(backSpine);
      }
      dragonRoot.add(torso);
      parts.torsoMesh = torso;

      // Muscular Digitigrade Hind Legs + Armored Knee Spurs + 4-Talon Claws
      for (const s of [-1, 1]) {
        const legGroup = new THREE.Group();
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 8, 14), primaryMat);
        thigh.position.set(s * 0.35, 0.64, -0.04);
        thigh.rotation.z = s * -0.2;
        thigh.rotation.x = 0.32;
        legGroup.add(thigh);

        const kneeSpur = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 6), accentMat);
        kneeSpur.position.set(s * 0.39, 0.48, 0.14);
        kneeSpur.rotation.x = 0.72;
        legGroup.add(kneeSpur);

        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 6, 12), secondaryMat);
        shin.position.set(s * 0.39, 0.29, 0.06);
        shin.rotation.x = -0.32;
        legGroup.add(shin);

        const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.1, 8), primaryMat);
        footPad.position.set(s * 0.39, 0.07, 0.14);
        legGroup.add(footPad);

        for (let t = -1; t <= 1; t++) {
          const talonCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.39 + t * 0.075, 0.08, 0.18),
            new THREE.Vector3(s * 0.39 + t * 0.095, 0.06, 0.3),
            new THREE.Vector3(s * 0.39 + t * 0.1, 0.01, 0.4),
          ]);
          legGroup.add(new THREE.Mesh(createTaperedTubeGeometry(talonCurve, 6, 0.036, 0.005, 6), accentMat));
        }
        // Rear dewclaw spur
        const dewClaw = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 5), accentMat);
        dewClaw.position.set(s * 0.39, 0.08, -0.02);
        dewClaw.rotation.x = -1.1;
        legGroup.add(dewClaw);
        dragonRoot.add(legGroup);

        // Articulated Muscular Clawed Forearms with Elbow Blades & 3 Curved Claws
        const foreArm = new THREE.Group();
        foreArm.position.set(s * 0.43, 1.12, 0.18);
        const upperFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 10), primaryMat);
        upperFore.rotation.x = 0.58;
        upperFore.rotation.z = s * -0.32;
        upperFore.position.set(s * 0.04, -0.08, 0.08);
        foreArm.add(upperFore);

        const lowerFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 6, 10), secondaryMat);
        lowerFore.rotation.x = 1.05;
        lowerFore.position.set(s * 0.09, -0.2, 0.24);
        foreArm.add(lowerFore);

        const elbowBlade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 5), accentMat);
        elbowBlade.position.set(s * 0.11, -0.14, 0.08);
        elbowBlade.rotation.x = -1.2;
        foreArm.add(elbowBlade);

        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 5), accentMat);
          claw.position.set(s * 0.09 + c * 0.045, -0.24, 0.42);
          claw.rotation.x = Math.PI * 0.58;
          foreArm.add(claw);
        }
        dragonRoot.add(foreArm);
        if (s === 1) parts.leftArm = foreArm;
        else parts.rightArm = foreArm;
      }

      // SINGLE Articulated 5-Segment Tapered Armored Dragon Tail + Razor Spade Tail-Blade (ZERO double tail!)
      const tailSegments: THREE.Object3D[] = [];
      let tailParent: THREE.Object3D = dragonRoot;
      for (let segIdx = 0; segIdx < 5; segIdx++) {
        const seg = new THREE.Group();
        if (segIdx === 0) {
          seg.position.set(0, 0.66, -0.36);
        } else {
          seg.position.set(0, segIdx === 1 ? -0.06 : 0.06, -0.32);
        }
        const rStart = 0.145 - segIdx * 0.022;
        const rEnd = Math.max(0.026, rStart - 0.024);
        const segCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, segIdx < 2 ? -0.04 : 0.04, -0.17),
          new THREE.Vector3(0, segIdx < 2 ? -0.06 : 0.07, -0.34),
        ]);
        const segTube = new THREE.Mesh(
          createTaperedTubeGeometry(segCurve, 8, rStart, rEnd, 8, { dorsalRidge: 0.25, capEnds: true }),
          segIdx % 2 === 0 ? primaryMat : secondaryMat
        );
        seg.add(segTube);

        const tailSpine = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.02, 0],
              [0.02, 0],
              [0.008, 0.16 - segIdx * 0.02],
              [-0.02, 0.12 - segIdx * 0.015],
            ],
            0.026,
            0.007
          ),
          accentMat
        );
        tailSpine.rotation.y = Math.PI / 2;
        tailSpine.rotation.z = -0.5;
        tailSpine.position.set(0, rStart * 0.9, -0.16);
        seg.add(tailSpine);

        if (segIdx === 4) {
          // Sculpted Beveled Spade Tail-Fin Blade at tip
          const spade = new THREE.Mesh(
            createBeveledPlateGeometry(
              [
                [0, 0.06],
                [0.18, -0.14],
                [0, -0.44],
                [-0.18, -0.14],
              ],
              0.03,
              0.01
            ),
            accentMat
          );
          spade.rotation.x = Math.PI / 2;
          spade.position.set(0, 0.08, -0.34);
          seg.add(spade);
        }
        tailParent.add(seg);
        tailSegments.push(seg);
        tailParent = seg;
      }
      parts.tailSegments = tailSegments;

      // 1 or 3 Long Organically Tapered S-Curved Necks + Collector-Grade Sculpted Dragon Heads!
      const neckSpecs = isThreeHeaded
        ? [
            { xTip: -0.74, yTip: 2.08, zTip: 0.48, yaw: -0.36, hScale: 0.9 },
            { xTip: 0.0, yTip: 2.42, zTip: 0.56, yaw: 0.0, hScale: 1.04 },
            { xTip: 0.74, yTip: 2.08, zTip: 0.48, yaw: 0.36, hScale: 0.9 },
          ]
        : [{ xTip: 0.0, yTip: 2.24, zTip: 0.48, yaw: 0.0, hScale: 1.08 }];

      const extraHeads: THREE.Object3D[] = [];
      const extraJaws: THREE.Object3D[] = [];

      neckSpecs.forEach((ns, idx) => {
        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ns.xTip * 0.22, 1.36, 0.04),
          new THREE.Vector3(ns.xTip * 0.68, 1.76, -0.08),
          new THREE.Vector3(ns.xTip * 0.96, ns.yTip - 0.14, ns.zTip * 0.52),
          new THREE.Vector3(ns.xTip, ns.yTip, ns.zTip),
        ]);
        const neckMesh = new THREE.Mesh(
          createTaperedTubeGeometry(
            neckCurve,
            18,
            isThreeHeaded ? 0.145 : 0.175,
            isThreeHeaded ? 0.095 : 0.115,
            10,
            { widthScale: 0.92, heightScale: 1.06, dorsalRidge: 0.24 }
          ),
          primaryMat
        );
        dragonRoot.add(neckMesh);

        // 5 Sculpted Dorsal Neck Fin Blades along the curve
        for (let sp = 1; sp <= 5; sp++) {
          const u = sp * 0.16;
          const pt = neckCurve.getPoint(u);
          const spine = new THREE.Mesh(
            createBeveledPlateGeometry(
              [
                [-0.022, 0],
                [0.022, 0],
                [0.006, 0.16],
                [-0.022, 0.11],
              ],
              0.026,
              0.008
            ),
            accentMat
          );
          spine.rotation.y = Math.PI / 2;
          spine.rotation.z = -0.62;
          spine.position.set(pt.x, pt.y + 0.06, pt.z - 0.1);
          dragonRoot.add(spine);
        }

        const builtHead = buildSculptedDragonHead(
          ns.hScale,
          primaryMat,
          secondaryMat,
          accentMat,
          eyeGlowMat,
          false
        );
        builtHead.group.position.set(ns.xTip, ns.yTip, ns.zTip);
        builtHead.group.rotation.y = ns.yaw;
        dragonRoot.add(builtHead.group);

        if (idx === (isThreeHeaded ? 1 : 0)) {
          parts.headGroup = builtHead.group;
          parts.headBaseY = ns.yTip;
          parts.jawMesh = builtHead.jaw;
        } else {
          extraHeads.push(builtHead.group);
          extraJaws.push(builtHead.jaw);
        }
      });
      parts.extraHeadGroups = extraHeads;
      parts.extraJaws = extraJaws;

      // Colossal Two-Stage Articulated Ribbed Dragon Wings (Inner + Articulated Outer Lag Pivot!)
      const wSpan = isThreeHeaded ? 1.66 : 1.48;
      const wHeight = isThreeHeaded ? 1.22 : 1.08;
      const lw = buildArticulatedDragonWing(wSpan, wHeight, primaryMat, membraneMat, accentMat, false);
      lw.inner.position.set(0.32, 1.32, -0.14);
      lw.inner.rotation.y = -0.36;
      dragonRoot.add(lw.inner);
      parts.leftWing = lw.inner;
      parts.leftWingOuter = lw.outer;

      const rw = buildArticulatedDragonWing(wSpan, wHeight, primaryMat, membraneMat, accentMat, false);
      rw.inner.scale.x = -1;
      rw.inner.position.set(-0.32, 1.32, -0.14);
      rw.inner.rotation.y = 0.36;
      dragonRoot.add(rw.inner);
      parts.rightWing = rw.inner;
      parts.rightWingOuter = rw.outer;
      break;
    }

    // =========================================================================
    // 3. SLIFER THE SKY DRAGON — Towering Organically Tapered Coiled Serpent + Double Thunder Jaws
    // =========================================================================
    case 'serpentine_sky_dragon': {
      const coilCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.78, 0.14, -0.44),
        new THREE.Vector3(0.72, 0.44, -0.22),
        new THREE.Vector3(0.48, 0.96, 0.24),
        new THREE.Vector3(-0.56, 1.38, -0.14),
        new THREE.Vector3(-0.22, 1.88, 0.16),
        new THREE.Vector3(0.0, 2.26, 0.44),
      ]);
      // Razor-sharp whip tail tapering organically into a mighty dragon torso!
      const serpentBody = new THREE.Mesh(
        createTaperedTubeGeometry(coilCurve, 48, 0.014, 0.21, 14, {
          widthScale: 0.94,
          heightScale: 1.08,
          dorsalRidge: 0.28,
          midBulge: 0.18,
          capEnds: true,
        }),
        primaryMat
      );
      bodyGroup.add(serpentBody);
      parts.torsoMesh = serpentBody;

      // 16 Interlocking Golden Ventral Belly Plates + Swept Dorsal Fin Blades along the entire coil!
      for (let i = 1; i < 16; i++) {
        const u = i / 16;
        const pt = coilCurve.getPoint(u);
        const tangent = coilCurve.getTangent(u);
        const ringRadius = 0.075 + u * 0.15;

        const bellyRing = new THREE.Mesh(
          new THREE.TorusGeometry(ringRadius, 0.024, 6, 14, Math.PI * 1.1),
          accentMat
        );
        bellyRing.position.copy(pt);
        bellyRing.lookAt(pt.clone().add(tangent));
        bodyGroup.add(bellyRing);

        if (i % 2 === 0) {
          const ridge = new THREE.Mesh(
            createBeveledPlateGeometry(
              [
                [-0.03, 0],
                [0.03, 0],
                [0.01, 0.24],
                [-0.03, 0.16],
              ],
              0.032,
              0.008
            ),
            accentMat
          );
          ridge.position.set(pt.x, pt.y + ringRadius * 0.9, pt.z - 0.08);
          ridge.rotation.y = Math.PI / 2;
          ridge.rotation.z = -0.55;
          bodyGroup.add(ridge);
        }
      }

      // Slifer's Iconic Clawed Upper Arms emerging from the golden chest coil
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.28, 1.88, 0.16);
        const limbCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.22, -0.14, 0.16),
          new THREE.Vector3(s * 0.14, -0.26, 0.38),
        ]);
        arm.add(new THREE.Mesh(createTaperedTubeGeometry(limbCurve, 8, 0.068, 0.038, 8), primaryMat));
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 5), accentMat);
          claw.position.set(s * 0.14 + c * 0.04, -0.28, 0.45);
          claw.rotation.x = Math.PI * 0.55;
          arm.add(claw);
        }
        bodyGroup.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;
      }

      const sliferHead = buildSculptedDragonHead(
        1.24,
        primaryMat,
        secondaryMat,
        accentMat,
        eyeGlowMat,
        true
      );
      sliferHead.group.position.set(0, 2.26, 0.46);
      bodyGroup.add(sliferHead.group);
      parts.headGroup = sliferHead.group;
      parts.headBaseY = 2.26;
      parts.jawMesh = sliferHead.jaw;

      const lw = buildArticulatedDragonWing(1.72, 1.24, primaryMat, membraneMat, accentMat, false);
      lw.inner.position.set(0.26, 1.72, -0.04);
      lw.inner.rotation.y = -0.32;
      bodyGroup.add(lw.inner);
      parts.leftWing = lw.inner;
      parts.leftWingOuter = lw.outer;

      const rw = buildArticulatedDragonWing(1.72, 1.24, primaryMat, membraneMat, accentMat, false);
      rw.inner.scale.x = -1;
      rw.inner.position.set(-0.26, 1.72, -0.04);
      rw.inner.rotation.y = 0.32;
      bodyGroup.add(rw.inner);
      parts.rightWing = rw.inner;
      parts.rightWingOuter = rw.outer;
      // Iconic Glowing Thunderforce Chest Orb embedded on Slifer's upper thorax
      const sliferCoreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 22), accentMat);
      sliferCoreBezel.position.set(0, 1.88, 0.32);
      bodyGroup.add(sliferCoreBezel);
      const sliferCoreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 1), eyeGlowMat);
      sliferCoreOrb.position.set(0, 1.88, 0.35);
      bodyGroup.add(sliferCoreOrb);
      parts.energyCoreMesh = sliferCoreOrb;

      // Mark coil as tail so no extra tail gets tacked onto Slifer!
      parts.tailOrCape = serpentBody;
      break;
    }

    // =========================================================================
    // 4. OBELISK THE TORMENTOR & EXODIA THE FORBIDDEN ONE — Colossal Anatomical Pharaoh Titans
    // =========================================================================
    case 'colossus_tormentor':
    case 'forbidden_exodia_titan': {
      const isExodia = blueprint.morphology === 'forbidden_exodia_titan';

      // Sculpted Armored Greaves + Knee Plates + Armored Sabatons
      for (const s of [-1, 1]) {
        const legGroup = new THREE.Group();
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 12), primaryMat);
        thigh.position.set(s * 0.28, 0.62, 0.02);
        thigh.rotation.z = s * -0.08;
        legGroup.add(thigh);

        const kneePlate = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.1, -0.08],
              [0.1, -0.08],
              [0.12, 0.06],
              [0, 0.14],
              [-0.12, 0.06],
            ],
            0.06,
            0.016
          ),
          accentMat
        );
        kneePlate.position.set(s * 0.29, 0.44, 0.17);
        legGroup.add(kneePlate);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.42, 10), secondaryMat);
        shin.position.set(s * 0.3, 0.22, 0);
        legGroup.add(shin);

        const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.36), accentMat);
        sabaton.position.set(s * 0.3, 0.06, 0.08);
        legGroup.add(sabaton);
        bodyGroup.add(legGroup);
      }

      // Colossal V-Tapered Anatomical Armored Torso + Layered Pectorals & Abs
      const torso = new THREE.Group();
      torso.position.set(0, 1.2, 0);
      const torsoProfile = [
        new THREE.Vector2(0.24, -0.44),
        new THREE.Vector2(0.32, -0.22),
        new THREE.Vector2(0.46, 0.08),
        new THREE.Vector2(0.58, 0.36),
        new THREE.Vector2(0.42, 0.48),
      ];
      const chest = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 14), primaryMat);
      chest.scale.set(1.06, 1.0, 0.82);
      torso.add(chest);

      // Sculpted Beveled Pectoral Armor Plates
      for (const s of [-1, 1]) {
        const pec = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.16, -0.12],
              [0.18, -0.09],
              [0.2, 0.14],
              [-0.14, 0.16],
            ],
            0.12,
            0.025
          ),
          accentMat
        );
        pec.position.set(s * 0.23, 0.22, 0.32);
        pec.rotation.y = s * -0.26;
        torso.add(pec);
      }
      // Sculpted 3-tier Abdominal Plates + Golden Belt Buckle
      for (let ab = 0; ab < 3; ab++) {
        const abPlate = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.16 + ab * 0.02, -0.05],
              [0.16 - ab * 0.02, -0.05],
              [0.18 - ab * 0.02, 0.05],
              [-0.18 + ab * 0.02, 0.05],
            ],
            0.08,
            0.014
          ),
          secondaryMat
        );
        abPlate.position.set(0, 0.02 - ab * 0.13, 0.33 - ab * 0.02);
        torso.add(abPlate);
      }

      // Central Pharaoh Gem / Glowing Ankh Reactor Core
      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), eyeGlowMat);
      coreGem.position.set(0, 0.18, 0.42);
      torso.add(coreGem);
      parts.energyCoreMesh = coreGem;

      // Integrated Multi-Plate Swept Winged Shoulder Pauldrons (zero floating boxes!)
      for (const s of [-1, 1]) {
        const pGroup = new THREE.Group();
        pGroup.position.set(s * 0.62, 0.38, 0);
        for (let t = 0; t < 2; t++) {
          const pPlate = new THREE.Mesh(
            createBeveledPlateGeometry(
              [
                [-0.18, -0.14],
                [0.24, -0.08],
                [0.34, 0.22],
                [-0.12, 0.16],
              ],
              0.24 - t * 0.06,
              0.026
            ),
            t === 0 ? accentMat : primaryMat
          );
          pPlate.scale.x = s;
          pPlate.position.set(s * t * 0.08, t * 0.12, 0);
          pPlate.rotation.z = s * (-0.28 - t * 0.15);
          pGroup.add(pPlate);
        }
        torso.add(pGroup);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Iconic Sculpted Horned Pharaoh-Titan Crown Head + Jaw Plate + Blazing Eyes
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.92, 0.08);
      const helmGeo = createBeveledPlateGeometry(
        [
          [-0.17, -0.2],
          [0.17, -0.2],
          [0.22, 0.04],
          [0.14, 0.22],
          [-0.14, 0.22],
          [-0.22, 0.04],
        ],
        0.34,
        0.032
      );
      headGroup.add(new THREE.Mesh(helmGeo, primaryMat));

      const crownCrest = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.16, 0],
            [0.16, 0],
            [0.24, 0.46],
            [0, 0.64],
            [-0.24, 0.46],
          ],
          0.12,
          0.022
        ),
        accentMat
      );
      crownCrest.position.set(0, 0.16, -0.02);
      headGroup.add(crownCrest);

      const foreheadJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), eyeGlowMat);
      foreheadJewel.position.set(0, 0.24, 0.16);
      headGroup.add(foreheadJewel);

      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), eyeGlowMat);
        eye.scale.set(1.25, 0.6, 0.9);
        eye.position.set(s * 0.095, 0.04, 0.195);
        headGroup.add(eye);

        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.18, 0.12, 0),
          new THREE.Vector3(s * 0.38, 0.28, 0.02),
          new THREE.Vector3(s * 0.46, 0.56, -0.06),
        ]);
        headGroup.add(
          new THREE.Mesh(createTaperedTubeGeometry(hornCurve, 10, 0.064, 0.008, 8, { capEnds: true }), accentMat)
        );
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.92;

      // Colossal Articulated Arms + Sculpted Armored Gauntlets & Knuckle Plates (+ Exodia Chains!)
      for (const s of [-1, 1]) {
        const armGroup = new THREE.Group();
        armGroup.position.set(s * 0.74, 1.42, 0.12);
        const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 8, 12), primaryMat);
        bicep.position.set(s * 0.06, -0.18, 0.04);
        bicep.rotation.x = -0.28;
        armGroup.add(bicep);

        const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.36, 8), secondaryMat);
        vambrace.position.set(s * 0.09, -0.44, 0.2);
        vambrace.rotation.x = 0.65;
        armGroup.add(vambrace);

        // Sculpted Clenched Titan Fist + 4 Armored Knuckle Studs
        const fist = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.15, -0.14],
              [0.15, -0.14],
              [0.17, 0.14],
              [-0.17, 0.14],
            ],
            0.26,
            0.032
          ),
          accentMat
        );
        fist.position.set(s * 0.1, -0.54, 0.38);
        armGroup.add(fist);

        for (let k = -1.5; k <= 1.5; k += 1) {
          const knuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), eyeGlowMat);
          knuckle.position.set(s * 0.1 + k * 0.075, -0.52, 0.53);
          armGroup.add(knuckle);
        }

        if (isExodia) {
          const shackleCuff = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 8, 18), accentMat);
          shackleCuff.position.set(s * 0.09, -0.48, 0.28);
          shackleCuff.rotation.x = Math.PI / 2;
          armGroup.add(shackleCuff);

          for (let c = 0; c < 4; c++) {
            const link = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.025, 8, 16), accentMat);
            link.position.set(s * 0.1, -0.74 - c * 0.125, 0.36);
            link.rotation.y = c % 2 === 0 ? 0 : Math.PI / 2;
            armGroup.add(link);
          }
        }
        bodyGroup.add(armGroup);
        if (s === 1) parts.leftArm = armGroup;
        else parts.rightArm = armGroup;
      }

      if (isExodia) {
        // Ornate Forbidden Seal Astrolabe Halo behind Exodia
        const sealGroup = new THREE.Group();
        sealGroup.position.set(0, 1.32, -0.32);
        sealGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.046, 10, 48), accentMat));
        sealGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.024, 8, 36), eyeGlowMat));
        for (let r = 0; r < 8; r++) {
          const a = (r / 8) * Math.PI * 2;
          const glyph = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), eyeGlowMat);
          glyph.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
          sealGroup.add(glyph);
        }
        bodyGroup.add(sealGroup);
        parts.haloRing = sealGroup;
      } else {
        // Obelisk Razor-Armored Two-Stage Back Titan Wings!
        const lw = buildArticulatedDragonWing(1.32, 1.04, primaryMat, membraneMat, accentMat, false);
        lw.inner.position.set(0.36, 1.48, -0.22);
        lw.inner.rotation.y = -0.46;
        bodyGroup.add(lw.inner);
        parts.leftWing = lw.inner;
        parts.leftWingOuter = lw.outer;

        const rw = buildArticulatedDragonWing(1.32, 1.04, primaryMat, membraneMat, accentMat, false);
        rw.inner.scale.x = -1;
        rw.inner.position.set(-0.36, 1.48, -0.22);
        rw.inner.rotation.y = 0.46;
        bodyGroup.add(rw.inner);
        parts.rightWing = rw.inner;
        parts.rightWingOuter = rw.outer;
      }
      break;
    }

    // =========================================================================
    // 5. WINGED DRAGON OF RA — Golden Egyptian Solar Phoenix God with Multi-Tiered 3D Feathers
    // =========================================================================
    case 'solar_phoenix_god': {
      // Sculpted Aerodynamic Avian-Dragon Golden Body + Egyptian Pectoral Collar
      const torsoGroup = new THREE.Group();
      torsoGroup.position.set(0, 1.16, 0);
      const raBodyProfile = [
        new THREE.Vector2(0.02, -0.48),
        new THREE.Vector2(0.24, -0.34),
        new THREE.Vector2(0.38, -0.02),
        new THREE.Vector2(0.45, 0.26),
        new THREE.Vector2(0.3, 0.52),
        new THREE.Vector2(0.14, 0.62),
      ];
      const raBody = new THREE.Mesh(new THREE.LatheGeometry(raBodyProfile, 18), primaryMat);
      raBody.scale.set(0.96, 1.04, 1.16);
      torsoGroup.add(raBody);

      // Ornate Sculpted Golden Egyptian Usekh Pectoral Collar hugging Ra's upper chest cleanly
      for (let tier = 0; tier < 3; tier++) {
        const collarRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 + tier * 0.058, 0.024, 10, 28),
          tier === 1 ? accentMat : secondaryMat
        );
        collarRing.scale.set(0.98, 1.12, 1.0);
        collarRing.position.set(0, 0.45 - tier * 0.088, 0.0);
        collarRing.rotation.x = Math.PI * 0.5;
        torsoGroup.add(collarRing);
      }
      const sunHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), eyeGlowMat);
      sunHeart.position.set(0, 0.22, 0.44);
      torsoGroup.add(sunHeart);
      parts.energyCoreMesh = sunHeart;
      bodyGroup.add(torsoGroup);
      parts.torsoMesh = torsoGroup;

      // Sculpted Tapered Golden Serpent-Falcon Neck
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.56, 0.08),
        new THREE.Vector3(0, 1.96, -0.04),
        new THREE.Vector3(0, 2.3, 0.3),
      ]);
      bodyGroup.add(
        new THREE.Mesh(
          createTaperedTubeGeometry(neckCurve, 16, 0.16, 0.105, 10, { dorsalRidge: 0.25 }),
          primaryMat
        )
      );

      // Falcon-Dragon Crowned Head + Hooked Golden Beak + Sweeping Nemes Crest Fins + Ruby Sun Gem
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 2.3, 0.34);
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), primaryMat);
      skull.scale.set(0.95, 0.92, 1.25);
      headGroup.add(skull);

      // Sculpted Curved Hooked Falcon Beak (Upper + Lower Jaw!)
      const upperBeakCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0.16),
        new THREE.Vector3(0, 0.02, 0.38),
        new THREE.Vector3(0, -0.08, 0.52),
      ]);
      headGroup.add(
        new THREE.Mesh(createTaperedTubeGeometry(upperBeakCurve, 8, 0.11, 0.015, 8, { capEnds: true }), accentMat)
      );
      const lowerJaw = new THREE.Group();
      lowerJaw.position.set(0, -0.05, 0.14);
      const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, 6), secondaryMat);
      lowerBeak.rotation.x = Math.PI * 0.54;
      lowerBeak.position.set(0, -0.02, 0.14);
      lowerJaw.add(lowerBeak);
      headGroup.add(lowerJaw);
      parts.jawMesh = lowerJaw;

      const foreheadGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 1), eyeGlowMat);
      foreheadGem.position.set(0, 0.16, 0.19);
      headGroup.add(foreheadGem);

      // Sweeping Twin Golden Pharaoh Crest Wings on sides of Ra's head
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), eyeGlowMat);
        eye.scale.set(0.7, 0.65, 1.3);
        eye.position.set(s * 0.15, 0.04, 0.15);
        headGroup.add(eye);

        const crestFin = new THREE.Mesh(createSculptedFeatherGeometry(0.54, 0.16), accentMat);
        crestFin.position.set(s * 0.14, 0.12, -0.04);
        crestFin.rotation.x = -1.15;
        crestFin.rotation.z = s * -0.46;
        headGroup.add(crestFin);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 2.3;

      // Enormous Two-Stage Layered Golden Feathered Solar Wings!
      const lw = buildArticulatedDragonWing(1.76, 1.3, accentMat, membraneMat, primaryMat, true);
      lw.inner.position.set(0.3, 1.42, -0.08);
      lw.inner.rotation.y = -0.26;
      bodyGroup.add(lw.inner);
      parts.leftWing = lw.inner;
      parts.leftWingOuter = lw.outer;

      const rw = buildArticulatedDragonWing(1.76, 1.3, accentMat, membraneMat, primaryMat, true);
      rw.inner.scale.x = -1;
      rw.inner.position.set(-0.3, 1.42, -0.08);
      rw.inner.rotation.y = 0.26;
      bodyGroup.add(rw.inner);
      parts.rightWing = rw.inner;
      parts.rightWingOuter = rw.outer;

      // Fanning 5-Plume Sculpted Golden Phoenix Tail!
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.72, -0.26);
      const tailFeatherGeo = createSculptedFeatherGeometry(0.92, 0.2);
      for (let f = -2; f <= 2; f++) {
        const plume = new THREE.Mesh(tailFeatherGeo, f % 2 === 0 ? accentMat : primaryMat);
        plume.rotation.x = -2.45;
        plume.rotation.z = f * 0.24;
        plume.scale.setScalar(1.05 - Math.abs(f) * 0.12);
        tailGroup.add(plume);
      }
      bodyGroup.add(tailGroup);
      parts.tailOrCape = tailGroup;

      // Radiant Hieroglyphic Sun-Disc Astrolabe Halo behind Ra!
      const haloGroup = new THREE.Group();
      haloGroup.position.set(0, 1.56, -0.34);
      haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.052, 10, 48), accentMat));
      haloGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.024, 8, 36), eyeGlowMat));
      for (let r = 0; r < 12; r++) {
        const a = (r / 12) * Math.PI * 2;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.26, 4), accentMat);
        ray.position.set(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0);
        ray.rotation.z = a - Math.PI / 2;
        haloGroup.add(ray);
      }
      bodyGroup.add(haloGroup);
      parts.haloRing = haloGroup;
      break;
    }

    // =========================================================================
    // 6. CLOCKWORK TIME WIZARD — Sculpted Collector Pocket-Watch Automaton
    // =========================================================================
    case 'clockwork_time_wizard': {
      const torso = new THREE.Group();
      torso.position.set(0, 1.05, 0);

      // Ornate beveled golden watch case (Lathe rim + fluted outer bezel)
      const clockRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 0.26, 32),
        primaryMat
      );
      clockRim.rotation.x = Math.PI / 2;
      torso.add(clockRim);

      const frontBezel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.052, 12, 36), accentMat);
      frontBezel.position.z = 0.13;
      torso.add(frontBezel);
      const backBezel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.048, 12, 36), accentMat);
      backBezel.position.z = -0.13;
      torso.add(backBezel);

      // Authentic Roman numeral parchment clock dial
      const dialTex = getClockDialTexture();
      const dialMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: dialTex ?? undefined,
        roughness: 0.28,
        metalness: 0.08,
      });
      const faceFront = new THREE.Mesh(new THREE.CircleGeometry(0.51, 32), dialMat);
      faceFront.position.z = 0.142;
      torso.add(faceFront);

      const faceBack = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), secondaryMat);
      faceBack.rotation.y = Math.PI;
      faceBack.position.z = -0.138;
      torso.add(faceBack);

      // Exposed Brass Escapement Gear Ring around outer rim
      for (let g = 0; g < 12; g++) {
        const ga = (g / 12) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.09), accentMat);
        tooth.position.set(Math.cos(ga) * 0.61, Math.sin(ga) * 0.61, 0);
        tooth.rotation.z = ga;
        torso.add(tooth);
      }

      // Twin Classic Brass Alarm Bells perched at 10 & 2 o'clock
      for (const s of [-1, 1]) {
        const bell = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
          accentMat
        );
        bell.position.set(s * 0.44, 0.48, 0);
        bell.rotation.z = s * -0.68;
        torso.add(bell);
      }

      // Sculpted Filigree Clock Hands + Central Ruby Pin
      const centerPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), eyeGlowMat);
      centerPin.position.set(0, 0, 0.19);
      torso.add(centerPin);
      parts.energyCoreMesh = centerPin;

      const hand1Geo = createBeveledPlateGeometry(
        [
          [-0.028, -0.04],
          [0.028, -0.04],
          [0.014, 0.34],
          [0, 0.42],
          [-0.014, 0.34],
        ],
        0.022,
        0.008
      );
      const hand1 = new THREE.Mesh(hand1Geo, accentMat);
      hand1.position.set(0, 0, 0.16);
      const handPivot1 = new THREE.Group();
      handPivot1.add(hand1);
      torso.add(handPivot1);

      const hand2Geo = createBeveledPlateGeometry(
        [
          [-0.024, -0.03],
          [0.024, -0.03],
          [0.016, 0.22],
          [0, 0.29],
          [-0.016, 0.22],
        ],
        0.022,
        0.008
      );
      const hand2 = new THREE.Mesh(hand2Geo, eyeGlowMat);
      hand2.position.set(0, 0, 0.185);
      const handPivot2 = new THREE.Group();
      handPivot2.rotation.z = -1.2;
      handPivot2.add(hand2);
      torso.add(handPivot2);
      parts.clockHands = [handPivot1, handPivot2];

      // Sculpted Curved Wizard Hat on top of the watch crown
      const hatGroup = new THREE.Group();
      hatGroup.position.set(0, 0.56, 0);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.045, 22), accentMat);
      brim.rotation.x = -0.12;
      hatGroup.add(brim);
      const hatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(0.04, 0.32, -0.04),
        new THREE.Vector3(0.18, 0.56, -0.14),
        new THREE.Vector3(0.32, 0.52, -0.18),
      ]);
      const hatCone = new THREE.Mesh(
        createTaperedTubeGeometry(hatCurve, 18, 0.28, 0.025, 12, { capEnds: true }),
        primaryMat
      );
      hatGroup.add(hatCone);
      const hatStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), eyeGlowMat);
      hatStar.position.set(0.33, 0.51, -0.18);
      hatGroup.add(hatStar);
      torso.add(hatGroup);

      // Articulated Clockwork Limbs + Ornate Brass Chronos Staff
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.62, -0.02, 0.06);
        const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 10), accentMat);
        upperArm.rotation.z = s * 0.45;
        upperArm.position.set(s * 0.08, -0.08, 0.06);
        arm.add(upperArm);
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), secondaryMat);
        glove.position.set(s * 0.18, -0.22, 0.12);
        arm.add(glove);
        torso.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;

        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 6, 10), primaryMat);
        leg.position.set(s * 0.24, -0.68, 0);
        torso.add(leg);
        const boot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accentMat);
        boot.scale.set(0.95, 0.65, 1.4);
        boot.position.set(s * 0.24, -0.9, 0.05);
        torso.add(boot);
      }

      const staffGroup = new THREE.Group();
      staffGroup.position.set(0.84, 0.08, 0.2);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 1.42, 10), accentMat);
      staffGroup.add(rod);
      const hourglassRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 20), accentMat);
      hourglassRing.position.y = 0.78;
      staffGroup.add(hourglassRing);
      const hourglassGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), eyeGlowMat);
      hourglassGem.position.y = 0.78;
      staffGroup.add(hourglassGem);
      torso.add(staffGroup);
      parts.weaponGroup = staffGroup;

      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      break;
    }

    // =========================================================================
    // 7. ARCANE DARK MAGICIAN — Collector Armored Battle-Robe, Curved Hat & Staff
    // =========================================================================
    case 'arcane_dark_magician': {
      // Sculpted Flared Spellcaster Battle-Robe (smooth 20-segment Lathe hourglass profile)
      const robePts = [
        new THREE.Vector2(0.52, 0.0),
        new THREE.Vector2(0.45, 0.14),
        new THREE.Vector2(0.38, 0.38),
        new THREE.Vector2(0.28, 0.66),
        new THREE.Vector2(0.23, 0.84),
        new THREE.Vector2(0.31, 1.08),
        new THREE.Vector2(0.37, 1.3),
        new THREE.Vector2(0.26, 1.46),
        new THREE.Vector2(0.19, 1.54),
      ];
      const torso = new THREE.Mesh(new THREE.LatheGeometry(robePts, 20), primaryMat);
      torso.position.y = 0.04;
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Sculpted Lower Robe Hem Trim & Front Center Arcane Tabard (Beveled)
      const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.026, 8, 28), accentMat);
      hemRing.rotation.x = Math.PI / 2;
      hemRing.position.y = 0.06;
      bodyGroup.add(hemRing);

      const tabardGeo = createBeveledPlateGeometry(
        [
          [-0.14, 0.74],
          [0.14, 0.74],
          [0.21, -0.02],
          [0, -0.14],
          [-0.21, -0.02],
        ],
        0.026,
        0.01
      );
      const tabard = new THREE.Mesh(tabardGeo, secondaryMat);
      tabard.position.set(0, 0.12, 0.34);
      tabard.rotation.x = -0.18;
      bodyGroup.add(tabard);

      // Ornate Sculpted Belt Sash + Jewel Buckle + V-Shaped Armored Cuirass
      const beltSash = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.048, 10, 24), darkMat);
      beltSash.rotation.x = Math.PI / 2;
      beltSash.position.set(0, 0.86, 0.01);
      bodyGroup.add(beltSash);

      const beltBuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), accentMat);
      beltBuckle.position.set(0, 0.86, 0.3);
      bodyGroup.add(beltBuckle);

      const cuirassGeo = createBeveledPlateGeometry(
        [
          [-0.26, 0.24],
          [0.26, 0.24],
          [0.22, -0.04],
          [0.14, -0.22],
          [0, -0.28],
          [-0.14, -0.22],
          [-0.22, -0.04],
        ],
        0.1,
        0.022
      );
      const cuirass = new THREE.Mesh(cuirassGeo, darkMat);
      cuirass.position.set(0, 1.22, 0.16);
      bodyGroup.add(cuirass);

      const chestTrimGeo = createBeveledPlateGeometry(
        [
          [-0.19, 0.16],
          [0.19, 0.16],
          [0.12, -0.15],
          [0, -0.2],
          [-0.12, -0.15],
        ],
        0.04,
        0.012
      );
      const chestPlate = new THREE.Mesh(chestTrimGeo, accentMat);
      chestPlate.position.set(0, 1.24, 0.25);
      bodyGroup.add(chestPlate);

      const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 1), eyeGlowMat);
      chestGem.scale.set(0.85, 1.25, 0.7);
      chestGem.position.set(0, 1.25, 0.31);
      bodyGroup.add(chestGem);
      parts.energyCoreMesh = chestGem;

      // Iconic High Flared Spellcaster Collar & Sweeping Layered Pauldrons
      const collarCurve = new THREE.TorusGeometry(0.25, 0.042, 10, 24, Math.PI * 1.4);
      const collar = new THREE.Mesh(collarCurve, accentMat);
      collar.rotation.x = Math.PI / 2 - 0.18;
      collar.rotation.z = -Math.PI * 0.2;
      collar.position.set(0, 1.48, -0.02);
      bodyGroup.add(collar);

      for (const s of [-1, 1]) {
        const pauldronGroup = new THREE.Group();
        pauldronGroup.position.set(s * 0.36, 1.4, 0.01);
        const shoulderCup = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), secondaryMat);
        shoulderCup.scale.set(1.15, 0.72, 1.05);
        pauldronGroup.add(shoulderCup);

        // Swept arcane shoulder blade fin (Signature Dark Magician silhouette!)
        const finCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.03, 0),
          new THREE.Vector3(s * 0.18, 0.1, -0.02),
          new THREE.Vector3(s * 0.38, 0.24, -0.06),
        ]);
        const fin = new THREE.Mesh(
          createTaperedTubeGeometry(finCurve, 12, 0.12, 0.016, 8, {
            widthScale: 1.0,
            heightScale: 0.45,
            capEnds: true,
          }),
          accentMat
        );
        pauldronGroup.add(fin);

        const pauldronGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), eyeGlowMat);
        pauldronGem.position.set(s * 0.08, 0.08, 0.14);
        pauldronGroup.add(pauldronGem);
        bodyGroup.add(pauldronGroup);
      }

      // Sculpted Head + Shadowed Brow + Glowing Arcane Eyes + Iconic Curved Tall Wizard Hat!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.05);

      const facePts = [
        new THREE.Vector2(0.02, -0.17),
        new THREE.Vector2(0.11, -0.11),
        new THREE.Vector2(0.16, -0.01),
        new THREE.Vector2(0.175, 0.08),
        new THREE.Vector2(0.14, 0.16),
        new THREE.Vector2(0.01, 0.18),
      ];
      const face = new THREE.Mesh(new THREE.LatheGeometry(facePts, 16), darkMat);
      headGroup.add(face);

      // Sculpted Side Hair Locks framing the face
      for (const s of [-1, 1]) {
        const lockCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.14, 0.08, 0.06),
          new THREE.Vector3(s * 0.17, -0.06, 0.08),
          new THREE.Vector3(s * 0.13, -0.22, 0.05),
        ]);
        const lock = new THREE.Mesh(
          createTaperedTubeGeometry(lockCurve, 10, 0.042, 0.01, 6, { capEnds: true }),
          secondaryMat
        );
        headGroup.add(lock);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeGlowMat);
        eye.scale.set(1.35, 0.62, 0.9);
        eye.position.set(s * 0.068, 0.025, 0.155);
        eye.rotation.z = s * -0.16;
        headGroup.add(eye);
      }

      const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.022, 8, 22), accentMat);
      browBand.rotation.x = Math.PI / 2;
      browBand.position.set(0, 0.095, 0.01);
      headGroup.add(browBand);

      // Sculpted Upturned Hat Brim + Sweeping Curved Tapered Wizard Hat Cone!
      const brimPts = [
        new THREE.Vector2(0.18, 0.0),
        new THREE.Vector2(0.32, 0.01),
        new THREE.Vector2(0.46, 0.05),
        new THREE.Vector2(0.5, 0.085),
        new THREE.Vector2(0.46, 0.095),
        new THREE.Vector2(0.3, 0.045),
        new THREE.Vector2(0.18, 0.04),
      ];
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, 24), primaryMat);
      brim.position.set(0, 0.12, -0.01);
      brim.rotation.x = -0.15;
      headGroup.add(brim);

      const brimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.02, 8, 28), accentMat);
      brimTrim.rotation.x = Math.PI / 2 - 0.15;
      brimTrim.position.set(0, 0.2, -0.02);
      headGroup.add(brimTrim);

      const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.034, 8, 22), accentMat);
      hatBand.rotation.x = Math.PI / 2 - 0.15;
      hatBand.position.set(0, 0.19, -0.02);
      headGroup.add(hatBand);

      const hatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.17, -0.01),
        new THREE.Vector3(0, 0.48, -0.08),
        new THREE.Vector3(0, 0.76, -0.24),
        new THREE.Vector3(0, 0.96, -0.46),
        new THREE.Vector3(0, 0.92, -0.6),
      ]);
      const hatCone = new THREE.Mesh(
        createTaperedTubeGeometry(hatCurve, 22, 0.26, 0.018, 16, {
          dorsalRidge: 0.14,
          capEnds: true,
        }),
        primaryMat
      );
      headGroup.add(hatCone);

      const hatGoldSpine = new THREE.Mesh(
        createTaperedTubeGeometry(hatCurve, 18, 0.034, 0.012, 6, { capEnds: true }),
        accentMat
      );
      hatGoldSpine.position.set(0, 0.02, 0.04);
      headGroup.add(hatGoldSpine);

      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.66;

      // Seamlessly Articulated 4-Segment Flowing Mantle Cape (single clean cape, zero duplicates!)
      const capeSegments: THREE.Object3D[] = [];
      let capeParent: THREE.Object3D = bodyGroup;
      for (let s = 0; s < 4; s++) {
        const seg = new THREE.Group();
        if (s === 0) seg.position.set(0, 1.46, -0.24);
        else seg.position.set(0, -0.29, -0.06);
        const wTop = 0.28 + s * 0.065;
        const wBot = 0.34 + s * 0.075;
        const clothGeo = createBeveledPlateGeometry(
          [
            [-wTop, 0],
            [wTop, 0],
            [wBot, -0.32],
            [0, s === 3 ? -0.24 : -0.31],
            [-wBot, -0.32],
          ],
          0.028,
          0.008
        );
        const cloth = new THREE.Mesh(clothGeo, s === 3 ? accentMat : membraneMat);
        seg.add(cloth);
        capeParent.add(seg);
        capeSegments.push(seg);
        capeParent = seg;
      }
      parts.capeSegments = capeSegments;

      // Left Casting Arm + Flared Arcane Cuff + Levitating Dark Magic Sphere
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.4, 1.34, 0.1);
      const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.26, 6, 10), primaryMat);
      lUpper.rotation.x = -0.58;
      lUpper.position.set(-0.06, -0.1, 0.14);
      leftArm.add(lUpper);
      const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.082, 0.14, 12), accentMat);
      lCuff.rotation.x = -0.68;
      lCuff.position.set(-0.1, -0.21, 0.28);
      leftArm.add(lCuff);
      const castOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), eyeGlowMat);
      castOrb.position.set(-0.14, -0.26, 0.48);
      leftArm.add(castOrb);
      const castRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 6, 20), accentMat);
      castRing.position.set(-0.14, -0.26, 0.48);
      castRing.rotation.x = Math.PI / 3;
      leftArm.add(castRing);
      bodyGroup.add(leftArm);
      parts.rightArm = leftArm;

      // Right Staff Arm + Iconic Twisted Golden Arcane Staff with Crescent Finial & Emerald Core!
      const staffGroup = new THREE.Group();
      staffGroup.position.set(0.54, 1.05, 0.24);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 2.12, 12), accentMat);
      staffGroup.add(rod);
      const staffCollar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.024, 8, 16), secondaryMat);
      staffCollar.rotation.x = Math.PI / 2;
      staffCollar.position.y = 0.88;
      staffGroup.add(staffCollar);
      const staffHook = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.036, 10, 26, Math.PI * 1.52),
        accentMat
      );
      staffHook.position.set(0, 1.08, 0);
      staffHook.rotation.z = -0.25;
      staffGroup.add(staffHook);
      const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), eyeGlowMat);
      staffCrystal.position.set(0, 1.08, 0);
      staffGroup.add(staffCrystal);
      const staffButt = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8), accentMat);
      staffButt.rotation.x = Math.PI;
      staffButt.position.y = -1.12;
      staffGroup.add(staffButt);
      bodyGroup.add(staffGroup);
      parts.weaponGroup = staffGroup;

      // Dual Concentric Spinning Arcane Spell Circle Ring behind Dark Magician
      const halo = new THREE.Group();
      halo.position.set(0, 1.28, -0.38);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.03, 10, 40), accentMat));
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.018, 8, 36), membraneMat));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const runeNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), eyeGlowMat);
        runeNode.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0);
        halo.add(runeNode);
      }
      bodyGroup.add(halo);
      parts.haloRing = halo;
      break;
    }

    // =========================================================================
    // 8. CYBER PSIONIC ANDROID (Jinzo / Machines)
    // =========================================================================
    case 'cyber_psionic_android': {
      // Sculpted Biomechanical Armored Legs + Knee Servos + Sabatons
      for (const s of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.42, 12), primaryMat);
        thigh.position.set(s * 0.22, 0.62, 0);
        bodyGroup.add(thigh);
        const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), accentMat);
        knee.position.set(s * 0.22, 0.4, 0.05);
        bodyGroup.add(knee);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.4, 12), secondaryMat);
        shin.position.set(s * 0.22, 0.2, -0.01);
        bodyGroup.add(shin);
        const boot = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.1, -0.06],
              [0.1, -0.06],
              [0.12, 0.16],
              [-0.12, 0.16],
            ],
            0.12,
            0.02
          ),
          darkMat
        );
        boot.rotation.x = Math.PI / 2;
        boot.position.set(s * 0.22, 0.06, 0.04);
        bodyGroup.add(boot);
      }

      // Sculpted Ribbed Cyber Torso + Recessed Reactor Core + Shoulder EMP Pods
      const torso = new THREE.Group();
      torso.position.set(0, 1.18, 0);
      const torsoPts = [
        new THREE.Vector2(0.18, -0.36),
        new THREE.Vector2(0.24, -0.12),
        new THREE.Vector2(0.36, 0.16),
        new THREE.Vector2(0.32, 0.34),
        new THREE.Vector2(0.16, 0.38),
      ];
      const chest = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 14), primaryMat);
      chest.scale.set(1.12, 1.0, 0.72);
      torso.add(chest);

      const chestPlate = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.28, 0.26],
            [0.28, 0.26],
            [0.2, -0.18],
            [-0.2, -0.18],
          ],
          0.08,
          0.02
        ),
        secondaryMat
      );
      chestPlate.position.set(0, 0.04, 0.2);
      torso.add(chestPlate);

      const coreBezel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.026, 8, 20), accentMat);
      coreBezel.position.set(0, 0.08, 0.28);
      torso.add(coreBezel);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), eyeGlowMat);
      core.position.set(0, 0.08, 0.29);
      torso.add(core);
      parts.energyCoreMesh = core;

      // Twin Shoulder EMP Cannons + Armored Pauldron Housings
      for (const s of [-1, 1]) {
        const housing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), secondaryMat);
        housing.scale.set(1.1, 0.8, 1.0);
        housing.position.set(s * 0.42, 0.28, 0);
        torso.add(housing);
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.56, 12), accentMat);
        pod.position.set(s * 0.46, 0.42, -0.04);
        pod.rotation.x = Math.PI * 0.34;
        torso.add(pod);
        const podTip = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 16), eyeGlowMat);
        podTip.position.set(s * 0.46, 0.56, 0.2);
        podTip.rotation.x = -0.42;
        torso.add(podTip);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Iconic Jinzo Elongated Chrome Cranium + Glowing Visor + Respirator Grille + Twin Neuro-Cables
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.78, 0.04);
      const domePts = [
        new THREE.Vector2(0.11, -0.18),
        new THREE.Vector2(0.16, -0.06),
        new THREE.Vector2(0.195, 0.08),
        new THREE.Vector2(0.185, 0.24),
        new THREE.Vector2(0.13, 0.36),
        new THREE.Vector2(0.01, 0.42),
      ];
      const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 18), primaryMat);
      headGroup.add(dome);

      // Recessed Glowing Psycho-Visor with Metallic Brow Ridge
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.194, 0.085, 20, 1, false, -0.95, 1.9), eyeGlowMat);
      visor.position.set(0, 0.04, 0.015);
      headGroup.add(visor);
      const visorRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.02, 8, 24), accentMat);
      visorRim.rotation.x = Math.PI / 2;
      visorRim.position.set(0, 0.095, 0.01);
      headGroup.add(visorRim);

      // Lower Jaw Respirator Bolts
      for (const s of [-1, 1]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 8), accentMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(s * 0.15, -0.08, 0.07);
        headGroup.add(bolt);

        // Sweeping Tapered Neuro-Cables from cranium to dorsal ports
        const cableCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.14, 0.18, -0.08),
          new THREE.Vector3(s * 0.26, 0.06, -0.24),
          new THREE.Vector3(s * 0.18, -0.24, -0.22),
          new THREE.Vector3(s * 0.12, -0.34, -0.12),
        ]);
        const cable = new THREE.Mesh(
          createTaperedTubeGeometry(cableCurve, 14, 0.036, 0.028, 8, { capEnds: true }),
          accentMat
        );
        headGroup.add(cable);
      }

      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.038, 8, 22), accentMat);
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.y = -0.18;
      headGroup.add(collarRing);
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.78;

      // Articulated Cyber Arms with Forearm Blades
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.48, 1.32, 0.06);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.34, 10), primaryMat);
        upper.position.set(0, -0.14, 0.04);
        upper.rotation.x = -0.24;
        arm.add(upper);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.36, 10), accentMat);
        forearm.position.set(s * 0.02, -0.38, 0.18);
        forearm.rotation.x = -0.68;
        arm.add(forearm);
        const armBlade = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [0, 0],
              [0.08, 0.08],
              [0.02, 0.36],
              [-0.02, 0.04],
            ],
            0.02,
            0.006
          ),
          eyeGlowMat
        );
        armBlade.position.set(s * 0.08, -0.44, 0.32);
        armBlade.rotation.x = -0.65;
        arm.add(armBlade);
        bodyGroup.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;
      }

      // Orbiting EMP Psycho-Coil Ring
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.032, 10, 36), membraneMat);
      coil.position.set(0, 1.3, -0.26);
      bodyGroup.add(coil);
      parts.haloRing = coil;
      break;
    }

    // =========================================================================
    // 9. DUAL BLADE PALADIN / ARMORED KNIGHT (Soldat du Lustre Noir, Buster Blader, Utopie)
    // =========================================================================
    case 'dual_blade_paladin': {
      // Sculpted Armored Greaves + Beveled Knee Cops + Sabatons
      for (const s of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.42, 12), primaryMat);
        thigh.position.set(s * 0.23, 0.62, 0);
        bodyGroup.add(thigh);
        const kneePlate = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.09, 0.09],
              [0.09, 0.09],
              [0.11, -0.02],
              [0, -0.12],
              [-0.11, -0.02],
            ],
            0.05,
            0.014
          ),
          accentMat
        );
        kneePlate.position.set(s * 0.23, 0.42, 0.11);
        bodyGroup.add(kneePlate);
        const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 0.4, 12), secondaryMat);
        greave.position.set(s * 0.23, 0.2, 0);
        bodyGroup.add(greave);
        const sabaton = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), accentMat);
        sabaton.scale.set(0.9, 0.58, 1.55);
        sabaton.position.set(s * 0.23, 0.06, 0.08);
        bodyGroup.add(sabaton);
      }

      // Heroic Fluted Knight Breastplate + Hip Tasset Plates + Integrated Layered Pauldrons
      const torso = new THREE.Group();
      torso.position.set(0, 1.18, 0);
      const bpPts = [
        new THREE.Vector2(0.22, -0.36),
        new THREE.Vector2(0.27, -0.14),
        new THREE.Vector2(0.41, 0.18),
        new THREE.Vector2(0.36, 0.34),
        new THREE.Vector2(0.18, 0.38),
      ];
      const breastplate = new THREE.Mesh(new THREE.LatheGeometry(bpPts, 16), primaryMat);
      breastplate.scale.set(1.12, 1.0, 0.78);
      torso.add(breastplate);

      // Sculpted Gold Belt & Layered Hip Tassets
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.048, 8, 22), accentMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = -0.32;
      torso.add(belt);
      for (let t = -1; t <= 1; t++) {
        const tasset = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.12, 0],
              [0.12, 0],
              [0.15, -0.34],
              [0, -0.42],
              [-0.15, -0.34],
            ],
            0.032,
            0.01
          ),
          t === 0 ? accentMat : secondaryMat
        );
        tasset.position.set(t * 0.2, -0.3, t === 0 ? 0.24 : 0.16);
        tasset.rotation.y = t * 0.45;
        tasset.rotation.x = -0.15;
        torso.add(tasset);
      }

      const chestCrestBezel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.025, 8, 18), accentMat);
      chestCrestBezel.position.set(0, 0.12, 0.32);
      torso.add(chestCrestBezel);
      const chestCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), eyeGlowMat);
      chestCrest.position.set(0, 0.12, 0.33);
      torso.add(chestCrest);
      parts.energyCoreMesh = chestCrest;

      // Integrated Multi-Tiered Knight Pauldrons with Upward Swept Gold Trim
      for (const s of [-1, 1]) {
        const pGroup = new THREE.Group();
        pGroup.position.set(s * 0.44, 0.26, 0);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
          primaryMat
        );
        dome.rotation.z = s * -0.42;
        pGroup.add(dome);
        const rimTrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.026, 8, 20), accentMat);
        rimTrim.rotation.x = Math.PI / 2;
        rimTrim.rotation.y = s * 0.42;
        rimTrim.position.y = -0.04;
        pGroup.add(rimTrim);
        const wingSpikeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.08, 0.06, 0),
          new THREE.Vector3(s * 0.24, 0.18, -0.02),
          new THREE.Vector3(s * 0.36, 0.34, -0.06),
        ]);
        const wingSpike = new THREE.Mesh(
          createTaperedTubeGeometry(wingSpikeCurve, 12, 0.075, 0.012, 8, { capEnds: true }),
          accentMat
        );
        pGroup.add(wingSpike);
        torso.add(pGroup);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Sculpted Crested Knight Helm + Glowing Visor + Sweeping Tapered Wing Crests
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.76, 0.04);
      const helmPts = [
        new THREE.Vector2(0.06, -0.2),
        new THREE.Vector2(0.17, -0.1),
        new THREE.Vector2(0.21, 0.04),
        new THREE.Vector2(0.18, 0.18),
        new THREE.Vector2(0.02, 0.24),
      ];
      const helm = new THREE.Mesh(new THREE.LatheGeometry(helmPts, 16), primaryMat);
      headGroup.add(helm);

      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.212, 0.205, 0.06, 16, 1, false, -0.82, 1.64),
        eyeGlowMat
      );
      visor.position.set(0, 0.01, 0.01);
      headGroup.add(visor);

      const helmCrestRidge = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.02, 0.16],
            [0.02, 0.16],
            [0.05, 0.42],
            [0, 0.48],
            [-0.05, 0.42],
          ],
          0.18,
          0.015
        ),
        accentMat
      );
      helmCrestRidge.position.set(0, 0.02, -0.06);
      headGroup.add(helmCrestRidge);

      for (const s of [-1, 1]) {
        const crestCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.17, 0.06, 0.02),
          new THREE.Vector3(s * 0.34, 0.22, -0.04),
          new THREE.Vector3(s * 0.42, 0.46, -0.14),
        ]);
        const crestWing = new THREE.Mesh(
          createTaperedTubeGeometry(crestCurve, 12, 0.055, 0.01, 8, {
            widthScale: 0.65,
            heightScale: 1.3,
            capEnds: true,
          }),
          accentMat
        );
        headGroup.add(crestWing);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.76;

      // Single Articulated 4-Segment Flowing Knight Cape (zero duplicate cape!)
      const capeSegments: THREE.Object3D[] = [];
      let capeParent: THREE.Object3D = bodyGroup;
      for (let s = 0; s < 4; s++) {
        const seg = new THREE.Group();
        if (s === 0) seg.position.set(0, 1.48, -0.26);
        else seg.position.set(0, -0.29, -0.05);
        const wTop = 0.3 + s * 0.06;
        const wBot = 0.36 + s * 0.07;
        const cloth = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-wTop, 0],
              [wTop, 0],
              [wBot, -0.32],
              [-wBot, -0.32],
            ],
            0.028,
            0.008
          ),
          s === 3 ? accentMat : membraneMat
        );
        seg.add(cloth);
        capeParent.add(seg);
        capeSegments.push(seg);
        capeParent = seg;
      }
      parts.capeSegments = capeSegments;

      // Collector-Grade Double-Beveled Greatsword with Fuller Groove, Winged Guard & Pommel
      const weaponGroup = new THREE.Group();
      weaponGroup.position.set(0.56, 1.18, 0.28);
      const bladeGeo = createBeveledPlateGeometry(
        [
          [-0.085, 0],
          [0.085, 0],
          [0.125, 1.24],
          [0, 1.62],
          [-0.125, 1.24],
        ],
        0.044,
        0.022
      );
      const blade = new THREE.Mesh(bladeGeo, accentMat);
      blade.position.y = -0.24;
      weaponGroup.add(blade);
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.26, 0.078), eyeGlowMat);
      bladeCore.position.y = 0.44;
      weaponGroup.add(bladeCore);

      const guardGeo = createBeveledPlateGeometry(
        [
          [-0.32, 0.08],
          [0, -0.02],
          [0.32, 0.08],
          [0.24, -0.06],
          [0, -0.11],
          [-0.24, -0.06],
        ],
        0.1,
        0.02
      );
      const guard = new THREE.Mesh(guardGeo, primaryMat);
      guard.position.y = -0.24;
      weaponGroup.add(guard);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.34, 10), darkMat);
      grip.position.y = -0.44;
      weaponGroup.add(grip);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), eyeGlowMat);
      pommel.position.y = -0.64;
      weaponGroup.add(pommel);

      weaponGroup.rotation.z = -0.26;
      weaponGroup.rotation.x = 0.22;
      bodyGroup.add(weaponGroup);
      parts.weaponGroup = weaponGroup;

      // Sculpted Beveled Heraldic Kite Shield on Off-Hand
      const shieldArm = new THREE.Group();
      shieldArm.position.set(-0.54, 1.14, 0.26);
      const shieldGeo = createBeveledPlateGeometry(
        [
          [-0.34, 0.36],
          [0, 0.42],
          [0.34, 0.36],
          [0.28, -0.12],
          [0, -0.46],
          [-0.28, -0.12],
        ],
        0.07,
        0.022
      );
      const shield = new THREE.Mesh(shieldGeo, primaryMat);
      shieldArm.add(shield);
      const shieldTrim = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.24, 0.26],
            [0.24, 0.26],
            [0.19, -0.08],
            [0, -0.32],
            [-0.19, -0.08],
          ],
          0.03,
          0.01
        ),
        accentMat
      );
      shieldTrim.position.z = 0.048;
      shieldArm.add(shieldTrim);
      const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), eyeGlowMat);
      shieldBoss.position.z = 0.1;
      shieldArm.add(shieldBoss);
      bodyGroup.add(shieldArm);
      parts.rightArm = shieldArm;
      break;
    }

    // =========================================================================
    // 10. FIEND ARCHDEMON (Crâne Invoqué — Skeletal Ribcage, Ram Horns, 2-Stage Wings!)
    // =========================================================================
    case 'fiend_archdemon': {
      // Digitigrade Muscular Demon Legs + Bone Knee Spurs + Claws
      for (const s of [-1, 1]) {
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 6, 12), primaryMat);
        thigh.position.set(s * 0.26, 0.56, 0.04);
        thigh.rotation.x = -0.18;
        bodyGroup.add(thigh);
        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.34, 6, 10), secondaryMat);
        shin.position.set(s * 0.26, 0.24, -0.04);
        shin.rotation.x = 0.22;
        bodyGroup.add(shin);
        const kneeSpur = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), accentMat);
        kneeSpur.position.set(s * 0.26, 0.42, 0.14);
        kneeSpur.rotation.x = 0.65;
        bodyGroup.add(kneeSpur);
      }

      // Gaunt Sculpted Skeletal-Ribbed Demon Torso (Iconic for Summoned Skull!)
      const torso = new THREE.Group();
      torso.position.set(0, 1.16, 0);
      const spinePts = [
        new THREE.Vector2(0.16, -0.4),
        new THREE.Vector2(0.18, -0.14),
        new THREE.Vector2(0.32, 0.18),
        new THREE.Vector2(0.36, 0.36),
        new THREE.Vector2(0.18, 0.42),
      ];
      const coreBody = new THREE.Mesh(new THREE.LatheGeometry(spinePts, 14), primaryMat);
      coreBody.scale.set(1.08, 1.0, 0.78);
      torso.add(coreBody);

      // 5 Sculpted Tapered Bone Ribs wrapping around an exposed glowing abyssal core
      for (let r = 0; r < 5; r++) {
        const y = 0.26 - r * 0.125;
        const w = 0.34 - r * 0.032;
        for (const s of [-1, 1]) {
          const ribCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, y, -0.18),
            new THREE.Vector3(s * w, y + 0.02, -0.02),
            new THREE.Vector3(s * (w * 0.78), y - 0.03, 0.22),
            new THREE.Vector3(s * 0.06, y - 0.04, 0.28),
          ]);
          const rib = new THREE.Mesh(
            createTaperedTubeGeometry(ribCurve, 12, 0.036, 0.022, 8, { capEnds: true }),
            secondaryMat
          );
          torso.add(rib);
        }
      }

      const abyssCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), eyeGlowMat);
      abyssCore.scale.set(0.85, 1.35, 0.75);
      abyssCore.position.set(0, 0.08, 0.24);
      torso.add(abyssCore);
      parts.energyCoreMesh = abyssCore;

      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Iconic Horned Demonic Skull + Hinged Jaw + Spiraling Tapered Ram Horns
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.78, 0.14);
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), secondaryMat);
      skull.scale.set(0.95, 1.08, 1.12);
      headGroup.add(skull);

      const snoutRidge = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.12, 0.08],
            [0.12, 0.08],
            [0.09, -0.12],
            [-0.09, -0.12],
          ],
          0.16,
          0.02
        ),
        secondaryMat
      );
      snoutRidge.position.set(0, -0.02, 0.14);
      headGroup.add(snoutRidge);

      // Hinged Demon Skull Jaw with Fangs
      const jawGroup = new THREE.Group();
      jawGroup.position.set(0, -0.14, 0.08);
      const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.2), secondaryMat);
      jawMesh.position.set(0, -0.03, 0.08);
      jawGroup.add(jawMesh);
      for (const s of [-1, 1]) {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 5), accentMat);
        fang.position.set(s * 0.065, 0.03, 0.14);
        jawGroup.add(fang);
      }
      headGroup.add(jawGroup);
      parts.jawMesh = jawGroup;

      for (const s of [-1, 1]) {
        const socket = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), darkMat);
        socket.position.set(s * 0.095, 0.05, 0.18);
        headGroup.add(socket);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), eyeGlowMat);
        eye.position.set(s * 0.095, 0.05, 0.21);
        headGroup.add(eye);

        // Massive Sweeping Spiraling Tapered Ram Horns!
        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.15, 0.14, -0.02),
          new THREE.Vector3(s * 0.44, 0.34, -0.12),
          new THREE.Vector3(s * 0.58, 0.24, 0.08),
          new THREE.Vector3(s * 0.48, 0.08, 0.34),
          new THREE.Vector3(s * 0.36, 0.16, 0.46),
        ]);
        const horn = new THREE.Mesh(
          createTaperedTubeGeometry(hornCurve, 20, 0.072, 0.012, 10, {
            dorsalRidge: 0.22,
            capEnds: true,
          }),
          accentMat
        );
        headGroup.add(horn);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.78;

      // Long Muscular Clawed Demonic Arms with Bone Bracers & 4 Tapered Talons
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.48, 1.38, 0.08);
        const shoulderSpur = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), secondaryMat);
        shoulderSpur.position.set(s * 0.06, 0.12, -0.02);
        shoulderSpur.rotation.z = s * -0.58;
        arm.add(shoulderSpur);

        const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.28, 6, 10), primaryMat);
        upperArm.position.set(s * 0.04, -0.1, 0.08);
        upperArm.rotation.x = -0.35;
        arm.add(upperArm);

        const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.34, 6, 10), secondaryMat);
        forearm.rotation.x = -0.78;
        forearm.position.set(s * 0.08, -0.26, 0.28);
        arm.add(forearm);

        for (let c = -1; c <= 1; c++) {
          const clawCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.1 + c * 0.055, -0.36, 0.46),
            new THREE.Vector3(s * 0.11 + c * 0.072, -0.39, 0.62),
            new THREE.Vector3(s * 0.1 + c * 0.065, -0.47, 0.72),
          ]);
          const claw = new THREE.Mesh(
            createTaperedTubeGeometry(clawCurve, 8, 0.026, 0.004, 6, { capEnds: true }),
            eyeGlowMat
          );
          arm.add(claw);
        }
        bodyGroup.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;
      }

      // True Two-Stage Articulated Bat-Demon Wings!
      const lw = buildArticulatedDragonWing(1.32, 0.98, primaryMat, membraneMat, accentMat, false);
      lw.inner.position.set(0.28, 1.38, -0.2);
      lw.inner.rotation.y = -0.38;
      bodyGroup.add(lw.inner);
      parts.leftWing = lw.inner;
      parts.leftWingOuter = lw.outer;

      const rw = buildArticulatedDragonWing(1.32, 0.98, primaryMat, membraneMat, accentMat, false);
      rw.inner.scale.x = -1;
      rw.inner.position.set(-0.28, 1.38, -0.2);
      rw.inner.rotation.y = 0.38;
      bodyGroup.add(rw.inner);
      parts.rightWing = rw.inner;
      parts.rightWingOuter = rw.outer;
      break;
    }

    // =========================================================================
    // 11. PRIMAL FANG BEAST / BEAST WARRIOR (Bœuf de Combat, Raider Vorse, etc.)
    // =========================================================================
    default: {
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.48, 6, 12), secondaryMat);
        leg.position.set(s * 0.28, 0.36, 0);
        bodyGroup.add(leg);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 10), darkMat);
        hoof.position.set(s * 0.28, 0.07, 0.04);
        bodyGroup.add(hoof);
      }

      const torso = new THREE.Group();
      torso.position.set(0, 1.12, 0);
      const chestPts = [
        new THREE.Vector2(0.24, -0.4),
        new THREE.Vector2(0.32, -0.14),
        new THREE.Vector2(0.49, 0.2),
        new THREE.Vector2(0.42, 0.38),
        new THREE.Vector2(0.2, 0.42),
      ];
      const chest = new THREE.Mesh(new THREE.LatheGeometry(chestPts, 16), primaryMat);
      chest.scale.set(1.12, 1.0, 0.84);
      torso.add(chest);

      const totem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), eyeGlowMat);
      totem.position.set(0, 0.12, 0.38);
      torso.add(totem);
      parts.energyCoreMesh = totem;

      // Sculpted Spiked Beast Mane Collar
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.3, 5), accentMat);
        spike.position.set(Math.cos(a) * 0.44, 0.34, Math.sin(a) * 0.36);
        spike.rotation.z = -Math.cos(a) * 0.72;
        spike.rotation.x = Math.sin(a) * 0.72;
        torso.add(spike);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Fierce Horned Minotaur / Predator Head with Tapered Sweeping Bull Horns
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.18);
      const headMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), primaryMat);
      headMesh.scale.set(1.05, 0.94, 1.18);
      headGroup.add(headMesh);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.26), secondaryMat);
      snout.position.set(0, -0.06, 0.25);
      headGroup.add(snout);
      if (card.id === 'boeuf_combat') {
        const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 10, 22), accentMat);
        noseRing.position.set(0, -0.15, 0.4);
        noseRing.rotation.x = 0.25;
        headGroup.add(noseRing);
      }
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), eyeGlowMat);
        eye.position.set(s * 0.12, 0.06, 0.22);
        headGroup.add(eye);
        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.18, 0.14, 0.02),
          new THREE.Vector3(s * 0.42, 0.26, 0.1),
          new THREE.Vector3(s * 0.48, 0.44, card.id === 'boeuf_combat' ? 0.32 : 0.2),
        ]);
        const horn = new THREE.Mesh(
          createTaperedTubeGeometry(hornCurve, 14, 0.085, 0.012, 10, { capEnds: true }),
          accentMat
        );
        headGroup.add(horn);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.66;

      // Double-Beveled Crescent Battle Axe!
      const weaponGroup = new THREE.Group();
      weaponGroup.position.set(0.58, 1.14, 0.24);
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 1.56, 10), secondaryMat);
      weaponGroup.add(axeHandle);
      const axeBladeGeo = createBeveledPlateGeometry(
        [
          [0, 0.32],
          [0.34, 0.52],
          [0.42, 0.72],
          [0.32, 0.92],
          [0, 0.78],
          [-0.24, 0.86],
          [-0.3, 0.62],
          [-0.22, 0.4],
        ],
        0.048,
        0.018
      );
      const axeHead = new THREE.Mesh(axeBladeGeo, accentMat);
      axeHead.position.set(0.02, -0.05, 0);
      weaponGroup.add(axeHead);
      weaponGroup.rotation.z = -0.25;
      weaponGroup.rotation.x = 0.28;
      bodyGroup.add(weaponGroup);
      parts.weaponGroup = weaponGroup;

      const leftClawArm = new THREE.Group();
      leftClawArm.position.set(-0.54, 1.24, 0.16);
      const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.46, 6, 10), primaryMat);
      lArmMesh.rotation.x = -0.55;
      lArmMesh.position.set(-0.06, -0.18, 0.18);
      leftClawArm.add(lArmMesh);
      bodyGroup.add(leftClawArm);
      parts.rightArm = leftClawArm;
      break;
    }

    // =========================================================================
    // 12. ARMORED SCARAB INSECT (Multi-Jointed Legs, Serrated Mandibles, Iridescent Carapace)
    // =========================================================================
    case 'armored_scarab_insect': {
      const torso = new THREE.Group();
      torso.position.set(0, 0.78, 0);
      const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 16), primaryMat);
      carapace.scale.set(1.06, 0.62, 1.42);
      torso.add(carapace);

      const ridge = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.08, -0.54],
            [0.08, -0.54],
            [0.12, 0.44],
            [0, 0.62],
            [-0.12, 0.44],
          ],
          0.16,
          0.024
        ),
        accentMat
      );
      ridge.rotation.x = Math.PI / 2;
      ridge.position.set(0, 0.36, -0.04);
      torso.add(ridge);

      const bioCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), eyeGlowMat);
      bioCore.position.set(0, 0.36, 0.24);
      torso.add(bioCore);
      parts.energyCoreMesh = bioCore;

      // 6 Multi-Jointed Tapered Insect Legs (3 per side)
      for (const s of [-1, 1]) {
        for (let l = -1; l <= 1; l++) {
          const legCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(s * 0.46, -0.06, l * 0.34),
            new THREE.Vector3(s * 0.78, 0.12, l * 0.44),
            new THREE.Vector3(s * 0.96, -0.42, l * 0.5),
            new THREE.Vector3(s * 0.88, -0.68, l * 0.54),
          ]);
          const legMesh = new THREE.Mesh(
            createTaperedTubeGeometry(legCurve, 12, 0.052, 0.014, 8, { capEnds: true }),
            secondaryMat
          );
          torso.add(legMesh);
        }
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Insect Head + 4 Glowing Compound Eyes + Tapered Serrated Pincer Mandibles
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.86, 0.76);
      const headCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), secondaryMat);
      headGroup.add(headCap);
      for (const s of [-1, 1]) {
        const eyeMain = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 10), eyeGlowMat);
        eyeMain.position.set(s * 0.14, 0.08, 0.18);
        headGroup.add(eyeMain);
        const eyeSub = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeGlowMat);
        eyeSub.position.set(s * 0.22, 0.02, 0.12);
        headGroup.add(eyeSub);

        const pincerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.16, -0.04, 0.14),
          new THREE.Vector3(s * 0.38, -0.05, 0.42),
          new THREE.Vector3(s * 0.14, -0.04, 0.72),
        ]);
        const pincer = new THREE.Mesh(
          createTaperedTubeGeometry(pincerCurve, 14, 0.062, 0.01, 8, { capEnds: true }),
          accentMat
        );
        headGroup.add(pincer);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 0.86;
      break;
    }

    // =========================================================================
    // 13. CRYSTALLINE DRAGON EGG (Pierre Blanche de la Légende — Royal Relic Altar)
    // =========================================================================
    case 'crystalline_dragon_egg': {
      // Stepped Ornate Golden Egyptian Altar Pedestal + 4 Corner Obelisks
      const pedLower = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.18, 8), darkMat);
      pedLower.position.set(0, 0.1, 0);
      bodyGroup.add(pedLower);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.66, 0.22, 8), accentMat);
      pedestal.position.set(0, 0.26, 0);
      bodyGroup.add(pedestal);
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.075, 0.44, 6), accentMat);
        pillar.position.set(Math.cos(a) * 0.56, 0.46, Math.sin(a) * 0.56);
        bodyGroup.add(pillar);
      }

      // Levitating Faceted White-Crystal Dragon Egg Core
      const torso = new THREE.Group();
      torso.position.set(0, 1.28, 0);
      const eggCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 2), primaryMat);
      eggCore.scale.set(0.86, 1.34, 0.86);
      torso.add(eggCore);

      const innerSoul = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), eyeGlowMat);
      innerSoul.scale.set(0.85, 1.35, 0.85);
      torso.add(innerSoul);
      parts.energyCoreMesh = innerSoul;

      // 3 Interlocking Golden Runic Astrolabe Rings Embracing the Egg
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.74 + r * 0.085, 0.026, 10, 36), accentMat);
        ring.rotation.x = (r * Math.PI) / 3;
        ring.rotation.y = (r * Math.PI) / 4;
        torso.add(ring);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      parts.headGroup = torso;
      parts.headBaseY = 1.28;
      break;
    }

    // =========================================================================
    // 14. LUMINOUS TWIN ELVES (Synchronized Dual Elven Warriors)
    // =========================================================================
    case 'luminous_twin_elves': {
      const torso = new THREE.Group();
      torso.position.set(0, 0.04, 0);
      const extraHeads: THREE.Object3D[] = [];

      for (const s of [-1, 1]) {
        const elfGroup = new THREE.Group();
        elfGroup.position.set(s * 0.44, 0, s * 0.08);
        elfGroup.rotation.y = s * -0.18;

        const elfRobePts = [
          new THREE.Vector2(0.32, 0.0),
          new THREE.Vector2(0.24, 0.42),
          new THREE.Vector2(0.16, 0.82),
          new THREE.Vector2(0.22, 1.18),
          new THREE.Vector2(0.14, 1.32),
        ];
        const robe = new THREE.Mesh(
          new THREE.LatheGeometry(elfRobePts, 16),
          s === -1 ? primaryMat : secondaryMat
        );
        elfGroup.add(robe);

        const chestArmor = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.18, 0.16],
              [0.18, 0.16],
              [0.13, -0.16],
              [0, -0.22],
              [-0.13, -0.16],
            ],
            0.06,
            0.015
          ),
          accentMat
        );
        chestArmor.position.set(0, 1.12, 0.14);
        elfGroup.add(chestArmor);

        const elfHead = new THREE.Group();
        elfHead.position.set(0, 1.5, 0.04);
        const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), primaryMat);
        elfHead.add(face);
        const diadem = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.024, 8, 20), accentMat);
        diadem.rotation.x = Math.PI / 2;
        diadem.position.y = 0.065;
        elfHead.add(diadem);
        for (const es of [-1, 1]) {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.2, 6), primaryMat);
          ear.position.set(es * 0.19, 0.02, -0.02);
          ear.rotation.z = es * -1.1;
          elfHead.add(ear);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeGlowMat);
          eye.position.set(es * 0.056, 0.01, 0.138);
          elfHead.add(eye);
        }
        elfGroup.add(elfHead);
        if (s === -1) {
          parts.headGroup = elfHead;
          parts.headBaseY = 1.5;
        } else {
          extraHeads.push(elfHead);
        }

        // Twin Sculpted Elven Crystal Rapiers with Basket Guards
        const bladeGroup = new THREE.Group();
        bladeGroup.position.set(s * 0.28, 1.22, 0.28);
        bladeGroup.rotation.x = 0.42;
        bladeGroup.rotation.z = s * -0.25;
        const blade = new THREE.Mesh(
          createBeveledPlateGeometry(
            [
              [-0.035, 0],
              [0.035, 0],
              [0.025, 0.88],
              [0, 1.06],
              [-0.025, 0.88],
            ],
            0.024,
            0.01
          ),
          eyeGlowMat
        );
        blade.position.y = -0.22;
        bladeGroup.add(blade);
        const rapierGuard = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 16), accentMat);
        rapierGuard.position.y = -0.22;
        bladeGroup.add(rapierGuard);
        elfGroup.add(bladeGroup);

        torso.add(elfGroup);
      }

      parts.extraHeadGroups = extraHeads;
      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      break;
    }
  }

  // =========================================================================
  // UNIVERSAL HD SCULPTURAL UPGRADES (CLEAN — ZERO CLIPPING OR DUPLICATE PARTS):
  // 1. Elemental Orbital Particle Constellation & Boss Secondary Runic Halo
  // 2. Clean single-tail fallback ONLY for beasts without a sculpted tail
  // 3. Bespoke Community FanCard 3D Crowns, Astrolabes & Prismatic Blades
  // 4. Elemental Micro-Particles & Active 3D Hexagonal Solid-Vision Guard Shield
  // =========================================================================
  const isBossTier =
    card.isFanCard ||
    card.isEgyptianGod ||
    (card.level ?? 4) >= 7 ||
    card.category === 'FUSION' ||
    card.category === 'SYNCHRO' ||
    card.category === 'XYZ' ||
    card.category === 'LINK';

  const orbitGroup = new THREE.Group();
  orbitGroup.position.set(0, 1.18, 0);
  const shardCount = isBossTier ? 10 : 6;
  const orbitRadius = isBossTier ? 1.24 : 0.98;
  const shardGeo = new THREE.OctahedronGeometry(isBossTier ? 0.064 : 0.048, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.holoRim),
    emissive: new THREE.Color(palette.glow),
    emissiveIntensity: 1.65,
    metalness: 0.35,
    roughness: 0.15,
    transparent: true,
    opacity: 0.9,
  });
  for (let i = 0; i < shardCount; i++) {
    const angle = (i / shardCount) * Math.PI * 2;
    const shard = new THREE.Mesh(shardGeo, shardMat);
    const tiltY = Math.sin(angle * 2) * 0.36;
    shard.position.set(
      Math.cos(angle) * orbitRadius,
      tiltY,
      Math.sin(angle) * orbitRadius
    );
    shard.scale.set(0.75, 1.55, 0.75);
    shard.rotation.set(angle * 0.5, angle, 0.35);
    orbitGroup.add(shard);
  }
  const orbitTrack = new THREE.Mesh(
    new THREE.TorusGeometry(orbitRadius, 0.011, 6, 42),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.holoRim),
      transparent: true,
      opacity: isBossTier ? 0.44 : 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbitTrack.rotation.x = Math.PI / 2 + 0.22;
  orbitGroup.add(orbitTrack);
  bodyGroup.add(orbitGroup);
  parts.orbitGroup = orbitGroup;

  // Secondary counter-rotating runic halo for Bosses, Gods, Extra Deck & FanCards (skip if morphology already built its own custom divine halo)
  if (isBossTier && !parts.haloRing) {
    const secHalo = new THREE.Group();
    secHalo.position.set(0, 1.54, -0.52);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.022, 8, 36),
      accentMat
    );
    secHalo.add(outerRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.058, 0), eyeGlowMat);
      gem.position.set(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0);
      secHalo.add(gem);
    }
    bodyGroup.add(secHalo);
    parts.secondaryHaloRing = secHalo;
  }

  // Clean single articulated tail ONLY for beasts that did not build their own tail
  if (
    !parts.tailSegments &&
    !parts.tailOrCape &&
    blueprint.morphology === 'primal_fang_beast'
  ) {
    const tailSegments: THREE.Object3D[] = [];
    let parentObj: THREE.Object3D = bodyGroup;
    for (let s = 0; s < 4; s++) {
      const segGroup = new THREE.Group();
      if (s === 0) segGroup.position.set(0, 0.72, -0.34);
      else segGroup.position.set(0, -0.06, -0.24);
      const rTop = Math.max(0.025, 0.1 - s * 0.02);
      const rBot = Math.max(0.015, 0.08 - s * 0.018);
      const segMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, 0.26, 8),
        s === 3 ? accentMat : secondaryMat
      );
      segMesh.rotation.x = Math.PI / 2;
      segMesh.position.z = -0.12;
      segGroup.add(segMesh);
      parentObj.add(segGroup);
      tailSegments.push(segGroup);
      parentObj = segGroup;
    }
    parts.tailSegments = tailSegments;
  }

  // Bespoke Community FanCard 3D Signature Ornaments (Crowns, Chronos Astrolabe, Nemes, Prism Blades)
  if (card.id === 'fan_kuriboh_emperor') {
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 1.56, 0.04);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20), accentMat);
    band.rotation.x = Math.PI / 2;
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), accentMat);
      spike.position.set(Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22);
      crownGroup.add(spike);
    }
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), eyeGlowMat);
    crownGem.position.set(0, 0.12, 0.24);
    crownGroup.add(crownGem);
    bodyGroup.add(crownGroup);
  } else if (card.id === 'fan_chronos_dragon') {
    const astrolabe = new THREE.Group();
    astrolabe.position.set(0, 1.55, -0.36);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.032, 8, 36), accentMat);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.022, 8, 30), accentMat);
    ringB.rotation.x = Math.PI / 3;
    ringB.rotation.y = Math.PI / 4;
    astrolabe.add(ringA, ringB);
    bodyGroup.add(astrolabe);
    parts.haloRing = astrolabe;
  } else if (card.id === 'fan_pharaoh_shadow') {
    const medallion = new THREE.Group();
    medallion.position.set(0, 1.24, 0.42);
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 3), accentMat);
    tri.rotation.x = Math.PI;
    medallion.add(tri);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), eyeGlowMat);
    eye.position.set(0, 0.02, 0.06);
    medallion.add(eye);
    bodyGroup.add(medallion);
  } else if (card.id === 'fan_astral_knight' || card.id === 'fan_cyber_valkyrie') {
    for (const side of [-1, 1]) {
      const prismBlade = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), eyeGlowMat);
      prismBlade.scale.set(0.45, 2.8, 0.32);
      prismBlade.position.set(side * 0.88, 1.48, -0.18);
      prismBlade.rotation.z = side * -0.28;
      bodyGroup.add(prismBlade);
    }
  }

  // Elemental Micro-Particles Floating Around Body (Embers / Frost / Runes / Sparks)
  const floatingParticles: NonNullable<ArticulatedHoloParts['floatingParticles']> = [];
  const particleCount = isBossTier ? 12 : 7;
  const pAttr = card.attribute;
  const pColor =
    pAttr === 'FEU'
      ? '#fb923c'
      : pAttr === 'EAU'
        ? '#38bdf8'
        : pAttr === 'VENT'
          ? '#34d399'
          : pAttr === 'TÉNÈBRES'
            ? '#c084fc'
            : pAttr === 'TERRE'
              ? '#fbbf24'
              : palette.glow;
  const microMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pColor),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const microGeo =
    pAttr === 'EAU'
      ? new THREE.OctahedronGeometry(0.036, 0)
      : pAttr === 'LUMIÈRE' || pAttr === 'DIVIN'
        ? new THREE.RingGeometry(0.022, 0.044, 6)
        : new THREE.TetrahedronGeometry(0.034, 0);

  for (let i = 0; i < particleCount; i++) {
    const mesh = new THREE.Mesh(microGeo, microMat);
    const baseAngle = (i / particleCount) * Math.PI * 2;
    const radius = (isBossTier ? 0.86 : 0.68) + (i % 3) * 0.18;
    const baseY = 0.45 + ((i * 0.37) % 1.45);
    mesh.position.set(Math.cos(baseAngle) * radius, baseY, Math.sin(baseAngle) * radius);
    bodyGroup.add(mesh);
    floatingParticles.push({
      mesh,
      baseAngle,
      radius,
      baseY,
      speed: 0.55 + (i % 4) * 0.24,
      bobAmp: 0.14 + (i % 3) * 0.06,
    });
  }
  parts.floatingParticles = floatingParticles;

  // Active 3D Hexagonal Solid-Vision Defense Buckler (visible in DEF stance & vibrates on GUARD_IMPACT)
  const defenseShield = new THREE.Group();
  defenseShield.position.set(0, 1.12, 0.92);
  defenseShield.visible = false;
  const defenseShieldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#38bdf8'),
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.95,
    metalness: 0.35,
    roughness: 0.16,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hexPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.04, 6), defenseShieldMat);
  hexPlate.rotation.x = Math.PI / 2;
  defenseShield.add(hexPlate);

  const hexRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.69, 0.032, 6, 6),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  defenseShield.add(hexRim);

  const innerRune = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.018, 6, 6),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  innerRune.position.z = 0.03;
  defenseShield.add(innerRune);

  bodyGroup.add(defenseShield);
  parts.defenseShield = defenseShield;
  parts.defenseShieldMat = defenseShieldMat;

  return parts;
}

/**
 * Builds a dedicated collector-grade 3D Hologram Structure on the Spell/Trap zone when a Spell or Trap
 * is face-up or activated (Swords of Revealing Light, Mirror Force dome, Magic Cylinder, Monster Reborn Ankh).
 */
export function buildSpellTrap3DHologramProp(
  card: CardDefinition,
  primaryMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const blueprint = getHoloSculptBlueprint(card);
  const group = new THREE.Group();

  if (blueprint.morphology === 'spell_swords_of_light') {
    const sigilRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.022, 8, 32), primaryMat);
    sigilRing.rotation.x = Math.PI / 2;
    sigilRing.position.y = 0.08;
    group.add(sigilRing);

    const offsets: Array<[number, number, number]> = [
      [-0.28, 0.12, 0.06],
      [0, -0.16, 0],
      [0.28, 0.12, -0.06],
    ];
    for (const [ox, oz, tilt] of offsets) {
      const sword = new THREE.Group();
      sword.position.set(ox, 0.12, oz);
      sword.rotation.z = tilt;
      const bladeGeo = createBeveledPlateGeometry(
        [
          [0, 0],
          [0.082, 0.24],
          [0.068, 1.06],
          [-0.068, 1.06],
          [-0.082, 0.24],
        ],
        0.032,
        0.014
      );
      const blade = new THREE.Mesh(bladeGeo, accentMat);
      sword.add(blade);
      const guardGeo = createBeveledPlateGeometry(
        [
          [-0.22, 0.04],
          [0, -0.02],
          [0.22, 0.04],
          [0.16, -0.04],
          [-0.16, -0.04],
        ],
        0.06,
        0.015
      );
      const guard = new THREE.Mesh(guardGeo, primaryMat);
      guard.position.y = 1.06;
      sword.add(guard);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.22, 8), primaryMat);
      grip.position.y = 1.18;
      sword.add(grip);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), accentMat);
      pommel.position.y = 1.32;
      sword.add(pommel);
      group.add(sword);
    }
  } else if (blueprint.morphology === 'trap_mirror_force_dome') {
    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.56, 2),
      primaryMat
    );
    dome.scale.set(1, 0.62, 1);
    dome.position.y = 0.28;
    group.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.03, 10, 32), accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.16;
    group.add(rim);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const mirrorShard = new THREE.Mesh(
        createBeveledPlateGeometry(
          [
            [-0.08, -0.14],
            [0.08, -0.14],
            [0.11, 0.14],
            [-0.11, 0.14],
          ],
          0.022,
          0.008
        ),
        accentMat
      );
      mirrorShard.position.set(Math.cos(a) * 0.68, 0.42, Math.sin(a) * 0.68);
      mirrorShard.lookAt(0, 0.42, 0);
      group.add(mirrorShard);
    }
  } else if (blueprint.morphology === 'trap_magic_cylinder_turret') {
    for (const s of [-1, 1]) {
      const cylGroup = new THREE.Group();
      cylGroup.position.set(s * 0.24, 0.48, 0);
      cylGroup.rotation.x = 0.34;
      cylGroup.rotation.z = s * -0.12;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.17, 0.78, 18, 1, true),
        primaryMat
      );
      cylGroup.add(barrel);
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 8, 22), accentMat);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = 0.39;
      cylGroup.add(topRim);
      const botRim = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.024, 8, 22), accentMat);
      botRim.rotation.x = Math.PI / 2;
      botRim.position.y = -0.39;
      cylGroup.add(botRim);
      const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat);
      innerCore.position.y = 0.32;
      cylGroup.add(innerCore);
      group.add(cylGroup);
    }
  } else if (blueprint.morphology === 'spell_monster_reborn_ankh') {
    const stemGeo = createBeveledPlateGeometry(
      [
        [-0.075, 0],
        [0.075, 0],
        [0.055, 0.68],
        [-0.055, 0.68],
      ],
      0.068,
      0.02
    );
    const stem = new THREE.Mesh(stemGeo, accentMat);
    stem.position.y = 0.08;
    group.add(stem);
    const crossGeo = createBeveledPlateGeometry(
      [
        [-0.32, 0.055],
        [0.32, 0.055],
        [0.28, -0.055],
        [-0.28, -0.055],
      ],
      0.068,
      0.02
    );
    const crossbar = new THREE.Mesh(crossGeo, accentMat);
    crossbar.position.y = 0.68;
    group.add(crossbar);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.044, 12, 28), accentMat);
    loop.scale.set(0.84, 1.18, 1);
    loop.position.y = 0.94;
    group.add(loop);
    const lotusCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 1), primaryMat);
    lotusCore.position.set(0, 0.68, 0.055);
    group.add(lotusCore);
  } else {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), primaryMat);
    crystal.scale.set(0.82, 1.45, 0.82);
    crystal.position.y = 0.64;
    group.add(crystal);
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 8, 28), accentMat);
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.64;
    group.add(ringOuter);
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 8, 24), primaryMat);
    ringInner.rotation.x = Math.PI / 3;
    ringInner.position.y = 0.64;
    group.add(ringInner);
  }

  return group;
}

/**
 * Continuous 7-state procedural animation driver for bespoke 3D sculpted hologram parts:
 * ENTERING (4 archetype entrances), IDLE (breathing chest, wing flaps, fluid multi-segment tail,
 * rival head-tracking, orbiting elemental crystals), READY_TAUNT, HOVER_OR_INSPECT,
 * 4-phase ATTACK_CHOREOGRAPHY, GUARD_IMPACT (vibrating 3D hexagonal shield), and KO_FALL.
 *
 * Accepts either the full `HoloAnimContext` object or the legacy positional arguments
 * `(parts, blueprint, elapsed, zoneIndex, isAttacking)` for backwards compatibility.
 */
export function animateBespoke3DHologram(
  parts: ArticulatedHoloParts,
  blueprint: HoloSculptBlueprint,
  elapsedOrCtx: number | HoloAnimContext,
  zoneIndex = 0,
  isAttacking = false
): void {
  const ctx: HoloAnimContext =
    typeof elapsedOrCtx === 'number'
      ? {
          elapsed: elapsedOrCtx,
          zoneIndex,
          state: isAttacking ? 'ATTACK_CHOREOGRAPHY' : 'IDLE',
          stateProgress: isAttacking ? 0.52 : 0,
          isAttacking,
        }
      : elapsedOrCtx;

  const targetPose = computeHoloAnimPose(ctx, blueprint);
  const elapsed = ctx.elapsed;
  const rawDt =
    ctx.dt !== undefined
      ? ctx.dt
      : parts.lastAnimElapsed !== undefined
        ? elapsed - parts.lastAnimElapsed
        : 0.016;
  const dt = Math.max(0.001, Math.min(0.08, rawDt));
  parts.lastAnimElapsed = elapsed;

  // Smooth organic 0.35s pose transition with soft inertia on hover/inspect/idle/defense/taunt!
  // Time-keyframed combat/entrance/KO curves track tightly (0.12s) while still blending cleanly without snaps.
  const isKeyframedBurst =
    ctx.state === 'ENTERING' ||
    ctx.state === 'ATTACK_CHOREOGRAPHY' ||
    ctx.state === 'GUARD_IMPACT' ||
    ctx.state === 'KO_FALL';
  const transitionSeconds = isKeyframedBurst ? 0.11 : 0.35;

  const pose = parts.smoothedPose
    ? blendHoloPose(parts.smoothedPose, targetPose, dt, transitionSeconds)
    : { ...targetPose };
  parts.smoothedPose = pose;

  // Continuous integrated phase/angle accumulators — ZERO teleportation on hover speed changes!
  parts.orbitAngle = (parts.orbitAngle ?? ctx.zoneIndex * 0.7) + dt * 0.95 * pose.orbitSpeed;
  parts.haloAngle = (parts.haloAngle ?? ctx.zoneIndex * 0.5) + dt * 0.9 * pose.orbitSpeed;
  parts.tailPhase =
    (parts.tailPhase ?? ctx.zoneIndex * 1.1) + dt * blueprint.breathingRate * pose.tailWaveFreq;
  const phase = parts.tailPhase;

  // Apply root bodyGroup entrance, lean, and KO collapse cleanly without touching base facing angle
  if (parts.bodyGroup) {
    const baseRotY = parts.bodyBaseRotY ?? parts.bodyGroup.rotation.y;
    parts.bodyGroup.position.y = 0.18 + pose.entranceY + pose.koSinkY;
    parts.bodyGroup.rotation.y = baseRotY + pose.entranceSpinY;
    parts.bodyGroup.rotation.x = pose.torsoLeanX + pose.koTiltX;
  }

  if (parts.torsoMesh) {
    const s = pose.torsoBreathScale;
    parts.torsoMesh.scale.set(s, 1 + (s - 1) * 0.8, s);
  }

  if (parts.energyCoreMesh) {
    const corePulse = 1 + Math.sin(elapsed * 4.5 + ctx.zoneIndex) * 0.14 + pose.chargeGlow * 0.35;
    parts.energyCoreMesh.scale.set(0.85 * corePulse, 1.15 * corePulse, 0.65 * corePulse);
    parts.energyCoreMesh.rotation.y = parts.orbitAngle * 1.4;
  }

  if (parts.headGroup && parts.headBaseY !== undefined) {
    parts.headGroup.position.y = parts.headBaseY + (pose.torsoBreathScale - 1) * 1.1;
    parts.headGroup.rotation.x = pose.headPitch;
    parts.headGroup.rotation.y = pose.headYaw;
  }

  if (parts.extraHeadGroups) {
    parts.extraHeadGroups.forEach((h, idx) => {
      const altPhase = phase + (idx === 0 ? 1.3 : 2.6);
      h.rotation.x = pose.headPitch * 0.85 + Math.sin(altPhase) * 0.08;
      h.rotation.y = pose.headYaw * 0.7 + Math.cos(altPhase * 0.65) * 0.12;
      h.rotation.z = Math.cos(altPhase * 0.7) * 0.06;
    });
  }

  if (parts.jawMesh) {
    parts.jawMesh.rotation.x = pose.jawOpen;
  }
  if (parts.extraJaws) {
    parts.extraJaws.forEach((j, idx) => {
      const altBreath = Math.sin(phase + (idx + 1) * 1.4);
      j.rotation.x = pose.jawOpen * 0.85 + Math.max(0, altBreath) * 0.12;
    });
  }

  if (parts.leftWing) {
    parts.leftWing.rotation.y = -pose.wingBaseY + pose.wingFlapAngle;
    parts.leftWing.rotation.z = pose.wingFlapAngle * 0.38;
  }

  if (parts.rightWing) {
    parts.rightWing.rotation.y = pose.wingBaseY - pose.wingFlapAngle;
    parts.rightWing.rotation.z = -pose.wingFlapAngle * 0.38;
  }

  if (parts.leftWingOuter) {
    parts.leftWingOuter.rotation.y = pose.wingOuterLagAngle;
  }

  if (parts.rightWingOuter) {
    parts.rightWingOuter.rotation.y = -pose.wingOuterLagAngle;
  }

  if (parts.leftArm) {
    parts.leftArm.rotation.x = -pose.armRaiseX;
  }

  if (parts.rightArm) {
    parts.rightArm.rotation.x = -pose.armRaiseX * 0.92;
  }

  if (parts.weaponGroup) {
    parts.weaponGroup.rotation.z = pose.weaponSwingZ;
    parts.weaponGroup.rotation.x = pose.weaponSwingX;
  }

  if (parts.tailOrCape) {
    parts.tailOrCape.rotation.y = Math.sin(phase * 0.85) * pose.tailWaveAmp;
    parts.tailOrCape.rotation.x = Math.cos(phase * 0.65) * (pose.tailWaveAmp * 0.45);
  }

  if (parts.tailSegments && parts.tailSegments.length > 0) {
    for (let i = 0; i < parts.tailSegments.length; i++) {
      const seg = parts.tailSegments[i];
      const wavePhase = phase * 1.15 - i * 0.72;
      seg.rotation.y = Math.sin(wavePhase) * pose.tailWaveAmp * (0.85 + i * 0.25);
      seg.rotation.x = Math.cos(wavePhase * 0.7) * pose.tailWaveAmp * 0.3;
    }
  }

  if (parts.capeSegments && parts.capeSegments.length > 0) {
    for (let i = 0; i < parts.capeSegments.length; i++) {
      const seg = parts.capeSegments[i];
      const wavePhase = phase * 0.95 - i * 0.68;
      seg.rotation.x = 0.14 + Math.sin(wavePhase) * pose.tailWaveAmp * (0.9 + i * 0.22);
      seg.rotation.z = Math.cos(wavePhase * 0.7) * pose.tailWaveAmp * 0.24;
    }
  }

  if (parts.floatingParticles && parts.floatingParticles.length > 0) {
    for (let i = 0; i < parts.floatingParticles.length; i++) {
      const fp = parts.floatingParticles[i];
      const angle = fp.baseAngle + parts.orbitAngle * fp.speed * 0.65;
      const r = fp.radius * (1 + pose.hoverGridIntensity * 0.12);
      fp.mesh.position.set(
        Math.cos(angle) * r,
        fp.baseY + Math.sin(elapsed * 2.4 * fp.speed + i) * fp.bobAmp,
        Math.sin(angle) * r
      );
      fp.mesh.rotation.y = angle * 1.6;
      fp.mesh.rotation.x = elapsed * 1.4 + i;
    }
  }

  if (parts.haloRing) {
    parts.haloRing.rotation.z = parts.haloAngle;
  }

  if (parts.secondaryHaloRing) {
    parts.secondaryHaloRing.rotation.z = -parts.haloAngle * 0.72;
    parts.secondaryHaloRing.rotation.y = Math.sin(parts.haloAngle * 0.85) * 0.24;
  }

  if (parts.orbitGroup) {
    parts.orbitGroup.rotation.y = parts.orbitAngle;
    parts.orbitGroup.position.y = 1.18 + Math.sin(phase * 0.9) * 0.08;
  }

  if (parts.defenseShield) {
    parts.defenseShield.visible = pose.shieldVisible;
    if (pose.shieldVisible) {
      const vib = pose.shieldVibrate;
      parts.defenseShield.position.set(
        Math.sin(elapsed * 78) * vib * 0.14,
        1.12 + Math.cos(elapsed * 64) * vib * 0.09,
        0.92 - vib * 0.12
      );
      parts.defenseShield.rotation.z = parts.haloAngle * 0.62 + vib * 0.6;
      const pulseScale = pose.shieldScale * (1 + Math.sin(elapsed * 4.2) * 0.03 + vib * 0.16);
      parts.defenseShield.scale.setScalar(Math.max(0.01, pulseScale));
      if (parts.defenseShieldMat) {
        parts.defenseShieldMat.emissiveIntensity = 0.95 + vib * 2.4;
        parts.defenseShieldMat.opacity = pose.shieldScale * (0.42 + vib * 0.36);
      }
    }
  }

  if (parts.eyeMaterial) {
    parts.eyeMaterial.emissiveIntensity = pose.eyeEmissive;
  }

  parts.uniforms.uHoloRimIntensity.value = pose.rimIntensity;
  parts.uniforms.uHoloCharge.value = pose.chargeGlow;
  parts.uniforms.uHoloHoverGrid.value = pose.hoverGridIntensity;
  parts.uniforms.uHoloDeathCrack.value = pose.deathCrackIntensity;
  if (pose.glitchSpike > 0) {
    parts.uniforms.uHoloGlitch.value = Math.max(parts.uniforms.uHoloGlitch.value, pose.glitchSpike);
  }

  if (parts.clockHands && parts.clockHands.length >= 2) {
    parts.clockHands[0].rotation.z = -parts.haloAngle * 1.5;
    parts.clockHands[1].rotation.z = -parts.haloAngle * 0.38;
  }
}
