import { CardDefinition, CardRarity } from './types';

export interface CardRevealPlan {
  actualRarity: CardRarity;
  initialAuraRarity: CardRarity;
  isFakeOutUpgrade: boolean;
  riserDurationMs: number;
  flipDurationMs: number;
  triggersSlowMo: boolean;
  spawns3DHologram: boolean;
  cameraShakeStrength: number;
  fovWarpDegrees: number;
}

/**
 * Pure deterministic/seeded planner for dynamic booster card reveal pacing & Fake-Out suspense:
 * - N / R: Fast, snappy flip with zero riser wait
 * - SR: Brief energetic aura pulse
 * - UR / SHR: Progressive tension riser, slow-motion time-dilation, FOV warp, 3D monster hologram burst,
 *   and Evolutive Fake-Out Aura Upgrade (starts as R/SR before fracturing into UR/SHR!).
 */
export function planPackCardReveal(
  card: CardDefinition,
  cardIndex: number,
  seedRoll?: number
): CardRevealPlan {
  const actualRarity = card.rarity;
  const roll =
    seedRoll !== undefined
      ? seedRoll
      : ((card.passcode * 31 + (cardIndex + 1) * 17) % 100) / 100;

  if (actualRarity === 'FAN') {
    const isFakeOut = roll < 0.72;
    return {
      actualRarity,
      initialAuraRarity: isFakeOut ? (roll < 0.35 ? 'SR' : 'UR') : 'SHR',
      isFakeOutUpgrade: isFakeOut,
      riserDurationMs: isFakeOut ? 840 : 680,
      flipDurationMs: 440,
      triggersSlowMo: true,
      spawns3DHologram: card.category !== 'SPELL' && card.category !== 'TRAP',
      cameraShakeStrength: 1.0,
      fovWarpDegrees: 17,
    };
  }

  if (actualRarity === 'SHR') {
    const isFakeOut = roll < 0.65;
    return {
      actualRarity,
      initialAuraRarity: isFakeOut ? (roll < 0.32 ? 'R' : 'SR') : 'UR',
      isFakeOutUpgrade: isFakeOut,
      riserDurationMs: isFakeOut ? 780 : 620,
      flipDurationMs: 420,
      triggersSlowMo: true,
      spawns3DHologram: card.category !== 'SPELL' && card.category !== 'TRAP',
      cameraShakeStrength: 1.0,
      fovWarpDegrees: 15,
    };
  }

  if (actualRarity === 'UR') {
    const isFakeOut = roll < 0.55;
    return {
      actualRarity,
      initialAuraRarity: isFakeOut ? 'SR' : 'UR',
      isFakeOutUpgrade: isFakeOut,
      riserDurationMs: isFakeOut ? 680 : 480,
      flipDurationMs: 360,
      triggersSlowMo: true,
      spawns3DHologram: card.category !== 'SPELL' && card.category !== 'TRAP',
      cameraShakeStrength: 0.78,
      fovWarpDegrees: 11,
    };
  }

  if (actualRarity === 'SR') {
    return {
      actualRarity,
      initialAuraRarity: 'SR',
      isFakeOutUpgrade: false,
      riserDurationMs: 0,
      flipDurationMs: 260,
      triggersSlowMo: false,
      spawns3DHologram: false,
      cameraShakeStrength: 0.35,
      fovWarpDegrees: 4.5,
    };
  }

  if (actualRarity === 'R') {
    return {
      actualRarity,
      initialAuraRarity: 'R',
      isFakeOutUpgrade: false,
      riserDurationMs: 0,
      flipDurationMs: 185,
      triggersSlowMo: false,
      spawns3DHologram: false,
      cameraShakeStrength: 0.12,
      fovWarpDegrees: 1.5,
    };
  }

  return {
    actualRarity: 'N',
    initialAuraRarity: 'N',
    isFakeOutUpgrade: false,
    riserDurationMs: 0,
    flipDurationMs: 155,
    triggersSlowMo: false,
    spawns3DHologram: false,
    cameraShakeStrength: 0,
    fovWarpDegrees: 0,
  };
}
