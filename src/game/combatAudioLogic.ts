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

export type BackgroundMusicMood =
  | 'menu_egyptian'
  | 'player_turn'
  | 'opponent_turn'
  | 'battle_phase'
  | 'critical_boss';

export interface BackgroundMusicMoodInput {
  inDuel: boolean;
  duelWinner?: string | null;
  activePlayer?: 'player' | 'opponent';
  phase?: 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';
  playerLp?: number;
  opponentLp?: number;
  fieldMonsterCards?: Array<CardDefinition | undefined>;
}

export type EpicCombatTrackId =
  | 'auto_epic'
  | 'epic_colosseum'
  | 'epic_overdrive'
  | 'epic_shadow'
  | 'epic_gods'
  | 'epic_kaiba'
  | 'epic_apocalypse';

export interface EpicCombatTrackMeta {
  id: EpicCombatTrackId;
  title: string;
  assetKey: string;
  playbackRate: number;
  baseVolume: number;
}

export const EPIC_COMBAT_MUSIC_TRACKS: Record<
  Exclude<EpicCombatTrackId, 'auto_epic'>,
  EpicCombatTrackMeta
> = {
  epic_colosseum: {
    id: 'epic_colosseum',
    title: 'Hymne du Pharaon Millénaire',
    assetKey: 'music_epic_colosseum',
    playbackRate: 1.02,
    baseVolume: 0.44,
  },
  epic_overdrive: {
    id: 'epic_overdrive',
    title: 'Surcharge Solid-Vision',
    assetKey: 'music_epic_overdrive',
    playbackRate: 1.05,
    baseVolume: 0.46,
  },
  epic_shadow: {
    id: 'epic_shadow',
    title: 'Vortex du Royaume des Ombres',
    assetKey: 'music_epic_shadow',
    playbackRate: 1.0,
    baseVolume: 0.44,
  },
  epic_gods: {
    id: 'epic_gods',
    title: 'Courroux des Dieux Égyptiens',
    assetKey: 'music_epic_gods',
    playbackRate: 1.06,
    baseVolume: 0.5,
  },
  epic_kaiba: {
    id: 'epic_kaiba',
    title: 'Assaut Cyber-Draconique',
    assetKey: 'music_epic_kaiba',
    playbackRate: 1.05,
    baseVolume: 0.46,
  },
  epic_apocalypse: {
    id: 'epic_apocalypse',
    title: 'Apocalypse Battle City',
    assetKey: 'music_epic_apocalypse',
    playbackRate: 1.08,
    baseVolume: 0.5,
  },
};

/**
 * Pure deterministic calculator for the Mob Psycho 100 percentage counter sound signature:
 * - Rapid-fire psychic telemetry counter ticks (34ms–54ms cadence)
 * - Rising psychic frequency resonance (1750 Hz -> 2950 Hz) & surging tension rate as the counter rolls
 * - Psychic telekinetic static layer that intensifies near 100% of the countdown
 */
export interface MobPsychoCounterTickParams {
  tickRate: number;
  filterFreqHz: number;
  filterQ: number;
  tickVolume: number;
  psychicStaticVolume: number;
  psychicOvertoneVolume: number;
  cadenceMs: number;
}

export function computeMobPsychoCounterTickParams(
  progress01: number,
  isCritical = false
): MobPsychoCounterTickParams {
  const p = Math.max(0, Math.min(1, progress01));
  // Mob Psycho 100 percentage counter climbs in psychic pitch tension as the digits spin toward the limit
  const tickRate = Number((1.14 + p * 0.48 + (isCritical ? 0.1 : 0)).toFixed(3));
  const filterFreqHz = Math.round(1780 + p * 1220 + (isCritical ? 240 : 0));
  const filterQ = Number((3.2 + p * 1.4).toFixed(2));
  const tickVolume = Number(Math.min(0.68, 0.44 + p * 0.14 + (isCritical ? 0.06 : 0)).toFixed(3));
  const psychicStaticVolume = Number(
    Math.min(0.36, 0.16 + p * 0.14 + (isCritical ? 0.05 : 0)).toFixed(3)
  );
  const psychicOvertoneVolume =
    p >= 0.55 || isCritical ? Number(Math.min(0.34, 0.14 + p * 0.16).toFixed(3)) : 0;
  // Rapid-fire machine-gun counter cadence (35ms during fast spin, 52ms right before final psychic lock-in)
  const cadenceMs = p < 0.84 ? 35 : 52;

  return {
    tickRate,
    filterFreqHz,
    filterQ,
    tickVolume,
    psychicStaticVolume,
    psychicOvertoneVolume,
    cadenceMs,
  };
}

/**
 * Pure deterministic Soundtrack Director resolving the exact active BGM mood:
 * - Outside duel -> 'menu_egyptian' (mystical Egyptian calm ambience)
 * - In duel priority:
 *   1. 'critical_boss' if min(LP) <= 2000 OR an Egyptian God / Boss (>=3000 ATK or Extra Deck >=2800 ATK) is active on field
 *   2. 'battle_phase' during Battle Phase ('BP')
 *   3. 'opponent_turn' during opponent's non-BP turn
 *   4. 'player_turn' during player's strategic turn
 */
export function resolveBackgroundMusicMood(
  input: BackgroundMusicMoodInput
): BackgroundMusicMood {
  if (!input.inDuel || input.duelWinner) {
    return 'menu_egyptian';
  }

  const minLp = Math.min(input.playerLp ?? 8000, input.opponentLp ?? 8000);
  const hasBossOnField = (input.fieldMonsterCards ?? []).some((card) => {
    if (!card) return false;
    if (card.isEgyptianGod || card.rarity === 'SHR' || card.rarity === 'FAN') return true;
    const atk = card.atk ?? 0;
    if (atk >= 3000) return true;
    if (
      (card.category === 'FUSION' ||
        card.category === 'SYNCHRO' ||
        card.category === 'XYZ' ||
        card.category === 'LINK') &&
      atk >= 2800
    ) {
      return true;
    }
    return false;
  });

  if (minLp <= 2000 || hasBossOnField) {
    return 'critical_boss';
  }
  if (input.phase === 'BP') {
    return 'battle_phase';
  }
  if (input.activePlayer === 'opponent') {
    return 'opponent_turn';
  }
  return 'player_turn';
}

