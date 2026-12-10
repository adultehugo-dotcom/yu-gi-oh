import * as THREE from 'three';
import { CardDefinition } from './types';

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

export interface SolidVisionUniforms {
  uHoloTime: { value: number };
  uHoloRimColor: { value: THREE.Color };
  uHoloRimIntensity: { value: number };
  uHoloGlitch: { value: number };
  uHoloCharge: { value: number };
  uHoloHoverGrid: { value: number };
  uHoloDeathCrack: { value: number };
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

type SurfaceTextureKind = 'scales' | 'armor' | 'fur' | 'runeCloth' | 'crystal';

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

interface CachedSurfaceMaps {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

let cachedSurfaceMapBank: Record<SurfaceTextureKind, CachedSurfaceMaps> | null = null;

/**
 * Generates and caches high-definition procedural PBR bump + roughness CanvasTextures
 * for dragon scales, engraved armor, dense fur, arcane rune cloth, and faceted crystal.
 * Safe in headless Node (returns null when document is unavailable).
 */
function getProceduralHoloTextures(kind: SurfaceTextureKind): CachedSurfaceMaps | null {
  if (typeof document === 'undefined') return null;
  if (!cachedSurfaceMapBank) {
    const buildMapPair = (
      draw: (bCtx: CanvasRenderingContext2D, rCtx: CanvasRenderingContext2D, size: number) => void,
      repeat = 2
    ): CachedSurfaceMaps => {
      const size = 512;
      const bCanvas = document.createElement('canvas');
      bCanvas.width = size;
      bCanvas.height = size;
      const bCtx = bCanvas.getContext('2d')!;

      const rCanvas = document.createElement('canvas');
      rCanvas.width = size;
      rCanvas.height = size;
      const rCtx = rCanvas.getContext('2d')!;

      draw(bCtx, rCtx, size);

      const bump = new THREE.CanvasTexture(bCanvas);
      bump.wrapS = THREE.RepeatWrapping;
      bump.wrapT = THREE.RepeatWrapping;
      bump.repeat.set(repeat, repeat);

      const roughness = new THREE.CanvasTexture(rCanvas);
      roughness.wrapS = THREE.RepeatWrapping;
      roughness.wrapT = THREE.RepeatWrapping;
      roughness.repeat.set(repeat, repeat);
      return { bump, roughness };
    };

    cachedSurfaceMapBank = {
      scales: buildMapPair((bCtx, rCtx, s) => {
        bCtx.fillStyle = '#2c2c2c';
        bCtx.fillRect(0, 0, s, s);
        rCtx.fillStyle = '#929292';
        rCtx.fillRect(0, 0, s, s);
        const step = 44;
        for (let row = -1; row <= s / step + 2; row++) {
          for (let col = -1; col <= s / step + 1; col++) {
            const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
            const cy = row * (step * 0.72);
            const g = bCtx.createRadialGradient(cx, cy - 6, 2, cx, cy, step * 0.6);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.55, '#a8a8a8');
            g.addColorStop(0.84, '#444444');
            g.addColorStop(1, '#141414');
            bCtx.fillStyle = g;
            bCtx.beginPath();
            bCtx.arc(cx, cy, step * 0.56, 0, Math.PI * 2);
            bCtx.fill();
            // Central raised scale keel ridge
            bCtx.strokeStyle = 'rgba(255,255,255,0.45)';
            bCtx.lineWidth = 2;
            bCtx.beginPath();
            bCtx.moveTo(cx, cy - step * 0.34);
            bCtx.lineTo(cx, cy + step * 0.34);
            bCtx.stroke();

            rCtx.strokeStyle = '#363636';
            rCtx.lineWidth = 2;
            rCtx.beginPath();
            rCtx.arc(cx, cy, step * 0.48, 0.15, Math.PI - 0.15);
            rCtx.stroke();
          }
        }
      }, 3),
      armor: buildMapPair((bCtx, rCtx, s) => {
        bCtx.fillStyle = '#a0a0a0';
        bCtx.fillRect(0, 0, s, s);
        rCtx.fillStyle = '#525252';
        rCtx.fillRect(0, 0, s, s);
        // Fine brushed titanium lines
        for (let i = 0; i < 160; i++) {
          const y = (i / 160) * s;
          bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
          bCtx.fillRect(0, y, s, 1);
        }
        // Geometric engraved Egyptian / KaibaCorp armor plate seams & rivets
        bCtx.strokeStyle = '#202020';
        bCtx.lineWidth = 4;
        bCtx.strokeRect(10, 10, s - 20, s - 20);
        bCtx.beginPath();
        bCtx.moveTo(0, s * 0.5);
        bCtx.lineTo(s, s * 0.5);
        bCtx.moveTo(s * 0.5, 0);
        bCtx.lineTo(s * 0.5, s);
        bCtx.stroke();
        bCtx.strokeStyle = '#e5e5e5';
        bCtx.lineWidth = 1.5;
        bCtx.strokeRect(14, 14, s - 28, s - 28);
        rCtx.strokeStyle = '#b8b8b8';
        rCtx.lineWidth = 4;
        rCtx.strokeRect(10, 10, s - 20, s - 20);
      }, 2),
      fur: buildMapPair((bCtx, rCtx, s) => {
        bCtx.fillStyle = '#484848';
        bCtx.fillRect(0, 0, s, s);
        rCtx.fillStyle = '#d4d4d4';
        rCtx.fillRect(0, 0, s, s);
        for (let i = 0; i < 420; i++) {
          const x = ((i * 53) % s);
          const y = ((i * 97) % s);
          const len = 10 + (i % 14);
          bCtx.strokeStyle = i % 3 === 0 ? '#dcdcdc' : '#7a7a7a';
          bCtx.lineWidth = 1.8;
          bCtx.beginPath();
          bCtx.moveTo(x, y);
          bCtx.lineTo(x + ((i % 7) - 3), y + len);
          bCtx.stroke();
        }
      }, 3),
      runeCloth: buildMapPair((bCtx, rCtx, s) => {
        bCtx.fillStyle = '#686868';
        bCtx.fillRect(0, 0, s, s);
        rCtx.fillStyle = '#b5b5b5';
        rCtx.fillRect(0, 0, s, s);
        // Fine diagonal weave + arcane glyph lines
        bCtx.strokeStyle = '#929292';
        bCtx.lineWidth = 1;
        for (let i = 0; i < s; i += 8) {
          bCtx.beginPath();
          bCtx.moveTo(i, 0);
          bCtx.lineTo(i, s);
          bCtx.moveTo(0, i);
          bCtx.lineTo(s, i);
          bCtx.stroke();
        }
        bCtx.strokeStyle = '#ececec';
        bCtx.lineWidth = 2.5;
        bCtx.beginPath();
        bCtx.arc(s * 0.5, s * 0.5, s * 0.34, 0, Math.PI * 2);
        bCtx.stroke();
        rCtx.strokeStyle = '#404040';
        rCtx.lineWidth = 3;
        rCtx.beginPath();
        rCtx.arc(s * 0.5, s * 0.5, s * 0.34, 0, Math.PI * 2);
        rCtx.stroke();
      }, 2),
      crystal: buildMapPair((bCtx, rCtx, s) => {
        bCtx.fillStyle = '#888888';
        bCtx.fillRect(0, 0, s, s);
        rCtx.fillStyle = '#323232';
        rCtx.fillRect(0, 0, s, s);
        const pts = [
          [0, 0, 128, 86, 64, 160],
          [128, 86, 256, 0, 210, 148],
          [64, 160, 128, 86, 210, 148],
          [0, 256, 64, 160, 142, 256],
          [142, 256, 210, 148, 256, 256],
        ];
        pts.forEach((p, idx) => {
          bCtx.fillStyle = idx % 2 === 0 ? '#dcdcdc' : '#525252';
          bCtx.beginPath();
          bCtx.moveTo(p[0], p[1]);
          bCtx.lineTo(p[2], p[3]);
          bCtx.lineTo(p[4], p[5]);
          bCtx.closePath();
          bCtx.fill();
        });
      }, 2),
    };
  }
  return cachedSurfaceMapBank[kind];
}

function inferSurfaceKind(blueprint: HoloSculptBlueprint, palette: MonsterPalette): SurfaceTextureKind {
  if (palette.surfaceKind) return palette.surfaceKind;
  switch (blueprint.morphology) {
    case 'serpentine_sky_dragon':
    case 'twin_wing_lightning_dragon':
    case 'three_headed_ultimate_dragon':
    case 'crimson_inferno_dragon':
    case 'solar_phoenix_god':
      return 'scales';
    case 'fluffy_kuriboh':
    case 'primal_fang_beast':
      return 'fur';
    case 'arcane_dark_magician':
    case 'fiend_archdemon':
      return 'runeCloth';
    default:
      return 'armor';
  }
}

/**
 * Creates a Solid-Vision HD PBR Material with real 3D lighting, procedural bump/roughness detail,
 * depthWrite=true sculptural solidity, AND an injected KaibaCorp Holographic Fresnel Rim + Fine Scanlines + Charge Glow.
 */
function createSolidVisionPbrMaterial(
  colorHex: string,
  uniforms: SolidVisionUniforms,
  opts: {
    metalness?: number;
    roughness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    depthWrite?: boolean;
    surfaceKind?: SurfaceTextureKind;
    bumpScale?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const maps = opts.surfaceKind ? getProceduralHoloTextures(opts.surfaceKind) : null;
  const isGlossy = opts.surfaceKind === 'scales' || opts.surfaceKind === 'crystal' || opts.surfaceKind === 'armor';
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: opts.metalness ?? 0.45,
    roughness: opts.roughness ?? 0.35,
    clearcoat: isGlossy ? 0.55 : 0.08,
    clearcoatRoughness: opts.surfaceKind === 'crystal' ? 0.12 : 0.24,
    sheen: opts.surfaceKind === 'runeCloth' || opts.surfaceKind === 'fur' ? 0.45 : 0,
    sheenRoughness: 0.55,
    emissive: new THREE.Color(opts.emissive ?? colorHex),
    emissiveIntensity: opts.emissiveIntensity ?? 0.08,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    bumpMap: maps?.bump ?? null,
    bumpScale: maps ? (opts.bumpScale ?? 0.055) : 0,
    roughnessMap: maps?.roughness ?? null,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTime = uniforms.uHoloTime;
    shader.uniforms.uHoloRimColor = uniforms.uHoloRimColor;
    shader.uniforms.uHoloRimIntensity = uniforms.uHoloRimIntensity;
    shader.uniforms.uHoloGlitch = uniforms.uHoloGlitch;
    shader.uniforms.uHoloCharge = uniforms.uHoloCharge;
    shader.uniforms.uHoloHoverGrid = uniforms.uHoloHoverGrid;
    shader.uniforms.uHoloDeathCrack = uniforms.uHoloDeathCrack;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform float uHoloGlitch;
        varying vec3 vHoloWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (uHoloGlitch > 0.01) {
          float gSlice = sin(transformed.y * 32.0 + uHoloTime * 28.0) * step(0.55, fract(uHoloTime * 4.5));
          transformed.x += gSlice * 0.095 * uHoloGlitch;
        }`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vHoloWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform vec3 uHoloRimColor;
        uniform float uHoloRimIntensity;
        uniform float uHoloGlitch;
        uniform float uHoloCharge;
        uniform float uHoloHoverGrid;
        uniform float uHoloDeathCrack;
        varying vec3 vHoloWorldPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float holoNdv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        // Sharp anime contour rim + smooth fresnel aura
        float holoFresnel = pow(1.0 - holoNdv, 2.8) + smoothstep(0.68, 0.92, 1.0 - holoNdv) * 0.35;
        float holoScan = 0.91 + 0.09 * sin(vHoloWorldPos.y * 74.0 - uHoloTime * 8.4);
        float holoSweep = smoothstep(0.92, 1.0, sin(vHoloWorldPos.y * 3.9 - uHoloTime * 2.8));
        // Subtle Solid-Vision hover hex/diagonal hologram grid that fades in smoothly over 0.35s
        float g1 = abs(fract((vHoloWorldPos.x + vHoloWorldPos.z) * 7.5 + vHoloWorldPos.y * 5.2) - 0.5);
        float g2 = abs(fract((vHoloWorldPos.x - vHoloWorldPos.z) * 7.5 - vHoloWorldPos.y * 5.2) - 0.5);
        float hoverGridLine = (1.0 - smoothstep(0.0, 0.055, min(g1, g2))) * uHoloHoverGrid;
        // Luminous incandescent death fracture cracks during KO_FALL before shattering!
        float crackWave = abs(sin(vHoloWorldPos.x * 16.0 + sin(vHoloWorldPos.y * 12.0)) * cos(vHoloWorldPos.z * 16.0 - vHoloWorldPos.y * 9.0));
        float deathCrack = (1.0 - smoothstep(0.0, 0.11 + uHoloDeathCrack * 0.14, crackWave)) * uHoloDeathCrack;
        vec3 holoRimCol = mix(uHoloRimColor, vec3(1.0, 0.24, 0.36), clamp(uHoloGlitch * 0.85, 0.0, 0.85));
        float chargeBoost = 1.0 + uHoloCharge * 0.78;
        totalEmissiveRadiance += holoRimCol * (holoFresnel * uHoloRimIntensity * 0.46 * chargeBoost + holoSweep * (0.14 + uHoloCharge * 0.18) + hoverGridLine * 0.42 + uHoloGlitch * 0.38);
        totalEmissiveRadiance += vec3(1.0, 0.86, 0.48) * (deathCrack * 2.2);
        diffuseColor.rgb *= holoScan;`
      );
  };
  mat.customProgramCacheKey = () => `solid_vision_pbr_holo_v5_${opts.surfaceKind ?? 'plain'}`;
  return mat;
}

/**
 * Helper: Builds a sculpted articulated dragon wing with wing-arm bones, 4 finger ribs,
 * claw tip, and translucent glowing beveled wing membrane.
 */
function buildArticulatedDragonWing(
  span: number,
  height: number,
  boneMat: THREE.Material,
  membraneMat: THREE.Material,
  clawMat: THREE.Material,
  feathered = false
): THREE.Group {
  const wing = new THREE.Group();

  // Wing leading arm bone (shoulder -> elbow -> tip)
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(span * 0.46, height * 0.62, -0.06),
    new THREE.Vector3(span, height * 0.95, -0.14),
  ]);
  const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.052, 6, false), boneMat);
  wing.add(armMesh);

  // Articulated wing elbow joint sphere + curved dual thumb talons
  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), boneMat);
  elbowJoint.position.set(span * 0.46, height * 0.62, -0.06);
  wing.add(elbowJoint);

  const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.24, 5), clawMat);
  thumbClaw.position.set(span * 0.46, height * 0.72, 0.02);
  thumbClaw.rotation.z = -0.35;
  wing.add(thumbClaw);

  const wingTipSpur = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 5), clawMat);
  wingTipSpur.position.set(span * 1.02, height * 0.98, -0.14);
  wingTipSpur.rotation.z = -0.78;
  wing.add(wingTipSpur);

  // Radiating jointed wing-finger phalanges + terminal claws
  const ribTargets = [
    new THREE.Vector3(span * 0.94, height * 0.34, -0.12),
    new THREE.Vector3(span * 0.72, -height * 0.08, -0.08),
    new THREE.Vector3(span * 0.44, -height * 0.28, -0.05),
    new THREE.Vector3(span * 0.22, -height * 0.26, -0.03),
  ];
  const elbow = new THREE.Vector3(span * 0.46, height * 0.58, -0.06);
  for (const target of ribTargets) {
    const mid = elbow.clone().lerp(target, 0.54);
    mid.z += 0.03;
    const ribCurve = new THREE.CatmullRomCurve3([elbow, mid, target]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 8, 0.025, 6, false), boneMat);
    wing.add(rib);

    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), clawMat);
    knuckle.position.copy(mid);
    wing.add(knuckle);

    const tipClaw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 4), clawMat);
    tipClaw.position.copy(target);
    tipClaw.rotation.z = -1.1;
    wing.add(tipClaw);
  }

  // Sculpted beveled wing membrane (plus tiered individual sculpted 3D plumes when feathered!)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(span * 0.46, height * 0.62);
  shape.lineTo(span, height * 0.95);
  if (feathered) {
    shape.lineTo(span * 0.94, height * 0.52);
    shape.lineTo(span * 0.78, height * 0.42);
    shape.lineTo(span * 0.82, height * 0.14);
    shape.lineTo(span * 0.62, height * 0.06);
    shape.lineTo(span * 0.56, -height * 0.2);
    shape.lineTo(span * 0.28, -height * 0.28);
  } else {
    shape.quadraticCurveTo(span * 0.84, height * 0.56, span * 0.92, height * 0.34);
    shape.quadraticCurveTo(span * 0.72, height * 0.16, span * 0.68, -height * 0.08);
    shape.quadraticCurveTo(span * 0.48, -height * 0.1, span * 0.38, -height * 0.3);
    shape.quadraticCurveTo(span * 0.18, -height * 0.12, 0, -height * 0.22);
  }
  shape.closePath();

  const memGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  const memMesh = new THREE.Mesh(memGeo, membraneMat);
  memMesh.position.z = -0.09;
  wing.add(memMesh);

  if (feathered) {
    // 2-tier overlapping sculpted 3D flight feathers fanning outward
    for (let f = 0; f < 7; f++) {
      const t = f / 6;
      const fx = span * (0.24 + t * 0.72);
      const fy = height * (-0.18 + t * 0.86);
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.058, 0.36 + t * 0.16, 4),
        f % 2 === 0 ? clawMat : membraneMat
      );
      plume.scale.set(1.2, 1, 0.32);
      plume.position.set(fx, fy - 0.12, -0.06);
      plume.rotation.z = -0.55 - t * 0.52;
      wing.add(plume);
    }
  }

  return wing;
}

/**
 * Helper: Builds a sculpted, menacing 3D Dragon Head facing +Z with cranium, angular snout,
 * multi-vertebrae segmented neck collar, blazing eyes, articulated lower jaw with 6 fangs & energy core, and twin horns.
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

  // Segmented armored neck collar vertebrae directly behind cranium
  for (let v = 0; v < 2; v++) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 + v * 0.02, 0.16 + v * 0.02, 0.14, 7),
      v === 0 ? secondaryMat : primaryMat
    );
    collar.rotation.x = Math.PI * 0.44;
    collar.position.set(0, -0.02 - v * 0.04, -0.22 - v * 0.14);
    head.add(collar);
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 4), hornMat);
    spine.position.set(0, 0.14 - v * 0.02, -0.22 - v * 0.14);
    spine.rotation.x = -0.52;
    head.add(spine);
  }

  // Sculpted Cranium + Armored Brow Ridge Plates
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.38), primaryMat);
  skull.position.set(0, 0.04, 0);
  head.add(skull);

  const browPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.26), secondaryMat);
  browPlate.position.set(0, 0.14, 0.09);
  browPlate.rotation.x = 0.18;
  head.add(browPlate);

  // Tapered upper snout pointing +Z + upper jaw fangs
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.48, 5), primaryMat);
  snout.rotation.x = Math.PI * 0.5;
  snout.rotation.y = Math.PI * 0.2;
  snout.position.set(0, 0.03, 0.36);
  head.add(snout);

  for (const s of [-1, 1]) {
    for (const zOff of [0.24, 0.38]) {
      const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 4), hornMat);
      upperFang.rotation.x = Math.PI;
      upperFang.position.set(s * (zOff > 0.3 ? 0.065 : 0.1), -0.06, zOff);
      head.add(upperFang);
    }
  }

  // Nose ridge crest + forehead runic gem
  const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 4), hornMat);
  noseHorn.position.set(0, 0.16, 0.38);
  noseHorn.rotation.x = -0.45;
  head.add(noseHorn);

  const browGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), eyeMat);
  browGem.position.set(0, 0.17, 0.16);
  head.add(browGem);

  // Blazing glowing dragon eyes (slanted fierce brow + dark sockets!)
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), eyeMat);
    eye.scale.set(0.75, 0.65, 1.38);
    eye.position.set(s * 0.145, 0.08, 0.15);
    head.add(eye);

    // Swept-back twin dragon crest horns + secondary temporal spike
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.12, 0.12, -0.06),
      new THREE.Vector3(s * 0.23, 0.26, -0.28),
      new THREE.Vector3(s * 0.3, 0.38, -0.58),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 9, 0.044, 6, false), hornMat);
    head.add(horn);

    const sideHorn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.24, 5), hornMat);
    sideHorn.position.set(s * 0.2, 0.06, -0.18);
    sideHorn.rotation.x = -Math.PI * 0.4;
    sideHorn.rotation.z = s * -0.55;
    head.add(sideHorn);

    // Lower cheek fin
    const cheekFin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 4), secondaryMat);
    cheekFin.position.set(s * 0.17, -0.04, -0.14);
    cheekFin.rotation.x = -Math.PI * 0.42;
    cheekFin.rotation.z = s * -0.35;
    head.add(cheekFin);
  }

  // Articulated Hinged Lower Jaw + 4 White Fangs + Inner Throat Glow Core
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.06, 0.08);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.44), secondaryMat);
  jawMesh.position.set(0, -0.03, 0.2);
  jawGroup.add(jawMesh);

  const throatCore = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), eyeMat);
  throatCore.position.set(0, 0.01, 0.16);
  jawGroup.add(throatCore);

  for (const s of [-1, 1]) {
    for (const zOff of [0.22, 0.35]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 4), hornMat);
      fang.position.set(s * (zOff > 0.3 ? 0.075 : 0.095), 0.05, zOff);
      jawGroup.add(fang);
    }
  }

  if (doubleJaw) {
    // Slifer's iconic second thunder mouth underneath!
    const lowerThunderJaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.38), primaryMat);
    lowerThunderJaw.position.set(0, -0.19, 0.16);
    lowerThunderJaw.rotation.x = 0.25;
    jawGroup.add(lowerThunderJaw);

    const thunderCore = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 8), eyeMat);
    thunderCore.position.set(0, -0.11, 0.22);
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
    metalness: 0.88,
    roughness: 0.2,
    emissive: palette.accent,
    emissiveIntensity: 0.14,
    surfaceKind: 'crystal',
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
      const dScale = isBaby ? 0.78 : isThreeHeaded ? 1.1 : 1.0;

      const dragonRoot = new THREE.Group();
      dragonRoot.scale.setScalar(dScale);
      bodyGroup.add(dragonRoot);

      // Sculpted Muscular Bipedal Dragon Torso via LatheGeometry
      const torsoProfile = [
        new THREE.Vector2(0.02, -0.45),
        new THREE.Vector2(0.28, -0.35),
        new THREE.Vector2(0.38, -0.05),
        new THREE.Vector2(0.46, 0.28),
        new THREE.Vector2(0.34, 0.52),
        new THREE.Vector2(0.16, 0.62),
      ];
      const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 12), primaryMat);
      torso.position.set(0, 0.92, -0.04);
      torso.scale.set(1.0, 1.0, 1.18);
      dragonRoot.add(torso);
      parts.torsoMesh = torso;

      // Glowing Chest Keel / Reactor Crest
      const chestPlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), eyeGlowMat);
      chestPlate.scale.set(0.85, 1.3, 0.5);
      chestPlate.position.set(0, 1.08, 0.36);
      dragonRoot.add(chestPlate);

      // Muscular Hind Legs + 3-Toed Dragon Talons
      for (const s of [-1, 1]) {
        const legGroup = new THREE.Group();
        const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 5, 8), primaryMat);
        thigh.position.set(s * 0.34, 0.62, -0.02);
        thigh.rotation.z = s * -0.18;
        thigh.rotation.x = 0.28;
        legGroup.add(thigh);

        const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 4, 8), secondaryMat);
        shin.position.set(s * 0.38, 0.28, 0.08);
        shin.rotation.x = -0.22;
        legGroup.add(shin);

        for (let t = -1; t <= 1; t++) {
          const talon = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), accentMat);
          talon.position.set(s * 0.38 + t * 0.075, 0.06, 0.22);
          talon.rotation.x = Math.PI * 0.45;
          legGroup.add(talon);
        }
        dragonRoot.add(legGroup);

        // Clawed Forearms
        const foreArm = new THREE.Group();
        foreArm.position.set(s * 0.4, 1.05, 0.22);
        const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.32, 4, 6), secondaryMat);
        armMesh.rotation.x = 0.72;
        armMesh.rotation.z = s * -0.35;
        foreArm.add(armMesh);
        const handClaw = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), accentMat);
        handClaw.position.set(s * 0.1, -0.14, 0.22);
        handClaw.rotation.x = Math.PI * 0.5;
        foreArm.add(handClaw);
        dragonRoot.add(foreArm);
        if (s === 1) parts.leftArm = foreArm;
        else parts.rightArm = foreArm;
      }

      // Sweeping S-Curved Armored Dragon Tail + Spade Tail-Blade
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.62, -0.22),
        new THREE.Vector3(0.22, 0.38, -0.78),
        new THREE.Vector3(-0.18, 0.56, -1.28),
        new THREE.Vector3(0.08, 0.92, -1.58),
      ]);
      const tailGroup = new THREE.Group();
      const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.095, 7, false), primaryMat);
      tailGroup.add(tailTube);
      const tailFin = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accentMat);
      tailFin.scale.set(0.4, 1.25, 1.45);
      tailFin.position.set(0.08, 0.95, -1.64);
      tailGroup.add(tailFin);
      dragonRoot.add(tailGroup);
      parts.tailOrCape = tailGroup;

      // 1 or 3 Long Curved Articulated Necks + Full Sculpted Dragon Heads!
      const neckSpecs = isThreeHeaded
        ? [
            { xTip: -0.68, yTip: 2.02, zTip: 0.46, yaw: -0.34, hScale: 0.88 },
            { xTip: 0.0, yTip: 2.34, zTip: 0.54, yaw: 0.0, hScale: 1.02 },
            { xTip: 0.68, yTip: 2.02, zTip: 0.46, yaw: 0.34, hScale: 0.88 },
          ]
        : [{ xTip: 0.0, yTip: 2.18, zTip: 0.46, yaw: 0.0, hScale: 1.05 }];

      const extraHeads: THREE.Object3D[] = [];
      const extraJaws: THREE.Object3D[] = [];

      neckSpecs.forEach((ns, idx) => {
        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ns.xTip * 0.24, 1.34, 0.04),
          new THREE.Vector3(ns.xTip * 0.72, 1.72, -0.06),
          new THREE.Vector3(ns.xTip * 0.96, ns.yTip - 0.14, ns.zTip * 0.52),
          new THREE.Vector3(ns.xTip, ns.yTip, ns.zTip),
        ]);
        const neckTube = new THREE.Mesh(
          new THREE.TubeGeometry(neckCurve, 14, isThreeHeaded ? 0.092 : 0.115, 7, false),
          primaryMat
        );
        dragonRoot.add(neckTube);

        // Dorsal neck spines along the curve
        for (let sp = 1; sp <= 3; sp++) {
          const pt = neckCurve.getPoint(sp * 0.24);
          const spine = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 4), accentMat);
          spine.position.set(pt.x, pt.y + 0.06, pt.z - 0.09);
          spine.rotation.x = -0.7;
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

      // Huge Articulated Ribbed Dragon Wings
      const wSpan = isThreeHeaded ? 1.56 : 1.38;
      const wHeight = isThreeHeaded ? 1.15 : 1.02;
      const lw = buildArticulatedDragonWing(wSpan, wHeight, primaryMat, membraneMat, accentMat, false);
      lw.position.set(0.32, 1.28, -0.14);
      lw.rotation.y = -0.38;
      dragonRoot.add(lw);
      parts.leftWing = lw;

      const rw = buildArticulatedDragonWing(wSpan, wHeight, primaryMat, membraneMat, accentMat, false);
      rw.scale.x = -1;
      rw.position.set(-0.32, 1.28, -0.14);
      rw.rotation.y = 0.38;
      dragonRoot.add(rw);
      parts.rightWing = rw;
      break;
    }

    // =========================================================================
    // 3. SLIFER THE SKY DRAGON — Towering Crimson Coiled Serpent + Double Thunder Jaws
    // =========================================================================
    case 'serpentine_sky_dragon': {
      const coilCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.45, 0.2, -0.35),
        new THREE.Vector3(0.68, 0.56, -0.18),
        new THREE.Vector3(0.45, 1.04, 0.25),
        new THREE.Vector3(-0.56, 1.48, -0.12),
        new THREE.Vector3(-0.24, 1.98, 0.16),
        new THREE.Vector3(0.0, 2.38, 0.44),
      ]);
      const serpentBody = new THREE.Mesh(
        new THREE.TubeGeometry(coilCurve, 34, 0.17, 9, false),
        primaryMat
      );
      bodyGroup.add(serpentBody);
      parts.torsoMesh = serpentBody;

      // Golden dorsal ridges & belly rings along the coil
      for (let i = 1; i < 11; i++) {
        const pt = coilCurve.getPoint(i / 11);
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), accentMat);
        ridge.position.set(pt.x, pt.y + 0.16, pt.z - 0.08);
        ridge.rotation.x = -0.55;
        bodyGroup.add(ridge);
      }

      const sliferHead = buildSculptedDragonHead(
        1.22,
        primaryMat,
        secondaryMat,
        accentMat,
        eyeGlowMat,
        true
      );
      sliferHead.group.position.set(0, 2.38, 0.46);
      bodyGroup.add(sliferHead.group);
      parts.headGroup = sliferHead.group;
      parts.headBaseY = 2.38;
      parts.jawMesh = sliferHead.jaw;

      const lw = buildArticulatedDragonWing(1.62, 1.18, primaryMat, membraneMat, accentMat, false);
      lw.position.set(0.28, 1.62, -0.06);
      lw.rotation.y = -0.32;
      bodyGroup.add(lw);
      parts.leftWing = lw;

      const rw = buildArticulatedDragonWing(1.62, 1.18, primaryMat, membraneMat, accentMat, false);
      rw.scale.x = -1;
      rw.position.set(-0.28, 1.62, -0.06);
      rw.rotation.y = 0.32;
      bodyGroup.add(rw);
      parts.rightWing = rw;
      break;
    }

    // =========================================================================
    // 4. OBELISK THE TORMENTOR & EXODIA THE FORBIDDEN ONE — Colossal Armored Titans
    // =========================================================================
    case 'colossus_tormentor':
    case 'forbidden_exodia_titan': {
      const isExodia = blueprint.morphology === 'forbidden_exodia_titan';

      // Armored legs & stance
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.72, 7), secondaryMat);
        leg.position.set(s * 0.28, 0.38, 0);
        bodyGroup.add(leg);
      }

      // Colossal V-tapered Muscular Armored Torso
      const torso = new THREE.Group();
      torso.position.set(0, 1.16, 0);
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.3, 0.92, 6), primaryMat);
      torso.add(chest);

      // Sculpted pectoral armor plates + central Egyptian gem/Ankh
      for (const s of [-1, 1]) {
        const pec = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.22), accentMat);
        pec.position.set(s * 0.22, 0.2, 0.28);
        pec.rotation.y = s * -0.22;
        torso.add(pec);
      }
      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), eyeGlowMat);
      coreGem.position.set(0, 0.16, 0.38);
      torso.add(coreGem);

      // Winged Shoulder Pauldrons
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 5), accentMat);
        pauldron.position.set(s * 0.66, 0.42, 0);
        pauldron.rotation.z = s * -0.82;
        torso.add(pauldron);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Iconic Horned Pharaoh-Titan Head
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.88, 0.08);
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.38), primaryMat);
      headGroup.add(helm);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 4), accentMat);
      crest.position.set(0, 0.42, -0.02);
      headGroup.add(crest);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.1, 0.04, 0.2);
        headGroup.add(eye);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.52, 4), accentMat);
        horn.position.set(s * 0.26, 0.22, 0);
        horn.rotation.z = s * -0.58;
        headGroup.add(horn);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.88;

      // Giant Gauntleted Arms & Fists (+ Golden Chains for Exodia!)
      for (const s of [-1, 1]) {
        const armGroup = new THREE.Group();
        armGroup.position.set(s * 0.72, 1.38, 0.14);
        const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 5, 8), primaryMat);
        upperArm.position.set(s * 0.06, -0.18, 0.06);
        upperArm.rotation.x = -0.35;
        armGroup.add(upperArm);

        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.38), accentMat);
        fist.position.set(s * 0.1, -0.44, 0.32);
        armGroup.add(fist);

        if (isExodia) {
          // 3D Shackle Chain Rings hanging from Exodia's wrists
          for (let c = 0; c < 3; c++) {
            const link = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 6, 12), accentMat);
            link.position.set(s * 0.1, -0.66 - c * 0.12, 0.34);
            link.rotation.y = c % 2 === 0 ? 0 : Math.PI / 2;
            armGroup.add(link);
          }
        }
        bodyGroup.add(armGroup);
        if (s === 1) parts.leftArm = armGroup;
        else parts.rightArm = armGroup;
      }

      if (isExodia) {
        const sealRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.045, 8, 36), accentMat);
        sealRing.position.set(0, 1.25, -0.28);
        bodyGroup.add(sealRing);
        parts.haloRing = sealRing;
      } else {
        // Obelisk jagged folded titan back-wings
        const lw = buildArticulatedDragonWing(1.18, 0.96, primaryMat, membraneMat, accentMat, false);
        lw.position.set(0.34, 1.46, -0.24);
        lw.rotation.y = -0.52;
        bodyGroup.add(lw);
        parts.leftWing = lw;

        const rw = buildArticulatedDragonWing(1.18, 0.96, primaryMat, membraneMat, accentMat, false);
        rw.scale.x = -1;
        rw.position.set(-0.34, 1.46, -0.24);
        rw.rotation.y = 0.52;
        bodyGroup.add(rw);
        parts.rightWing = rw;
      }
      break;
    }

    // =========================================================================
    // 5. WINGED DRAGON OF RA — Golden Egyptian Solar Phoenix God
    // =========================================================================
    case 'solar_phoenix_god': {
      const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 1), primaryMat);
      torso.scale.set(0.95, 1.35, 1.1);
      torso.position.set(0, 1.18, 0);
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Sweeping Golden Neck
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.54, 0.08),
        new THREE.Vector3(0, 1.92, -0.02),
        new THREE.Vector3(0, 2.24, 0.28),
      ]);
      const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 12, 0.12, 8, false), primaryMat);
      bodyGroup.add(neck);

      // Falcon-Dragon Crowned Head + Beak + Ruby Jewel
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 2.24, 0.34);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), primaryMat);
      headGroup.add(skull);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 4), accentMat);
      beak.rotation.x = Math.PI * 0.52;
      beak.position.set(0, -0.02, 0.32);
      headGroup.add(beak);
      const foreheadGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), eyeGlowMat);
      foreheadGem.position.set(0, 0.14, 0.18);
      headGroup.add(foreheadGem);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.14, 0.04, 0.15);
        headGroup.add(eye);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 2.24;

      // Enormous Layered Golden Feathered Wings
      const lw = buildArticulatedDragonWing(1.68, 1.24, accentMat, membraneMat, primaryMat, true);
      lw.position.set(0.3, 1.38, -0.08);
      lw.rotation.y = -0.28;
      bodyGroup.add(lw);
      parts.leftWing = lw;

      const rw = buildArticulatedDragonWing(1.68, 1.24, accentMat, membraneMat, primaryMat, true);
      rw.scale.x = -1;
      rw.position.set(-0.3, 1.38, -0.08);
      rw.rotation.y = 0.28;
      bodyGroup.add(rw);
      parts.rightWing = rw;

      // Golden Tail Plume
      const tailPlume = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.95, 5), accentMat);
      tailPlume.position.set(0, 0.48, -0.32);
      tailPlume.rotation.x = -2.6;
      bodyGroup.add(tailPlume);
      parts.tailOrCape = tailPlume;

      // Radiant Sun-Disc Halo behind Ra
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 8, 36), accentMat);
      halo.position.set(0, 1.48, -0.32);
      bodyGroup.add(halo);
      parts.haloRing = halo;
      break;
    }

    // =========================================================================
    // 6. CLOCKWORK TIME WIZARD — Sculpted 3D Golden Clock with Moving Hands!
    // =========================================================================
    case 'clockwork_time_wizard': {
      const torso = new THREE.Group();
      torso.position.set(0, 1.05, 0);

      // Golden clock drum body
      const clockRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.56, 0.28, 24),
        primaryMat
      );
      clockRim.rotation.x = Math.PI / 2;
      torso.add(clockRim);

      // White clock face
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 24), secondaryMat);
      face.rotation.x = Math.PI / 2;
      torso.add(face);

      // Spinning Clock Hands
      const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.04), accentMat);
      hand1.position.set(0, 0.14, 0.18);
      const handPivot1 = new THREE.Group();
      handPivot1.add(hand1);
      torso.add(handPivot1);

      const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.04), eyeGlowMat);
      hand2.position.set(0, 0.09, 0.2);
      const handPivot2 = new THREE.Group();
      handPivot2.rotation.z = -1.2;
      handPivot2.add(hand2);
      torso.add(handPivot2);
      parts.clockHands = [handPivot1, handPivot2];

      // Cute Wizard Hat + Bell on top
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 8), accentMat);
      hat.position.set(0, 0.78, 0);
      torso.add(hat);

      // Cute Clock Staff & Arms
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 4, 6), accentMat);
        arm.position.set(s * 0.64, -0.05, 0.12);
        arm.rotation.z = s * 0.45;
        torso.add(arm);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 4, 6), primaryMat);
        leg.position.set(s * 0.22, -0.68, 0);
        torso.add(leg);
      }

      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      break;
    }

    // =========================================================================
    // 7. ARCANE DARK MAGICIAN / SPELLCASTER — Sculpted Robes, Pointed Wizard Hat & Arcane Staff
    // =========================================================================
    case 'arcane_dark_magician': {
      // Sculpted Flared Spellcaster Robe Lower Body (LatheGeometry)
      const robePts = [
        new THREE.Vector2(0.46, 0.0),
        new THREE.Vector2(0.36, 0.36),
        new THREE.Vector2(0.24, 0.76),
        new THREE.Vector2(0.34, 1.18),
        new THREE.Vector2(0.24, 1.44),
      ];
      const torso = new THREE.Mesh(new THREE.LatheGeometry(robePts, 14), primaryMat);
      torso.position.y = 0.06;
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Gold Armored Chest Trim, Dark Belt Sash, Chest Gem & Layered Shoulder Pauldrons
      const beltSash = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.042, 7, 16), darkMat);
      beltSash.rotation.x = Math.PI / 2;
      beltSash.position.set(0, 0.84, 0.01);
      bodyGroup.add(beltSash);

      const beltBuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), accentMat);
      beltBuckle.position.set(0, 0.84, 0.27);
      bodyGroup.add(beltBuckle);

      const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.32), darkMat);
      chestTrim.position.set(0, 1.24, 0.04);
      bodyGroup.add(chestTrim);

      const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.35), secondaryMat);
      chestPlate.position.set(0, 1.24, 0.05);
      bodyGroup.add(chestPlate);

      const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), eyeGlowMat);
      chestGem.position.set(0, 1.25, 0.24);
      bodyGroup.add(chestGem);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 7, 16), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.44, 0.02);
      bodyGroup.add(collar);

      for (const s of [-1, 1]) {
        const pauldronBase = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), darkMat);
        pauldronBase.scale.set(1.1, 0.72, 1.0);
        pauldronBase.position.set(s * 0.34, 1.38, 0.02);
        bodyGroup.add(pauldronBase);

        const shoulder = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 5), accentMat);
        shoulder.position.set(s * 0.42, 1.44, 0);
        shoulder.rotation.z = s * -0.98;
        bodyGroup.add(shoulder);
      }

      // Head + Dark Shadowed Brow + Glowing Arcane Eyes + Iconic Tall Curved Pointed Wizard Hat!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.05);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), darkMat);
      headGroup.add(face);
      const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 6, 16), accentMat);
      browBand.rotation.x = Math.PI / 2;
      browBand.position.set(0, 0.075, 0.01);
      headGroup.add(browBand);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeGlowMat);
        eye.scale.set(1.25, 0.75, 1.0);
        eye.position.set(s * 0.074, 0.02, 0.165);
        headGroup.add(eye);
      }

      // Flared Hat Brim + Tall Curved Pointed Wizard Hat Cone
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.048, 16), accentMat);
      brim.position.set(0, 0.14, 0);
      brim.rotation.x = -0.14;
      headGroup.add(brim);

      const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 6, 16), darkMat);
      hatBand.rotation.x = Math.PI / 2 - 0.14;
      hatBand.position.set(0, 0.19, -0.01);
      headGroup.add(hatBand);

      const hatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.16, 0),
        new THREE.Vector3(0, 0.56, -0.06),
        new THREE.Vector3(0, 0.88, -0.26),
      ]);
      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 12), primaryMat);
      hatCone.position.set(0, 0.48, -0.06);
      hatCone.rotation.x = -0.28;
      headGroup.add(hatCone);
      const hatTip = new THREE.Mesh(new THREE.TubeGeometry(hatCurve, 8, 0.045, 6, false), accentMat);
      headGroup.add(hatTip);

      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.66;

      // Flowing Mantle Cape Panels
      const capeShape = new THREE.Shape();
      capeShape.moveTo(-0.34, 0);
      capeShape.lineTo(0.34, 0);
      capeShape.lineTo(0.56, -1.25);
      capeShape.lineTo(0, -1.08);
      capeShape.lineTo(-0.56, -1.25);
      capeShape.closePath();
      const cape = new THREE.Mesh(
        new THREE.ExtrudeGeometry(capeShape, { depth: 0.03, bevelEnabled: false }),
        membraneMat
      );
      cape.position.set(0, 1.44, -0.22);
      cape.rotation.x = 0.22;
      bodyGroup.add(cape);
      parts.tailOrCape = cape;

      // Articulated Arms + Iconic Ornate Arcane Staff with Glowing Emerald/Cyan Orb!
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.38, 1.32, 0.12);
      const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.4, 5, 8), primaryMat);
      lSleeve.rotation.x = -0.65;
      lSleeve.position.set(-0.08, -0.14, 0.18);
      leftArm.add(lSleeve);
      const castOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eyeGlowMat);
      castOrb.position.set(-0.14, -0.24, 0.42);
      leftArm.add(castOrb);
      bodyGroup.add(leftArm);
      parts.rightArm = leftArm;

      const staffGroup = new THREE.Group();
      staffGroup.position.set(0.56, 1.05, 0.26);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 2.05, 8), accentMat);
      staffGroup.add(rod);
      const staffHook = new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.035, 8, 20, Math.PI * 1.45),
        accentMat
      );
      staffHook.position.set(0, 1.06, 0);
      staffGroup.add(staffHook);
      const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), eyeGlowMat);
      staffCrystal.position.set(0, 1.06, 0);
      staffGroup.add(staffCrystal);
      bodyGroup.add(staffGroup);
      parts.weaponGroup = staffGroup;

      // Spinning Arcane Spell Circle Ring behind Dark Magician!
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.034, 8, 32), membraneMat);
      halo.position.set(0, 1.24, -0.34);
      bodyGroup.add(halo);
      parts.haloRing = halo;
      break;
    }

    // =========================================================================
    // 8. CYBER PSIONIC ANDROID (Jinzo / Machines)
    // =========================================================================
    case 'cyber_psionic_android': {
      // Cybernetic Armored Legs
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.78, 8), secondaryMat);
        leg.position.set(s * 0.22, 0.42, 0);
        bodyGroup.add(leg);
      }

      // Armored Cyber Torso + Glowing Reactor Core
      const torso = new THREE.Group();
      torso.position.set(0, 1.18, 0);
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.36), primaryMat);
      torso.add(chest);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), eyeGlowMat);
      core.position.set(0, 0.08, 0.22);
      torso.add(core);

      // Twin Shoulder EMP Cannons
      for (const s of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.52, 8), accentMat);
        pod.position.set(s * 0.42, 0.36, -0.02);
        pod.rotation.x = Math.PI * 0.35;
        torso.add(pod);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Iconic Jinzo Elongated Chrome Dome + Glowing Psycho-Visor + Jaw Cables
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.78, 0.04);
      const dome = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.24, 6, 12), primaryMat);
      headGroup.add(dome);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.2), eyeGlowMat);
      visor.position.set(0, 0.02, 0.12);
      headGroup.add(visor);
      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16), accentMat);
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.y = -0.18;
      headGroup.add(collarRing);
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.78;

      // Cyber Arms
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.48, 1.32, 0.08);
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.64, 7), accentMat);
        limb.position.y = -0.24;
        limb.rotation.x = -0.45;
        arm.add(limb);
        bodyGroup.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;
      }

      // Orbiting EMP Psycho-Coil Ring
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 8, 28), membraneMat);
      coil.position.set(0, 1.28, -0.22);
      bodyGroup.add(coil);
      parts.haloRing = coil;
      break;
    }

    // =========================================================================
    // 9. DUAL BLADE PALADIN / ARMORED KNIGHT (Soldat du Lustre Noir, Buster Blader, Gaïa, etc.)
    // =========================================================================
    case 'dual_blade_paladin': {
      // Greaves / Legs
      for (const s of [-1, 1]) {
        const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.78, 7), secondaryMat);
        greave.position.set(s * 0.22, 0.4, 0);
        bodyGroup.add(greave);
      }

      // Layered Knight Breastplate & Pauldrons
      const torso = new THREE.Group();
      torso.position.set(0, 1.16, 0);
      const breastplate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.25, 0.74, 6), primaryMat);
      torso.add(breastplate);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.16, 6), accentMat);
      belt.position.y = -0.34;
      torso.add(belt);
      const chestCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), eyeGlowMat);
      chestCrest.position.set(0, 0.12, 0.32);
      torso.add(chestCrest);

      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 5), accentMat);
        pauldron.position.set(s * 0.44, 0.28, 0);
        pauldron.rotation.z = s * -0.78;
        torso.add(pauldron);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Crested Knight Helm + Glowing Visor + Twin Wing Crests
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.74, 0.04);
      const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), primaryMat);
      headGroup.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.16), eyeGlowMat);
      visor.position.set(0, 0.01, 0.16);
      headGroup.add(visor);
      for (const s of [-1, 1]) {
        const crestWing = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.38, 4), accentMat);
        crestWing.position.set(s * 0.2, 0.16, -0.02);
        crestWing.rotation.z = s * -0.52;
        headGroup.add(crestWing);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.74;

      // Flowing Knight Cape
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.24, 0.05), membraneMat);
      cape.position.set(0, 0.96, -0.28);
      cape.rotation.x = 0.18;
      bodyGroup.add(cape);
      parts.tailOrCape = cape;

      // Oversized Beveled Energy Broadsword / Buster Blade
      const weaponGroup = new THREE.Group();
      weaponGroup.position.set(0.54, 1.18, 0.28);
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.1, 0);
      bladeShape.lineTo(0.1, 0);
      bladeShape.lineTo(0.13, 1.22);
      bladeShape.lineTo(0, 1.56);
      bladeShape.lineTo(-0.13, 1.22);
      bladeShape.closePath();
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 1,
      });
      const blade = new THREE.Mesh(bladeGeo, accentMat);
      blade.position.y = -0.25;
      weaponGroup.add(blade);
      const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.28, 0.075), eyeGlowMat);
      bladeEdge.position.y = 0.42;
      weaponGroup.add(bladeEdge);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.12), primaryMat);
      guard.position.y = -0.24;
      weaponGroup.add(guard);
      weaponGroup.rotation.z = -0.28;
      weaponGroup.rotation.x = 0.22;
      bodyGroup.add(weaponGroup);
      parts.weaponGroup = weaponGroup;

      // Sculpted Shield on Off-Hand
      const shieldArm = new THREE.Group();
      shieldArm.position.set(-0.52, 1.12, 0.26);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.62, 6), primaryMat);
      shield.scale.set(1, 1, 0.28);
      shieldArm.add(shield);
      const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentMat);
      shieldBoss.position.z = 0.1;
      shieldArm.add(shieldBoss);
      bodyGroup.add(shieldArm);
      parts.rightArm = shieldArm;
      break;
    }

    // =========================================================================
    // 10. FIEND ARCHDEMON (Crâne Invoqué, La Jinn, Démons)
    // =========================================================================
    case 'fiend_archdemon': {
      // Muscular Demon Legs
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 4, 8), primaryMat);
        leg.position.set(s * 0.24, 0.36, 0);
        bodyGroup.add(leg);
      }

      // Gaunt Skeletal-Ribbed Demon Torso (Iconic for Summoned Skull!)
      const torso = new THREE.Group();
      torso.position.set(0, 1.14, 0);
      const coreBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.2, 0.82, 7), primaryMat);
      torso.add(coreBody);
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.32 - r * 0.03, 0.04, 6, 14), secondaryMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = 0.22 - r * 0.16;
        torso.add(rib);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Horned Demonic Skull Head + Curved Ram Horns + Blazing Eyes
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.76, 0.12);
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), secondaryMat);
      headGroup.add(skull);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.095, 0.04, 0.19);
        headGroup.add(eye);

        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.16, 0.14, 0),
          new THREE.Vector3(s * 0.42, 0.32, -0.06),
          new THREE.Vector3(s * 0.48, 0.16, 0.22),
        ]);
        const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.055, 6, false), accentMat);
        headGroup.add(horn);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.76;

      // Long Clawed Demonic Arms
      for (const s of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(s * 0.48, 1.38, 0.1);
        const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.56, 4, 8), primaryMat);
        forearm.rotation.x = -0.68;
        forearm.position.set(s * 0.08, -0.2, 0.24);
        arm.add(forearm);
        for (let c = -1; c <= 1; c++) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 4), eyeGlowMat);
          claw.position.set(s * 0.12 + c * 0.06, -0.34, 0.54);
          claw.rotation.x = Math.PI * 0.5;
          arm.add(claw);
        }
        bodyGroup.add(arm);
        if (s === 1) parts.leftArm = arm;
        else parts.rightArm = arm;
      }

      // Tattered Bat-Demon Wings
      const lw = buildArticulatedDragonWing(1.22, 0.94, primaryMat, membraneMat, accentMat, false);
      lw.position.set(0.28, 1.36, -0.18);
      lw.rotation.y = -0.4;
      bodyGroup.add(lw);
      parts.leftWing = lw;

      const rw = buildArticulatedDragonWing(1.22, 0.94, primaryMat, membraneMat, accentMat, false);
      rw.scale.x = -1;
      rw.position.set(-0.28, 1.36, -0.18);
      rw.rotation.y = 0.4;
      bodyGroup.add(rw);
      parts.rightWing = rw;
      break;
    }

    // =========================================================================
    // 11. PRIMAL FANG BEAST / BEAST WARRIOR (Bœuf de Combat, Raider Vorse, etc.)
    // =========================================================================
    default: {
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 4, 8), secondaryMat);
        leg.position.set(s * 0.28, 0.36, 0);
        bodyGroup.add(leg);
      }

      const torso = new THREE.Group();
      torso.position.set(0, 1.1, 0);
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.28, 0.82, 7), primaryMat);
      torso.add(chest);

      // Spiked Beast Mane Collar
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), accentMat);
        spike.position.set(Math.cos(a) * 0.42, 0.34, Math.sin(a) * 0.34);
        spike.rotation.z = -Math.cos(a) * 0.7;
        spike.rotation.x = Math.sin(a) * 0.7;
        torso.add(spike);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Fierce Horned Minotaur / Predator Head (with bespoke bronze nose ring & forward bull horns for Bœuf de Combat)
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.16);
      const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.42), primaryMat);
      headGroup.add(headMesh);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.26), secondaryMat);
      snout.position.set(0, -0.06, 0.26);
      headGroup.add(snout);
      if (card.id === 'boeuf_combat') {
        const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 18), accentMat);
        noseRing.position.set(0, -0.14, 0.41);
        noseRing.rotation.x = 0.25;
        headGroup.add(noseRing);
      }
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.12, 0.06, 0.22);
        headGroup.add(eye);
        const horn = new THREE.Mesh(
          new THREE.ConeGeometry(card.id === 'boeuf_combat' ? 0.095 : 0.075, card.id === 'boeuf_combat' ? 0.58 : 0.46, 6),
          accentMat
        );
        horn.position.set(s * 0.26, 0.22, 0.04);
        horn.rotation.z = s * -0.68;
        horn.rotation.x = card.id === 'boeuf_combat' ? 0.48 : 0.25;
        headGroup.add(horn);
      }
      bodyGroup.add(headGroup);
      parts.headGroup = headGroup;
      parts.headBaseY = 1.66;

      // Muscular Forearms + Beveled 3D Battle Axe!
      const weaponGroup = new THREE.Group();
      weaponGroup.position.set(0.56, 1.14, 0.24);
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.48, 7), secondaryMat);
      weaponGroup.add(axeHandle);
      const axeHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 6, 1, false, -0.7, 1.4), accentMat);
      axeHead.rotation.z = Math.PI / 2;
      axeHead.position.set(0.14, 0.56, 0);
      weaponGroup.add(axeHead);
      weaponGroup.rotation.z = -0.25;
      weaponGroup.rotation.x = 0.28;
      bodyGroup.add(weaponGroup);
      parts.weaponGroup = weaponGroup;

      const leftClawArm = new THREE.Group();
      leftClawArm.position.set(-0.52, 1.24, 0.16);
      const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.46, 4, 8), primaryMat);
      lArmMesh.rotation.x = -0.55;
      lArmMesh.position.set(-0.06, -0.18, 0.18);
      leftClawArm.add(lArmMesh);
      bodyGroup.add(leftClawArm);
      parts.rightArm = leftClawArm;
      break;
    }

    // =========================================================================
    // 12. ARMORED SCARAB INSECT (Insecte Mangeur d'Hommes — 6 legs, chitin shell, serrated mandibles)
    // =========================================================================
    case 'armored_scarab_insect': {
      const torso = new THREE.Group();
      torso.position.set(0, 0.78, 0);
      const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 12), primaryMat);
      carapace.scale.set(1.05, 0.62, 1.38);
      torso.add(carapace);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 1.15), accentMat);
      ridge.position.set(0, 0.18, -0.05);
      torso.add(ridge);

      // 6 Articulated Insect Legs (3 per side)
      for (const s of [-1, 1]) {
        for (let l = -1; l <= 1; l++) {
          const legGroup = new THREE.Group();
          legGroup.position.set(s * 0.46, -0.08, l * 0.36);
          const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.52, 6), secondaryMat);
          femur.rotation.z = s * -0.75;
          femur.position.set(s * 0.18, -0.14, 0);
          legGroup.add(femur);
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.32, 5), accentMat);
          claw.position.set(s * 0.36, -0.36, 0);
          claw.rotation.z = Math.PI;
          legGroup.add(claw);
          torso.add(legGroup);
        }
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;

      // Insect Head + 4 Glowing Compound Eyes + Serrated Pincer Mandibles!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.86, 0.72);
      const headCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), secondaryMat);
      headGroup.add(headCap);
      for (const s of [-1, 1]) {
        const eyeMain = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeGlowMat);
        eyeMain.position.set(s * 0.14, 0.08, 0.18);
        headGroup.add(eyeMain);
        const eyeSub = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), eyeGlowMat);
        eyeSub.position.set(s * 0.21, 0.02, 0.12);
        headGroup.add(eyeSub);

        const pincerCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.16, -0.04, 0.15),
          new THREE.Vector3(s * 0.36, -0.06, 0.42),
          new THREE.Vector3(s * 0.12, -0.04, 0.66),
        ]);
        const pincer = new THREE.Mesh(
          new THREE.TubeGeometry(pincerCurve, 10, 0.055, 6, false),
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
    // 13. CRYSTALLINE DRAGON EGG (Pierre Blanche de la Légende — Levitating Draconic Relic Egg)
    // =========================================================================
    case 'crystalline_dragon_egg': {
      // Ornate Golden Egyptian Altar Pedestal
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 0.34, 8), accentMat);
      pedestal.position.set(0, 0.18, 0);
      bodyGroup.add(pedestal);

      // Levitating Faceted White-Crystal Dragon Egg Core
      const torso = new THREE.Group();
      torso.position.set(0, 1.24, 0);
      const eggCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), primaryMat);
      eggCore.scale.set(0.88, 1.32, 0.88);
      torso.add(eggCore);

      // Inner Blue-Eyes Glowing Draconic Soul Core
      const innerSoul = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), eyeGlowMat);
      innerSoul.scale.set(0.85, 1.35, 0.85);
      torso.add(innerSoul);

      // 3 Interlocking Golden Runic Rings Embracing the Egg
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72 + r * 0.08, 0.026, 8, 28), accentMat);
        ring.rotation.x = (r * Math.PI) / 3;
        ring.rotation.y = (r * Math.PI) / 4;
        torso.add(ring);
      }
      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      parts.headGroup = torso;
      parts.headBaseY = 1.24;
      break;
    }

    // =========================================================================
    // 14. LUMINOUS TWIN ELVES (Elfe Gémeau / Soldat Gemini — Synchronized Dual Elven Warriors)
    // =========================================================================
    case 'luminous_twin_elves': {
      const torso = new THREE.Group();
      torso.position.set(0, 0.04, 0);
      const extraHeads: THREE.Object3D[] = [];

      for (const s of [-1, 1]) {
        const elfGroup = new THREE.Group();
        elfGroup.position.set(s * 0.42, 0, s * 0.08);
        elfGroup.rotation.y = s * -0.18;

        const robe = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.22, 10), s === -1 ? primaryMat : secondaryMat);
        robe.position.y = 0.62;
        elfGroup.add(robe);

        const chestArmor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.24), accentMat);
        chestArmor.position.set(0, 1.12, 0.02);
        elfGroup.add(chestArmor);

        const elfHead = new THREE.Group();
        elfHead.position.set(0, 1.48, 0.04);
        const face = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), primaryMat);
        elfHead.add(face);
        const diadem = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.025, 6, 16), accentMat);
        diadem.rotation.x = Math.PI / 2;
        diadem.position.y = 0.06;
        elfHead.add(diadem);
        for (const es of [-1, 1]) {
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 4), primaryMat);
          ear.position.set(es * 0.18, 0.02, -0.02);
          ear.rotation.z = es * -1.1;
          elfHead.add(ear);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeGlowMat);
          eye.position.set(es * 0.055, 0.01, 0.135);
          elfHead.add(eye);
        }
        elfGroup.add(elfHead);
        if (s === -1) {
          parts.headGroup = elfHead;
          parts.headBaseY = 1.48;
        } else {
          extraHeads.push(elfHead);
        }

        // Twin Elven Crystal rapiers
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95, 5), eyeGlowMat);
        blade.position.set(s * 0.28, 1.22, 0.28);
        blade.rotation.x = 0.42;
        blade.rotation.z = s * -0.25;
        elfGroup.add(blade);

        torso.add(elfGroup);
      }

      parts.extraHeadGroups = extraHeads;
      bodyGroup.add(torso);
      parts.torsoMesh = torso;
      break;
    }
  }

  // =========================================================================
  // UNIVERSAL HD SCULPTURAL UPGRADES:
  // 1. Elemental Orbital Particle Constellation & Runic Secondary Halo
  // 2. Active 3D Hexagonal Solid-Vision Guard Shield (vibrates on DEF impact)
  // 3. Multi-segment articulated tail wave rig for dragons & beasts
  // 4. Bespoke Community FanCard 3D Crowns, Astrolabes & Prismatic Blades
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
  const shardCount = isBossTier ? 10 : 7;
  const orbitRadius = isBossTier ? 1.18 : 0.96;
  const shardGeo = new THREE.OctahedronGeometry(isBossTier ? 0.068 : 0.052, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.holoRim),
    emissive: new THREE.Color(palette.glow),
    emissiveIntensity: 1.65,
    metalness: 0.35,
    roughness: 0.15,
    transparent: true,
    opacity: 0.92,
  });
  for (let i = 0; i < shardCount; i++) {
    const angle = (i / shardCount) * Math.PI * 2;
    const shard = new THREE.Mesh(shardGeo, shardMat);
    const tiltY = Math.sin(angle * 2) * 0.38;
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
    new THREE.TorusGeometry(orbitRadius, 0.012, 6, 36),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.holoRim),
      transparent: true,
      opacity: isBossTier ? 0.48 : 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  orbitTrack.rotation.x = Math.PI / 2 + 0.24;
  orbitGroup.add(orbitTrack);
  bodyGroup.add(orbitGroup);
  parts.orbitGroup = orbitGroup;

  // Secondary counter-rotating runic halo for Bosses, Gods, Extra Deck & FanCards
  if (isBossTier) {
    const secHalo = new THREE.Group();
    secHalo.position.set(0, 1.48, -0.46);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.024, 8, 32),
      accentMat
    );
    secHalo.add(outerRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), eyeGlowMat);
      gem.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
      secHalo.add(gem);
    }
    bodyGroup.add(secHalo);
    parts.secondaryHaloRing = secHalo;
  }

  // Multi-segment articulated spinal/energy tail rig for fluid wave motion on dragons/beasts
  if (
    !parts.tailSegments &&
    (blueprint.morphology === 'twin_wing_lightning_dragon' ||
      blueprint.morphology === 'three_headed_ultimate_dragon' ||
      blueprint.morphology === 'crimson_inferno_dragon' ||
      blueprint.morphology === 'serpentine_sky_dragon' ||
      blueprint.morphology === 'primal_fang_beast')
  ) {
    const tailSegments: THREE.Object3D[] = [];
    let parentObj: THREE.Object3D = bodyGroup;
    for (let s = 0; s < 4; s++) {
      const segGroup = new THREE.Group();
      if (s === 0) {
        segGroup.position.set(0, 0.68, -0.54);
      } else {
        segGroup.position.set(0, -0.05, -0.28);
      }
      const radiusTop = Math.max(0.035, 0.14 - s * 0.028);
      const radiusBot = Math.max(0.02, 0.11 - s * 0.024);
      const segMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radiusTop, radiusBot, 0.3, 8),
        s % 2 === 0 ? primaryMat : secondaryMat
      );
      segMesh.rotation.x = Math.PI / 2;
      segMesh.position.z = -0.14;
      segGroup.add(segMesh);

      const spineFin = new THREE.Mesh(
        new THREE.ConeGeometry(0.045 - s * 0.007, 0.16 - s * 0.02, 4),
        accentMat
      );
      spineFin.position.set(0, radiusTop + 0.05, -0.14);
      spineFin.rotation.x = -0.35;
      segGroup.add(spineFin);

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
    astrolabe.position.set(0, 1.55, -0.32);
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

  // =========================================================================
  // HYPER-DETAIL ANATOMICAL & ARMOR ENRICHMENT LAYER (ALL MONSTERS + BOSSES!)
  // =========================================================================

  // 1. Pulsating Internal Thorax Energy Core + Golden Bezel Setting
  if (blueprint.morphology !== 'fluffy_kuriboh' && blueprint.morphology !== 'clockwork_time_wizard') {
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 1.18, 0.32);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 18), accentMat);
    coreGroup.add(bezel);
    const innerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 1), eyeGlowMat);
    innerGem.scale.set(0.85, 1.15, 0.65);
    coreGroup.add(innerGem);
    bodyGroup.add(coreGroup);
    parts.energyCoreMesh = innerGem;
  }

  // 2. Multi-Layer Sculpted Shoulder Pauldrons, Runic Trim & Articulated Hand Claws/Fingers
  const isArmoredArchetype =
    blueprint.morphology === 'dual_blade_paladin' ||
    blueprint.morphology === 'arcane_dark_magician' ||
    blueprint.morphology === 'colossus_tormentor' ||
    blueprint.morphology === 'forbidden_exodia_titan' ||
    blueprint.morphology === 'cyber_psionic_android' ||
    blueprint.morphology === 'fiend_archdemon' ||
    isBossTier;

  if (isArmoredArchetype && blueprint.morphology !== 'fluffy_kuriboh') {
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Group();
      pauldron.position.set(side * 0.56, 1.48, 0.02);
      pauldron.rotation.z = side * -0.26;
      // 3 stacked beveled armor plates
      for (let tier = 0; tier < 3; tier++) {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.28 - tier * 0.045, 0.065, 0.34 - tier * 0.04),
          tier === 1 ? accentMat : secondaryMat
        );
        plate.position.set(side * tier * 0.035, tier * 0.055, 0);
        plate.rotation.z = side * (-0.12 - tier * 0.08);
        pauldron.add(plate);
      }
      // Inset shoulder gem + directional shoulder spike
      const shoulderGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), eyeGlowMat);
      shoulderGem.position.set(side * 0.08, 0.14, 0.14);
      pauldron.add(shoulderGem);
      if (isBossTier) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 5), accentMat);
        spike.position.set(side * 0.14, 0.24, -0.02);
        spike.rotation.z = side * -0.45;
        pauldron.add(spike);
      }
      bodyGroup.add(pauldron);
    }
  }

  // Articulated 3-finger claws/gauntlets attached to leftArm & rightArm when present
  const attachClawHand = (armObj: THREE.Object3D | undefined, side: number) => {
    if (!armObj) return;
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.04, -0.42, 0.14);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 14), accentMat);
    cuff.rotation.x = Math.PI / 2;
    handGroup.add(cuff);
    for (let f = -1; f <= 1; f++) {
      const phalanx = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.11, 5), secondaryMat);
      phalanx.position.set(f * 0.042, -0.07, 0.03);
      phalanx.rotation.x = 0.28;
      handGroup.add(phalanx);
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.095, 4), accentMat);
      talon.position.set(f * 0.042, -0.14, 0.07);
      talon.rotation.x = Math.PI * 0.72;
      handGroup.add(talon);
    }
    armObj.add(handGroup);
  };
  attachClawHand(parts.leftArm, -1);
  attachClawHand(parts.rightArm, 1);

  // 3. Multi-Segment Fluid Cape / Arcane Ribbons / Chains on Humanoid Mages, Paladins, Fiends & Exodia
  if (
    !parts.capeSegments &&
    (blueprint.morphology === 'arcane_dark_magician' ||
      blueprint.morphology === 'dual_blade_paladin' ||
      blueprint.morphology === 'fiend_archdemon' ||
      blueprint.morphology === 'forbidden_exodia_titan')
  ) {
    const capeSegments: THREE.Object3D[] = [];
    let capeParent: THREE.Object3D = bodyGroup;
    const isChains = blueprint.morphology === 'forbidden_exodia_titan';
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Group();
      if (s === 0) {
        seg.position.set(0, 1.44, -0.34);
      } else {
        seg.position.set(0, -0.26, -0.06);
      }
      if (isChains) {
        for (const side of [-1, 1]) {
          const link = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 6, 12), accentMat);
          link.position.set(side * 0.52, -0.1, 0.12);
          link.rotation.y = s % 2 === 0 ? 0 : Math.PI / 2;
          seg.add(link);
        }
      } else {
        const width = 0.56 + s * 0.11;
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(width, 0.28, 0.042),
          s === 3 ? accentMat : secondaryMat
        );
        cloth.position.set(0, -0.13, -0.02);
        seg.add(cloth);
      }
      capeParent.add(seg);
      capeSegments.push(seg);
      capeParent = seg;
    }
    parts.capeSegments = capeSegments;
  }

  // 4. Elemental Micro-Particles Floating Around Body (Embers / Frost / Runes / Sparks)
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
    const radius = (isBossTier ? 0.82 : 0.66) + (i % 3) * 0.18;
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
 * Builds a dedicated 3D Hologram Structure on the Spell/Trap zone when a Spell or Trap
 * is face-up or activated (e.g., Swords of Revealing Light, Mirror Force dome, Magic Cylinder, Ankh).
 */
export function buildSpellTrap3DHologramProp(
  card: CardDefinition,
  primaryMat: THREE.Material,
  accentMat: THREE.Material
): THREE.Group {
  const blueprint = getHoloSculptBlueprint(card);
  const group = new THREE.Group();

  if (blueprint.morphology === 'spell_swords_of_light') {
    const offsets = [
      [-0.26, 0.08],
      [0, -0.14],
      [0.26, 0.08],
    ];
    for (const [ox, oz] of offsets) {
      const sword = new THREE.Group();
      sword.position.set(ox, 0.62, oz);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.075, 1.15, 4), accentMat);
      blade.rotation.x = Math.PI;
      sword.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.06), primaryMat);
      guard.position.y = 0.52;
      sword.add(guard);
      group.add(sword);
    }
  } else if (blueprint.morphology === 'trap_mirror_force_dome') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.54, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      primaryMat
    );
    dome.position.y = 0.14;
    group.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.025, 6, 18), accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.16;
    group.add(rim);
  } else if (blueprint.morphology === 'trap_magic_cylinder_turret') {
    for (const s of [-1, 1]) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.72, 12, 1, true),
        primaryMat
      );
      cyl.position.set(s * 0.2, 0.44, 0);
      cyl.rotation.x = 0.35;
      group.add(cyl);
    }
  } else if (blueprint.morphology === 'spell_monster_reborn_ankh') {
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.06), accentMat);
    stem.position.y = 0.42;
    group.add(stem);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.06), accentMat);
    crossbar.position.y = 0.58;
    group.add(crossbar);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 20), primaryMat);
    loop.position.y = 0.86;
    group.add(loop);
  } else {
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), primaryMat);
    crystal.position.y = 0.56;
    group.add(crystal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.02, 6, 20), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.56;
    group.add(ring);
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
