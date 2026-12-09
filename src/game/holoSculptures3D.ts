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

export interface HoloSculptBlueprint {
  cardId: string;
  morphology: HoloMorphologyId;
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
}

export interface ArticulatedHoloParts {
  root: THREE.Group;
  bodyGroup?: THREE.Group;
  headGroup?: THREE.Object3D;
  headBaseY?: number;
  extraHeadGroups?: THREE.Object3D[];
  jawMesh?: THREE.Object3D;
  extraJaws?: THREE.Object3D[];
  torsoMesh?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  weaponGroup?: THREE.Object3D;
  tailOrCape?: THREE.Object3D;
  haloRing?: THREE.Object3D;
  clockHands?: THREE.Object3D[];
  uniforms: SolidVisionUniforms;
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
}

/**
 * Analyzes a card's visual identity, archetype, attribute, level, and lore/effect text
 * to produce a deterministic 3D Solid-Vision hologram blueprint.
 */
export function getHoloSculptBlueprint(card: CardDefinition): HoloSculptBlueprint {
  const id = card.id.toLowerCase();
  const name = card.name.toLowerCase();
  const lore = `${card.loreText} ${card.effectText}`.toLowerCase();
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

/**
 * Creates a Solid-Vision PBR Material with real 3D lighting, specular reflections,
 * depthWrite=true sculptural solidity, AND an injected KaibaCorp Holographic Fresnel Rim + Scanline pass.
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
  } = {}
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: opts.metalness ?? 0.45,
    roughness: opts.roughness ?? 0.35,
    emissive: new THREE.Color(opts.emissive ?? colorHex),
    emissiveIntensity: opts.emissiveIntensity ?? 0.08,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTime = uniforms.uHoloTime;
    shader.uniforms.uHoloRimColor = uniforms.uHoloRimColor;
    shader.uniforms.uHoloRimIntensity = uniforms.uHoloRimIntensity;
    shader.uniforms.uHoloGlitch = uniforms.uHoloGlitch;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform float uHoloGlitch;
        varying float vHoloWorldY;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (uHoloGlitch > 0.01) {
          float gSlice = sin(transformed.y * 28.0 + uHoloTime * 26.0) * step(0.6, fract(uHoloTime * 4.1));
          transformed.x += gSlice * 0.08 * uHoloGlitch;
        }`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vHoloWorldY = (modelMatrix * vec4(transformed, 1.0)).y;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHoloTime;
        uniform vec3 uHoloRimColor;
        uniform float uHoloRimIntensity;
        uniform float uHoloGlitch;
        varying float vHoloWorldY;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float holoNdv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        float holoFresnel = pow(1.0 - holoNdv, 2.85);
        float holoScan = 0.90 + 0.10 * sin(vHoloWorldY * 46.0 - uHoloTime * 7.5);
        float holoSweep = smoothstep(0.95, 1.0, sin(vHoloWorldY * 4.2 - uHoloTime * 2.3));
        vec3 holoRimCol = mix(uHoloRimColor, vec3(1.0, 0.25, 0.35), clamp(uHoloGlitch * 0.8, 0.0, 0.8));
        totalEmissiveRadiance += holoRimCol * (holoFresnel * uHoloRimIntensity * 0.72 + holoSweep * 0.22 + uHoloGlitch * 0.38);
        diffuseColor.rgb *= holoScan;`
      );
  };
  mat.customProgramCacheKey = () => 'solid_vision_pbr_holo_v2';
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

  // Wing elbow thumb claw
  const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.2, 5), clawMat);
  thumbClaw.position.set(span * 0.46, height * 0.68, 0.02);
  thumbClaw.rotation.z = -0.35;
  wing.add(thumbClaw);

  // Radiating wing-finger ribs
  const ribTargets = [
    new THREE.Vector3(span * 0.92, height * 0.34, -0.12),
    new THREE.Vector3(span * 0.68, -height * 0.08, -0.08),
    new THREE.Vector3(span * 0.38, -height * 0.3, -0.05),
  ];
  const elbow = new THREE.Vector3(span * 0.46, height * 0.58, -0.06);
  for (const target of ribTargets) {
    const ribCurve = new THREE.CatmullRomCurve3([elbow, target]);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 6, 0.024, 5, false), boneMat);
    wing.add(rib);
  }

  // Sculpted beveled wing membrane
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

  return wing;
}

/**
 * Helper: Builds a sculpted, menacing 3D Dragon Head facing +Z with cranium, angular snout,
 * glowing eyes, articulated hinged lower jaw with fangs, and swept-back horns/crests.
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

  // Cranium / Brow ridge
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.38), primaryMat);
  skull.position.set(0, 0.04, 0);
  head.add(skull);

  // Tapered upper snout pointing +Z
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.46, 5), primaryMat);
  snout.rotation.x = Math.PI * 0.5;
  snout.rotation.y = Math.PI * 0.2;
  snout.position.set(0, 0.03, 0.36);
  head.add(snout);

  // Nose ridge crest
  const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), hornMat);
  noseHorn.position.set(0, 0.15, 0.38);
  noseHorn.rotation.x = -0.45;
  head.add(noseHorn);

  // Blazing glowing dragon eyes (slanted fierce brow!)
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.scale.set(0.75, 0.65, 1.35);
    eye.position.set(s * 0.14, 0.08, 0.15);
    head.add(eye);

    // Swept-back twin dragon crest horns
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.12, 0.12, -0.06),
      new THREE.Vector3(s * 0.22, 0.24, -0.28),
      new THREE.Vector3(s * 0.28, 0.34, -0.54),
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 8, 0.042, 5, false), hornMat);
    head.add(horn);

    // Lower cheek fin
    const cheekFin = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 4), secondaryMat);
    cheekFin.position.set(s * 0.17, -0.04, -0.14);
    cheekFin.rotation.x = -Math.PI * 0.42;
    cheekFin.rotation.z = s * -0.35;
    head.add(cheekFin);
  }

  // Articulated Hinged Lower Jaw + White Fangs
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.06, 0.08);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.42), secondaryMat);
  jawMesh.position.set(0, -0.03, 0.2);
  jawGroup.add(jawMesh);

  for (const s of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.1, 4), hornMat);
    fang.position.set(s * 0.08, 0.05, 0.34);
    jawGroup.add(fang);
  }

  if (doubleJaw) {
    // Slifer's iconic second thunder mouth underneath!
    const lowerThunderJaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.36), primaryMat);
    lowerThunderJaw.position.set(0, -0.19, 0.16);
    lowerThunderJaw.rotation.x = 0.25;
    jawGroup.add(lowerThunderJaw);

    const thunderCore = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
    thunderCore.position.set(0, -0.11, 0.22);
    jawGroup.add(thunderCore);
  }

  head.add(jawGroup);
  return { group: head, jaw: jawGroup };
}

/**
 * Builds a complete, volumetric, multi-part (15 to 38 meshes) Solid-Vision 3D Monster Sculpture
 * with PBR lighting + Fresnel holographic rim/scanlines and ZERO obscuring 2D card billboard.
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
  const uniforms: SolidVisionUniforms = {
    uHoloTime: { value: 0 },
    uHoloRimColor: { value: new THREE.Color(palette.holoRim) },
    uHoloRimIntensity: { value: 1.05 },
    uHoloGlitch: { value: baseGlitch },
  };

  // Distinct PBR material tiers (varied metalness & roughness >= 0.25 contrast!)
  const primaryMat = createSolidVisionPbrMaterial(palette.primary, uniforms, {
    metalness: palette.primaryMetal,
    roughness: palette.primaryRough,
    emissive: palette.primary,
    emissiveIntensity: 0.16,
  });
  const secondaryMat = createSolidVisionPbrMaterial(palette.secondary, uniforms, {
    metalness: Math.min(0.9, palette.primaryMetal + 0.12),
    roughness: Math.min(0.85, palette.primaryRough + 0.28),
    emissive: palette.secondary,
    emissiveIntensity: 0.12,
  });
  const accentMat = createSolidVisionPbrMaterial(palette.accent, uniforms, {
    metalness: 0.85,
    roughness: 0.2,
    emissive: palette.accent,
    emissiveIntensity: 0.28,
  });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.glow),
    emissive: new THREE.Color(palette.glow),
    emissiveIntensity: 2.4,
    roughness: 0.1,
    metalness: 0.1,
  });
  const membraneMat = createSolidVisionPbrMaterial(palette.membrane, uniforms, {
    metalness: 0.2,
    roughness: 0.25,
    emissive: palette.membrane,
    emissiveIntensity: 0.62,
    transparent: true,
    opacity: 0.74,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const darkMat = createSolidVisionPbrMaterial('#0f172a', uniforms, {
    metalness: 0.2,
    roughness: 0.72,
    emissive: '#020617',
    emissiveIntensity: 0.04,
  });

  // Heroic 3/4 Stance facing the camera/center of the duel field so every 3D monster's face, eyes,
  // jaws, weapons, and spread wings are unmistakably readable from the default camera AND 360° orbit!
  if (isPlayerOwner) {
    // Player group already has rotation.y = Math.PI; adding Math.PI ± 0.48 faces diagonally toward viewer/center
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

      // Gold Armored Chest Trim & Shoulder Mantle
      const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.32), secondaryMat);
      chestTrim.position.set(0, 1.24, 0.04);
      bodyGroup.add(chestTrim);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 7, 16), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.44, 0.02);
      bodyGroup.add(collar);

      for (const s of [-1, 1]) {
        const shoulder = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 5), accentMat);
        shoulder.position.set(s * 0.38, 1.42, 0);
        shoulder.rotation.z = s * -0.95;
        bodyGroup.add(shoulder);
      }

      // Head + Glowing Arcane Eyes + Iconic Tall Curved Pointed Wizard Hat!
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.05);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), secondaryMat);
      headGroup.add(face);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.072, 0.02, 0.16);
        headGroup.add(eye);
      }

      // Flared Hat Brim + Tall Curved Pointed Wizard Hat Cone
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.045, 14), accentMat);
      brim.position.set(0, 0.14, 0);
      brim.rotation.x = -0.14;
      headGroup.add(brim);

      const hatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.16, 0),
        new THREE.Vector3(0, 0.56, -0.06),
        new THREE.Vector3(0, 0.88, -0.26),
      ]);
      const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 10), primaryMat);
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

      // Fierce Horned Minotaur / Predator Head
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 1.66, 0.16);
      const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.42), primaryMat);
      headGroup.add(headMesh);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.26), secondaryMat);
      snout.position.set(0, -0.06, 0.26);
      headGroup.add(snout);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeGlowMat);
        eye.position.set(s * 0.12, 0.06, 0.22);
        headGroup.add(eye);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46, 5), accentMat);
        horn.position.set(s * 0.24, 0.22, 0.02);
        horn.rotation.z = s * -0.62;
        horn.rotation.x = 0.25;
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
  }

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
 * Continuous idle & combat animation for the bespoke 3D sculpted hologram parts:
 * breathing chest, flapping wings, roaring jaws (all 3 heads on Ultimate Dragon!),
 * swaying weapons, spinning halos, and clock hands.
 */
export function animateBespoke3DHologram(
  parts: ArticulatedHoloParts,
  blueprint: HoloSculptBlueprint,
  elapsed: number,
  zoneIndex: number,
  isAttacking: boolean
): void {
  const phase = elapsed * blueprint.breathingRate + zoneIndex * 1.1;
  const breath = Math.sin(phase);
  const wingFlap = Math.sin(phase * (isAttacking ? 3.2 : 1.45));

  if (parts.torsoMesh) {
    const s = 1 + breath * 0.032;
    parts.torsoMesh.scale.set(s, 1 + breath * 0.025, s);
  }

  if (parts.headGroup && parts.headBaseY !== undefined) {
    parts.headGroup.position.y = parts.headBaseY + breath * 0.038;
    parts.headGroup.rotation.x = isAttacking ? 0.22 : breath * 0.075;
  }

  if (parts.extraHeadGroups) {
    parts.extraHeadGroups.forEach((h, idx) => {
      const altPhase = phase + (idx === 0 ? 1.3 : 2.6);
      h.rotation.x = isAttacking ? 0.24 : Math.sin(altPhase) * 0.095;
      h.rotation.z = Math.cos(altPhase * 0.7) * 0.06;
    });
  }

  if (parts.jawMesh) {
    parts.jawMesh.rotation.x = isAttacking ? 0.42 : Math.max(0, breath) * 0.18;
  }
  if (parts.extraJaws) {
    parts.extraJaws.forEach((j, idx) => {
      const altBreath = Math.sin(phase + (idx + 1) * 1.4);
      j.rotation.x = isAttacking ? 0.4 : Math.max(0, altBreath) * 0.16;
    });
  }

  if (parts.leftWing) {
    parts.leftWing.rotation.y = -0.34 + wingFlap * (isAttacking ? 0.42 : 0.2);
    parts.leftWing.rotation.z = wingFlap * 0.09;
  }

  if (parts.rightWing) {
    parts.rightWing.rotation.y = 0.34 - wingFlap * (isAttacking ? 0.42 : 0.2);
    parts.rightWing.rotation.z = -wingFlap * 0.09;
  }

  if (parts.leftArm) {
    parts.leftArm.rotation.x = isAttacking ? -0.52 : breath * 0.12;
  }

  if (parts.rightArm) {
    parts.rightArm.rotation.x = isAttacking ? -0.48 : -breath * 0.1;
  }

  if (parts.weaponGroup) {
    parts.weaponGroup.rotation.z = -0.26 + Math.cos(phase * 0.9) * 0.075;
    parts.weaponGroup.rotation.x = isAttacking ? 0.58 : 0.22 + breath * 0.06;
  }

  if (parts.tailOrCape) {
    parts.tailOrCape.rotation.y = Math.sin(phase * 0.8) * 0.1;
  }

  if (parts.haloRing) {
    parts.haloRing.rotation.z = elapsed * 0.9;
  }

  if (parts.clockHands && parts.clockHands.length >= 2) {
    parts.clockHands[0].rotation.z = -elapsed * 1.4;
    parts.clockHands[1].rotation.z = -elapsed * 0.35;
  }
}
