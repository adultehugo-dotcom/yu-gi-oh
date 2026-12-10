import { CardDefinition, CardRarity } from './types';

export interface RareCeremonyActSpec {
  actNumber: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  startMs: number;
  endMs: number;
}

export interface RareCeremonySpec {
  rarity: 'SHR' | 'FAN';
  totalDurationMs: number;
  acts: [RareCeremonyActSpec, RareCeremonyActSpec, RareCeremonyActSpec, RareCeremonyActSpec];
}

export const SHR_CEREMONY_SPEC: RareCeremonySpec = {
  rarity: 'SHR',
  totalDurationMs: 6500,
  acts: [
    {
      actNumber: 1,
      title: 'ÉCLIPSE DU MILLENNIUM',
      subtitle: 'Extinction gravitationnelle & sceau d’Horus',
      startMs: 0,
      endMs: 1500,
    },
    {
      actNumber: 2,
      title: 'ALIGNEMENT DES 7 RELIQUES',
      subtitle: 'Convergence orbitale des hiéroglyphes sacrés',
      startMs: 1500,
      endMs: 3400,
    },
    {
      actNumber: 3,
      title: 'BRISURE DU SCEAU DIMENSIONNEL',
      subtitle: 'Fracture en éclats de verre prismatique',
      startMs: 3400,
      endMs: 5200,
    },
    {
      actNumber: 4,
      title: 'ÉPIPHANIE STARLIGHT HOLO',
      subtitle: 'Pluie d’étoiles & couronne irisée 360°',
      startMs: 5200,
      endMs: 6500,
    },
  ],
};

export const FAN_CEREMONY_SPEC: RareCeremonySpec = {
  rarity: 'FAN',
  totalDurationMs: 7500,
  acts: [
    {
      actNumber: 1,
      title: 'ANOMALIE TEMPORELLE',
      subtitle: 'Inversion chromatique & alerte du Nexus',
      startMs: 0,
      endMs: 1800,
    },
    {
      actNumber: 2,
      title: 'TESSERACT DU MULTIVERS',
      subtitle: 'Ouverture de l’hypercube émeraude-or 4D',
      startMs: 1800,
      endMs: 4100,
    },
    {
      actNumber: 3,
      title: 'FORGE DES CRÉATEURS',
      subtitle: 'Convergence des rayons sacrés & gravure runique',
      startMs: 4100,
      endMs: 6100,
    },
    {
      actNumber: 4,
      title: 'ASCENSION RELIQUE DU MULTIVERS',
      subtitle: 'Supernova émeraude & sceau authentifié',
      startMs: 6100,
      endMs: 7500,
    },
  ],
};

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
  ceremonySpec?: RareCeremonySpec;
}

/**
 * Pure deterministic/seeded planner for dynamic booster card reveal pacing & Fake-Out suspense:
 * - N / R: Fast, snappy flip with zero riser wait
 * - SR: Brief energetic aura pulse
 * - UR: Progressive tension riser, slow-motion time-dilation, FOV warp, 3D monster hologram burst
 * - SHR: 6.5s 4-Act "Brisure du Sceau Dimensionnel du Millennium"
 * - FAN: 7.5s 4-Act "Convergence de la Forge du Multivers"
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
      riserDurationMs: FAN_CEREMONY_SPEC.totalDurationMs,
      flipDurationMs: 520,
      triggersSlowMo: true,
      spawns3DHologram: card.category !== 'SPELL' && card.category !== 'TRAP',
      cameraShakeStrength: 1.0,
      fovWarpDegrees: 19,
      ceremonySpec: FAN_CEREMONY_SPEC,
    };
  }

  if (actualRarity === 'SHR') {
    const isFakeOut = roll < 0.65;
    return {
      actualRarity,
      initialAuraRarity: isFakeOut ? (roll < 0.32 ? 'R' : 'SR') : 'UR',
      isFakeOutUpgrade: isFakeOut,
      riserDurationMs: SHR_CEREMONY_SPEC.totalDurationMs,
      flipDurationMs: 480,
      triggersSlowMo: true,
      spawns3DHologram: card.category !== 'SPELL' && card.category !== 'TRAP',
      cameraShakeStrength: 1.0,
      fovWarpDegrees: 16,
      ceremonySpec: SHR_CEREMONY_SPEC,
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
