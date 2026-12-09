import { CardDefinition } from './types';
import {
  AttackSignatureId,
  HoloSculptBlueprint,
  MonsterRoarProfile,
  getHoloSculptBlueprint,
} from './holoSculptures3D';

export type CombatElementStyle =
  | 'lightning_plasma'
  | 'dark_void'
  | 'inferno_fire'
  | 'divine_cataclysm'
  | 'metallic_blade'
  | 'feral_impact'
  | 'cyber_railgun'
  | 'wind_tempest'
  | 'earth_quake'
  | 'aqua_surge';

export interface CombatAudioInput {
  attackerCard: CardDefinition;
  defenderCard?: CardDefinition;
  attackerZoneIndex?: number;
  targetZoneIndex?: number;
  defenderPosition?: 'ATK' | 'DEF';
  isDirectAttack: boolean;
  isDefenseBlock?: boolean;
  damageDealt: number;
  attackerDestroyed: boolean;
  defenderDestroyed: boolean;
  causesLethal: boolean;
  targetRemainingLp?: number;
}

export interface DefeatedMonsterCryPlan {
  roarProfile: MonsterRoarProfile;
  pan: number;
  zoneIndex?: number;
  isBoss: boolean;
}

export interface CombatAudioPlan {
  // Spatial 3D KaibaCorp stadium stereo positions (-0.82 left .. +0.82 right)
  attackerPan: number;
  impactPan: number;
  stadiumReverbWet: number;

  // Attacker lore identity & elemental discharge signature
  attackerRoar: MonsterRoarProfile;
  attackSignature: AttackSignatureId;
  elementStyle: CombatElementStyle;
  attackerIsBoss: boolean;

  // Dramatic choreography flags
  isBossClash: boolean;
  isDirectAttack: boolean;
  triggersDirectAlarm: boolean;
  isDefenseShieldHit: boolean;
  isShieldRecoil: boolean;
  isCriticalHit: boolean;
  isLethalSlowMo: boolean;

  // Timing & cinema LFE sub-bass scaling
  chargeDurationMs: number;
  impactDelayMs: number;
  shatterDelayMs: number;
  lpDrainDelayMs: number;
  subBassIntensity: number; // 0.35 .. 1.0 proportional to damage & ATK
  shatterIntensity: number; // 0 .. 1.0

  // Destroyed monster defeat cries before holographic glass shatter
  defeatedCries: DefeatedMonsterCryPlan[];
}

/** Maps a 5-slot Yu-Gi-Oh! board zone (0..4) to wide 3D stadium stereo pan (-0.82 .. +0.82). */
export function computeZoneStereoPan(zoneIndex?: number): number {
  if (zoneIndex === undefined || Number.isNaN(zoneIndex)) return 0;
  const clamped = Math.max(0, Math.min(4, zoneIndex));
  return Number((((clamped - 2) / 2) * 0.82).toFixed(3));
}

export function isBossCombatant(card?: CardDefinition): boolean {
  if (!card) return false;
  return Boolean(
    card.isEgyptianGod ||
      (card.atk ?? 0) >= 2400 ||
      (card.level ?? card.rank ?? 0) >= 7 ||
      card.category === 'FUSION' ||
      card.category === 'SYNCHRO' ||
      card.category === 'XYZ' ||
      card.category === 'LINK'
  );
}

export function resolveCombatElementStyle(
  card: CardDefinition,
  bp: HoloSculptBlueprint
): CombatElementStyle {
  if (card.isEgyptianGod || bp.attackSignature === 'thunderforce_bolt') {
    return 'divine_cataclysm';
  }
  switch (bp.attackSignature) {
    case 'burst_stream_lightning':
      return 'lightning_plasma';
    case 'dark_magic_spiral':
      return 'dark_void';
    case 'crimson_fireball':
    case 'solar_phoenix_blaze':
      return 'inferno_fire';
    case 'god_fist_meteor':
      return 'earth_quake';
    case 'cyber_plasma_barrage':
      return 'cyber_railgun';
    case 'excalibur_twin_slash':
      return 'metallic_blade';
    case 'abyssal_claw_rend':
      return 'feral_impact';
  }

  switch (card.attribute) {
    case 'LUMIÈRE':
      return 'lightning_plasma';
    case 'TÉNÈBRES':
      return 'dark_void';
    case 'FEU':
      return 'inferno_fire';
    case 'EAU':
      return 'aqua_surge';
    case 'VENT':
      return 'wind_tempest';
    case 'TERRE':
      return 'earth_quake';
    case 'DIVIN':
      return 'divine_cataclysm';
    default:
      return 'metallic_blade';
  }
}

/**
 * Pure deterministic planner for Cinema Ultra-Realistic Combat Audio Choreography:
 * - Spatial left-right stadium panning across zones 0..4
 * - Monster lore roar on attack declaration
 * - Charge-up energy buildup -> unique elemental/signature explosive discharge
 * - Boss Clash overload when two boss monsters collide
 * - Direct Attack tactical alarm + dramatic rushing air pressure
 * - Metallic shield impact + deflection on DEF-position monsters
 * - Lethal Slow-Mo time-dilation pitch dive + critical crack
 * - Proportional cinema sub-bass shockwave scaled by LP damage dealt
 * - Wounded defeat cry of destroyed monster(s) -> holographic glass shatter -> LP counter drain
 */
export function planCombatAudioChoreography(input: CombatAudioInput): CombatAudioPlan {
  const attackerBp = getHoloSculptBlueprint(input.attackerCard);
  const defenderBp = input.defenderCard ? getHoloSculptBlueprint(input.defenderCard) : null;

  const attackerIsBoss = isBossCombatant(input.attackerCard);
  const defenderIsBoss = isBossCombatant(input.defenderCard);
  const isBossClash = !input.isDirectAttack && attackerIsBoss && defenderIsBoss;

  const attackerPan = computeZoneStereoPan(input.attackerZoneIndex);
  const impactPan = input.isDirectAttack
    ? 0
    : computeZoneStereoPan(input.targetZoneIndex ?? input.attackerZoneIndex);

  const isDefenseShieldHit = !input.isDirectAttack && input.defenderPosition === 'DEF';
  const isShieldRecoil = Boolean(input.isDefenseBlock);
  const isCriticalHit =
    input.causesLethal ||
    input.damageDealt >= 1500 ||
    input.isDirectAttack ||
    isBossClash;

  // Dynamic charge-up duration: snappy on low-level skirmishes, theatrical on Boss Clash & Lethal!
  const chargeDurationMs = input.causesLethal
    ? 390
    : isBossClash
      ? 350
      : input.isDirectAttack
        ? 310
        : attackerIsBoss
          ? 275
          : 200;

  const impactDelayMs = chargeDurationMs + 35;

  // Sub-bass LFE intensity strictly proportional to damage dealt (and attacker might on 0-dmg DEF break)
  const dmgNorm = Math.min(1, Math.max(0, input.damageDealt / 3200));
  const atkNorm = Math.min(1, Math.max(0, (input.attackerCard.atk ?? 1000) / 4000));
  const rawSub =
    0.34 +
    dmgNorm * 0.48 +
    atkNorm * 0.14 +
    (isBossClash ? 0.12 : 0) +
    (input.causesLethal ? 0.15 : 0);
  const subBassIntensity = Number(Math.min(1, Math.max(0.35, rawSub)).toFixed(3));

  // Build defeat cries for every monster destroyed in this clash
  const defeatedCries: DefeatedMonsterCryPlan[] = [];
  if (input.defenderDestroyed && defenderBp && input.defenderCard) {
    defeatedCries.push({
      roarProfile: defenderBp.roarProfile,
      pan: impactPan,
      zoneIndex: input.targetZoneIndex,
      isBoss: defenderIsBoss,
    });
  }
  if (input.attackerDestroyed) {
    defeatedCries.push({
      roarProfile: attackerBp.roarProfile,
      pan: attackerPan,
      zoneIndex: input.attackerZoneIndex,
      isBoss: attackerIsBoss,
    });
  }

  const anyDestroyed = defeatedCries.length > 0;
  const shatterDelayMs = impactDelayMs + (input.causesLethal ? 210 : 145);
  const lpDrainDelayMs = anyDestroyed ? shatterDelayMs + 155 : impactDelayMs + 110;

  const shatterIntensity = anyDestroyed
    ? Number(
        Math.min(
          1,
          0.58 +
            (defeatedCries.length > 1 ? 0.25 : 0) +
            (defenderIsBoss || attackerIsBoss ? 0.18 : 0) +
            (input.causesLethal ? 0.12 : 0)
        ).toFixed(3)
      )
    : 0;

  const stadiumReverbWet = Number(
    Math.min(
      0.62,
      0.3 + (attackerIsBoss ? 0.08 : 0) + (isBossClash ? 0.12 : 0) + (input.causesLethal ? 0.1 : 0)
    ).toFixed(2)
  );

  return {
    attackerPan,
    impactPan,
    stadiumReverbWet,
    attackerRoar: attackerBp.roarProfile,
    attackSignature: attackerBp.attackSignature,
    elementStyle: resolveCombatElementStyle(input.attackerCard, attackerBp),
    attackerIsBoss,
    isBossClash,
    isDirectAttack: input.isDirectAttack,
    triggersDirectAlarm: input.isDirectAttack,
    isDefenseShieldHit,
    isShieldRecoil,
    isCriticalHit,
    isLethalSlowMo: input.causesLethal,
    chargeDurationMs,
    impactDelayMs,
    shatterDelayMs,
    lpDrainDelayMs,
    subBassIntensity,
    shatterIntensity,
    defeatedCries,
  };
}
