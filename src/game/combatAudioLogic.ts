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

// =========================================================================
// AAAAA STUDIO MASTERING PRESETS, 6-ARENA ACOUSTIC IR PROFILES,
// DYNAMIC IMPACT BGM DUCKING & EXTRA DECK SUMMON CHOREOGRAPHY
// =========================================================================

export type AudioMasteringPresetId = 'imax_stadium' | 'cinema_warm' | 'headphone_3d';

export interface AudioMasteringPreset {
  id: AudioMasteringPresetId;
  title: string;
  shortDesc: string;
  subBassGainDb: number;
  clarityScoopDb: number;
  airPresenceDb: number;
  saturationDrive: number;
  reverbWetScale: number;
  stereoWidthScale: number;
  compressorThresholdDb: number;
  compressorRatio: number;
}

export const AUDIO_MASTERING_PRESETS: Record<AudioMasteringPresetId, AudioMasteringPreset> = {
  imax_stadium: {
    id: 'imax_stadium',
    title: 'Stade IMAX',
    shortDesc: 'Graves profonds, dynamique explosive & grande salle',
    subBassGainDb: 4.8,
    clarityScoopDb: -2.0,
    airPresenceDb: 3.4,
    saturationDrive: 0.3,
    reverbWetScale: 1.0,
    stereoWidthScale: 1.0,
    compressorThresholdDb: -14,
    compressorRatio: 3.4,
  },
  cinema_warm: {
    id: 'cinema_warm',
    title: 'Cinéma Velouté',
    shortDesc: 'Chaleur analogique douce & aigus soyeux',
    subBassGainDb: 3.6,
    clarityScoopDb: -1.4,
    airPresenceDb: 1.4,
    saturationDrive: 0.42,
    reverbWetScale: 0.88,
    stereoWidthScale: 0.85,
    compressorThresholdDb: -15,
    compressorRatio: 3.0,
  },
  headphone_3d: {
    id: 'headphone_3d',
    title: 'Casque 3D Spatial',
    shortDesc: 'Scène stéréo élargie & précision cristalline',
    subBassGainDb: 2.8,
    clarityScoopDb: -2.4,
    airPresenceDb: 4.2,
    saturationDrive: 0.2,
    reverbWetScale: 1.18,
    stereoWidthScale: 1.24,
    compressorThresholdDb: -13,
    compressorRatio: 3.8,
  },
};

export function getAudioMasteringPreset(id: AudioMasteringPresetId): AudioMasteringPreset {
  return AUDIO_MASTERING_PRESETS[id] ?? AUDIO_MASTERING_PRESETS.imax_stadium;
}

export interface ArenaAcousticProfile {
  skinId: string;
  label: string;
  decaySec: number;
  preDelayMs: number;
  wetMix: number;
  highCutHz: number;
  lowCutHz: number;
  shimmer: number;
  earlyReflectionDensity: number;
}

export function getArenaAcousticProfile(skinId: string): ArenaAcousticProfile {
  switch (skinId) {
    case 'kaibacorp_cyan':
      return {
        skinId,
        label: 'Stade Aérien KaibaCorp',
        decaySec: 0.92,
        preDelayMs: 24,
        wetMix: 0.19,
        highCutHz: 6800,
        lowCutHz: 150,
        shimmer: 0.28,
        earlyReflectionDensity: 0.55,
      };
    case 'shadow_realm_void':
      return {
        skinId,
        label: 'Abysse Dimensionnel',
        decaySec: 2.35,
        preDelayMs: 36,
        wetMix: 0.32,
        highCutHz: 2900,
        lowCutHz: 95,
        shimmer: 0.48,
        earlyReflectionDensity: 0.85,
      };
    case 'battle_city_crimson':
      return {
        skinId,
        label: 'Forge Volcanique d’Obsidienne',
        decaySec: 1.38,
        preDelayMs: 18,
        wetMix: 0.25,
        highCutHz: 3600,
        lowCutHz: 110,
        shimmer: 0.18,
        earlyReflectionDensity: 0.78,
      };
    case 'cyber_dome':
      return {
        skinId,
        label: 'Chambre Quantique Orbitale',
        decaySec: 1.05,
        preDelayMs: 14,
        wetMix: 0.23,
        highCutHz: 8400,
        lowCutHz: 185,
        shimmer: 0.55,
        earlyReflectionDensity: 0.64,
      };
    case 'nordic_frost':
      return {
        skinId,
        label: 'Cathédrale de Glace Boréale',
        decaySec: 1.92,
        preDelayMs: 28,
        wetMix: 0.29,
        highCutHz: 9200,
        lowCutHz: 165,
        shimmer: 0.64,
        earlyReflectionDensity: 0.72,
      };
    case 'pharaoh_sanctuary':
    case 'millennium_gold':
    default:
      return {
        skinId,
        label: 'Grand Temple de Grès',
        decaySec: 1.62,
        preDelayMs: 22,
        wetMix: 0.26,
        highCutHz: 4800,
        lowCutHz: 120,
        shimmer: 0.32,
        earlyReflectionDensity: 0.74,
      };
  }
}

export type ImpactDuckSeverity = 'normal' | 'boss' | 'god' | 'lethal';

export interface ImpactDuckingEnvelope {
  severity: ImpactDuckSeverity;
  duckScale: number;
  attackMs: number;
  holdMs: number;
  releaseMs: number;
}

export function computeImpactDuckingEnvelope(
  severity: ImpactDuckSeverity
): ImpactDuckingEnvelope {
  switch (severity) {
    case 'lethal':
      return {
        severity,
        duckScale: 0.16,
        attackMs: 22,
        holdMs: 780,
        releaseMs: 1350,
      };
    case 'god':
      return {
        severity,
        duckScale: 0.28,
        attackMs: 28,
        holdMs: 620,
        releaseMs: 1100,
      };
    case 'boss':
      return {
        severity,
        duckScale: 0.46,
        attackMs: 32,
        holdMs: 380,
        releaseMs: 760,
      };
    case 'normal':
    default:
      return {
        severity: 'normal',
        duckScale: 0.72,
        attackMs: 40,
        holdMs: 180,
        releaseMs: 460,
      };
  }
}

export type ExtraSummonCategory = 'FUSION' | 'SYNCHRO' | 'XYZ' | 'LINK' | 'RITUAL';

export interface ExtraSummonAudioLayer {
  assetKey:
    | 'sfx_magic_sweep'
    | 'sfx_electric_surge'
    | 'sfx_crystal_chime'
    | 'sfx_mystic_rumble'
    | 'sfx_heavy_punch'
    | 'sfx_laser'
    | 'sfx_power_up'
    | 'sfx_glass'
    | 'sfx_lightning_blast'
    | 'sfx_ui_click';
  delayMs: number;
  durationSec: number;
  startRate: number;
  endRate: number;
  panOffset: number;
  volume: number;
  filterType?: 'lowpass' | 'highpass' | 'bandpass';
  startFreq?: number;
  endFreq?: number;
  q?: number;
}

export interface ExtraSummonAudioPlan {
  category: ExtraSummonCategory;
  signatureLabel: string;
  duckSeverity: ImpactDuckSeverity;
  layers: ExtraSummonAudioLayer[];
}

export function computeExtraSummonAudioPlan(
  category: ExtraSummonCategory
): ExtraSummonAudioPlan {
  switch (category) {
    case 'FUSION':
      return {
        category,
        signatureLabel: 'Vortex de Polymérisation',
        duckSeverity: 'boss',
        layers: [
          {
            assetKey: 'sfx_magic_sweep',
            delayMs: 0,
            durationSec: 0.85,
            startRate: 0.72,
            endRate: 1.48,
            panOffset: -0.58,
            volume: 0.62,
            filterType: 'bandpass',
            startFreq: 380,
            endFreq: 3200,
            q: 2.0,
          },
          {
            assetKey: 'sfx_electric_surge',
            delayMs: 70,
            durationSec: 0.78,
            startRate: 0.88,
            endRate: 1.56,
            panOffset: 0.58,
            volume: 0.58,
            filterType: 'bandpass',
            startFreq: 620,
            endFreq: 3600,
            q: 1.6,
          },
          {
            assetKey: 'sfx_heavy_punch',
            delayMs: 260,
            durationSec: 0.52,
            startRate: 0.56,
            endRate: 0.38,
            panOffset: 0,
            volume: 0.76,
            filterType: 'lowpass',
            startFreq: 220,
            endFreq: 85,
          },
          {
            assetKey: 'sfx_crystal_chime',
            delayMs: 280,
            durationSec: 0.9,
            startRate: 1.26,
            endRate: 1.498,
            panOffset: 0,
            volume: 0.56,
          },
        ],
      };

    case 'SYNCHRO':
      return {
        category,
        signatureLabel: 'Anneaux d’Harmonie Synchro',
        duckSeverity: 'boss',
        layers: [
          {
            assetKey: 'sfx_crystal_chime',
            delayMs: 0,
            durationSec: 0.45,
            startRate: 1.0,
            endRate: 1.12,
            panOffset: -0.5,
            volume: 0.5,
          },
          {
            assetKey: 'sfx_crystal_chime',
            delayMs: 110,
            durationSec: 0.45,
            startRate: 1.26,
            endRate: 1.38,
            panOffset: 0,
            volume: 0.54,
          },
          {
            assetKey: 'sfx_crystal_chime',
            delayMs: 220,
            durationSec: 0.65,
            startRate: 1.5,
            endRate: 1.995,
            panOffset: 0.5,
            volume: 0.6,
          },
          {
            assetKey: 'sfx_power_up',
            delayMs: 60,
            durationSec: 0.72,
            startRate: 0.84,
            endRate: 1.72,
            panOffset: 0,
            volume: 0.56,
            filterType: 'highpass',
            startFreq: 680,
            endFreq: 2600,
          },
          {
            assetKey: 'sfx_glass',
            delayMs: 310,
            durationSec: 0.65,
            startRate: 1.36,
            endRate: 1.18,
            panOffset: 0,
            volume: 0.48,
            filterType: 'highpass',
            startFreq: 1400,
          },
        ],
      };

    case 'XYZ':
      return {
        category,
        signatureLabel: 'Réseau de Superposition Xyz',
        duckSeverity: 'boss',
        layers: [
          {
            assetKey: 'sfx_mystic_rumble',
            delayMs: 0,
            durationSec: 0.92,
            startRate: 1.24,
            endRate: 0.44,
            panOffset: 0,
            volume: 0.72,
            filterType: 'lowpass',
            startFreq: 1450,
            endFreq: 140,
          },
          {
            assetKey: 'sfx_heavy_punch',
            delayMs: 220,
            durationSec: 0.68,
            startRate: 0.48,
            endRate: 0.34,
            panOffset: 0,
            volume: 0.84,
            filterType: 'lowpass',
            startFreq: 200,
            endFreq: 75,
          },
          {
            assetKey: 'sfx_lightning_blast',
            delayMs: 250,
            durationSec: 0.88,
            startRate: 0.88,
            endRate: 1.14,
            panOffset: 0.35,
            volume: 0.64,
          },
        ],
      };

    case 'LINK':
      return {
        category,
        signatureLabel: 'Circuit Optique Lien',
        duckSeverity: 'boss',
        layers: [
          {
            assetKey: 'sfx_ui_click',
            delayMs: 0,
            durationSec: 0.14,
            startRate: 1.12,
            endRate: 1.12,
            panOffset: -0.6,
            volume: 0.48,
          },
          {
            assetKey: 'sfx_ui_click',
            delayMs: 85,
            durationSec: 0.14,
            startRate: 1.34,
            endRate: 1.34,
            panOffset: 0,
            volume: 0.52,
          },
          {
            assetKey: 'sfx_ui_click',
            delayMs: 170,
            durationSec: 0.14,
            startRate: 1.58,
            endRate: 1.58,
            panOffset: 0.6,
            volume: 0.56,
          },
          {
            assetKey: 'sfx_laser',
            delayMs: 195,
            durationSec: 0.62,
            startRate: 1.05,
            endRate: 1.62,
            panOffset: 0,
            volume: 0.68,
            filterType: 'bandpass',
            startFreq: 950,
            endFreq: 4200,
            q: 2.2,
          },
          {
            assetKey: 'sfx_electric_surge',
            delayMs: 240,
            durationSec: 0.68,
            startRate: 1.18,
            endRate: 0.92,
            panOffset: 0,
            volume: 0.58,
          },
        ],
      };

    case 'RITUAL':
    default:
      return {
        category: 'RITUAL',
        signatureLabel: 'Incantation Rituelle Sacrée',
        duckSeverity: 'boss',
        layers: [
          {
            assetKey: 'sfx_mystic_rumble',
            delayMs: 0,
            durationSec: 1.05,
            startRate: 0.64,
            endRate: 0.92,
            panOffset: -0.35,
            volume: 0.66,
            filterType: 'lowpass',
            startFreq: 240,
            endFreq: 980,
          },
          {
            assetKey: 'sfx_magic_sweep',
            delayMs: 110,
            durationSec: 0.95,
            startRate: 0.84,
            endRate: 1.24,
            panOffset: 0.35,
            volume: 0.62,
          },
          {
            assetKey: 'sfx_crystal_chime',
            delayMs: 260,
            durationSec: 0.92,
            startRate: 1.12,
            endRate: 1.498,
            panOffset: 0,
            volume: 0.56,
          },
        ],
      };
  }
}


