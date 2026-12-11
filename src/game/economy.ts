import {
  ALL_CARDS,
  BOOSTER_PACKS,
  CARD_DATABASE,
  DECK_PRESETS,
  STARTER_EXTRA_DECK,
  STARTER_MAIN_DECK,
  getCard,
} from './cardDatabase';
import {
  ArenaSkinId,
  CardDefinition,
  CardRarity,
  CompanionId,
  DuelState,
  DuelistTitleId,
  FactionId,
  PlayerProfile,
  SavedReplay,
  SleeveSkinId,
  UserSettings,
} from './types';

const STORAGE_KEY = 'yugioh_holo_nexus_profile_v2';

export interface CosmeticShopItem {
  id: string;
  kind: 'ARENA' | 'SLEEVE' | 'COMPANION' | 'TITLE';
  skinId: ArenaSkinId | SleeveSkinId | CompanionId | DuelistTitleId;
  name: string;
  description: string;
  costGems: number;
  previewGradient: string;
  badgeText?: string;
}

export const DUELIST_TITLE_LABELS: Record<DuelistTitleId, string> = {
  initie_domino: 'Duelliste de Domino City',
  roi_des_jeux: 'Roi des Jeux · Pharaon',
  pdg_kaibacorp: 'Architecte Solid-Vision KaibaCorp',
  elu_des_dieux: 'Élu des Trois Dieux Égyptiens',
  seigneur_des_ombres: 'Maître du Royaume des Ombres',
};

export const ALL_UNIVERSE_ARENAS: ArenaSkinId[] = [
  'pharaoh_sanctuary',
  'kaibacorp_cyan',
  'shadow_realm_void',
  'battle_city_crimson',
  'cyber_dome',
  'nordic_frost',
];

export interface ArenaUniverseMeta {
  id: ArenaSkinId;
  name: string;
  title: string;
  universeTag: string;
  universe: string;
  shortDesc: string;
  accentHex: string;
  accent: string;
  icon: string;
  gradient: string;
}

export const ARENA_UNIVERSE_LABELS: Record<ArenaSkinId, ArenaUniverseMeta> = {
  pharaoh_sanctuary: {
    id: 'pharaoh_sanctuary',
    name: 'Sanctuaire Égyptien Millénaire',
    title: 'Sanctuaire Égyptien Millénaire',
    universeTag: 'ÉGYPTE ANTIQUE · THÈBES',
    universe: 'ÉGYPTE ANTIQUE · THÈBES',
    shortDesc: 'Pyramides dorées, obélisques gravés, torches sacrées & Anneau Solaire',
    accentHex: '#facc15',
    accent: '#facc15',
    icon: '𓂀',
    gradient: 'from-yellow-600 via-amber-500 to-stone-950',
  },
  kaibacorp_cyan: {
    id: 'kaibacorp_cyan',
    name: 'Toit Tour KaibaCorp',
    title: 'Toit Tour KaibaCorp',
    universeTag: 'DOMINO CITY · SOLID-VISION',
    universe: 'DOMINO CITY · SOLID-VISION',
    shortDesc: 'Gratte-ciels néon, héliport Solid-Vision, pylônes & anneaux radar cyan',
    accentHex: '#22d3ee',
    accent: '#22d3ee',
    icon: '◈',
    gradient: 'from-cyan-700 via-sky-500 to-slate-950',
  },
  shadow_realm_void: {
    id: 'shadow_realm_void',
    name: 'Royaume des Ombres Abyssal',
    title: 'Royaume des Ombres Abyssal',
    universeTag: 'DIMENSION INTERDITE · YAMIs',
    universe: 'DIMENSION INTERDITE · YAMIs',
    shortDesc: 'Îles rocheuses flottantes, chaînes astrales & vortex dimensionnel violet',
    accentHex: '#c084fc',
    accent: '#c084fc',
    icon: '☸',
    gradient: 'from-purple-900 via-fuchsia-700 to-slate-950',
  },
  battle_city_crimson: {
    id: 'battle_city_crimson',
    name: 'Sanctuaire Draconique Volcanique',
    title: 'Sanctuaire Draconique Volcanique',
    universeTag: 'FORGE D’OBSIDIENNE · MAGMA',
    universe: 'FORGE D’OBSIDIENNE · MAGMA',
    shortDesc: 'Rivières de lave en fusion, crocs d’obsidienne & autel draconique ardent',
    accentHex: '#f43f5e',
    accent: '#f43f5e',
    icon: '🜂',
    gradient: 'from-rose-700 via-orange-600 to-stone-950',
  },
  cyber_dome: {
    id: 'cyber_dome',
    name: 'Citadelle Spatiale Cyber-Numérique',
    title: 'Citadelle Spatiale Cyber-Numérique',
    universeTag: 'ORBITE QUANTIQUE · NEXUS',
    universe: 'ORBITE QUANTIQUE · NEXUS',
    shortDesc: 'Station orbitale, hypercubes quantiques, lasers émeraude & nébuleuse',
    accentHex: '#10b981',
    accent: '#10b981',
    icon: '⬡',
    gradient: 'from-emerald-700 via-teal-500 to-slate-950',
  },
  nordic_frost: {
    id: 'nordic_frost',
    name: 'Temple Glacé Nordique d’Asgard',
    title: 'Temple Glacé Nordique d’Asgard',
    universeTag: 'BIFROST POLAIRE · ASGARD',
    universe: 'BIFROST POLAIRE · ASGARD',
    shortDesc: 'Cristaux de glace géants, piliers runiques & aurores boréales animées',
    accentHex: '#38bdf8',
    accent: '#38bdf8',
    icon: '❄',
    gradient: 'from-sky-600 via-indigo-500 to-slate-950',
  },
  millennium_gold: {
    id: 'millennium_gold',
    name: 'Colisée Classique du Millénaire',
    title: 'Colisée Classique du Millénaire',
    universeTag: 'ARÈNE CLASSIQUE · OR & LAPIS',
    universe: 'ARÈNE CLASSIQUE · OR & LAPIS',
    shortDesc: 'Tapis Master Duel gravé d’or égyptien et de lapis-lazuli royal',
    accentHex: '#eab308',
    accent: '#eab308',
    icon: '▲',
    gradient: 'from-amber-700 via-yellow-500 to-slate-950',
  },
};

export const COSMETIC_SHOP_ITEMS: CosmeticShopItem[] = [
  {
    id: 'arena_pharaoh_sanctuary',
    kind: 'ARENA',
    skinId: 'pharaoh_sanctuary',
    name: 'Sanctuaire Égyptien Millénaire 3D',
    description: 'Pyramides dorées, obélisques gravés, torches ardentes et Anneau Solaire.',
    costGems: 0,
    previewGradient: 'from-yellow-600 via-amber-500 to-stone-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_kaibacorp_cyan',
    kind: 'ARENA',
    skinId: 'kaibacorp_cyan',
    name: 'Toit Tour KaibaCorp 3D',
    description: 'Gratte-ciels néon de Domino City, héliport et hologrammes Solid-Vision.',
    costGems: 0,
    previewGradient: 'from-cyan-700 via-sky-500 to-slate-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_shadow_realm_void',
    kind: 'ARENA',
    skinId: 'shadow_realm_void',
    name: 'Royaume des Ombres Abyssal 3D',
    description: 'Îles rocheuses flottantes, chaînes astrales et portail dimensionnel violet.',
    costGems: 0,
    previewGradient: 'from-purple-900 via-fuchsia-700 to-slate-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_battle_city_crimson',
    kind: 'ARENA',
    skinId: 'battle_city_crimson',
    name: 'Sanctuaire Draconique Volcanique 3D',
    description: 'Rivières de lave en fusion, crocs d’obsidienne et braséros draconiques.',
    costGems: 0,
    previewGradient: 'from-rose-700 via-amber-500 to-slate-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_cyber_dome',
    kind: 'ARENA',
    skinId: 'cyber_dome',
    name: 'Citadelle Spatiale Cyber-Numérique 3D',
    description: 'Station orbitale quantique, hypercubes en rotation et nébuleuse stellaire.',
    costGems: 0,
    previewGradient: 'from-emerald-700 via-teal-500 to-slate-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_nordic_frost',
    kind: 'ARENA',
    skinId: 'nordic_frost',
    name: 'Temple Glacé Nordique 3D',
    description: 'Cristaux de glace géants, monolithes runiques et aurores boréales.',
    costGems: 0,
    previewGradient: 'from-sky-600 via-indigo-500 to-slate-950',
    badgeText: 'UNIVERS 3D',
  },
  {
    id: 'arena_millennium_gold',
    kind: 'ARENA',
    skinId: 'millennium_gold',
    name: 'Colisée Classique du Millénaire',
    description: 'Tapis Master Duel gravé d’or égyptien et de lapis-lazuli.',
    costGems: 0,
    previewGradient: 'from-amber-700 via-yellow-500 to-slate-950',
  },
  {
    id: 'sleeve_millennium_eye',
    kind: 'SLEEVE',
    skinId: 'millennium_eye',
    name: 'Dos Classique du Millénaire',
    description: 'Tourbillon originel Duel Monsters doré et bronze.',
    costGems: 0,
    previewGradient: 'from-amber-800 via-amber-600 to-stone-950',
  },
  {
    id: 'sleeve_kaiba_blue_eyes',
    kind: 'SLEEVE',
    skinId: 'kaiba_blue_eyes',
    name: 'Protège-Cartes KaibaCorp',
    description: 'Blindage bleu azur frappé du sceau du Dragon Blanc.',
    costGems: 250,
    previewGradient: 'from-sky-700 via-blue-500 to-slate-950',
  },
  {
    id: 'sleeve_dark_magician_sigil',
    kind: 'SLEEVE',
    skinId: 'dark_magician_sigil',
    name: 'Cercle du Magicien Sombre',
    description: 'Runes violettes arcaniques du sanctuaire du Pharaon.',
    costGems: 300,
    previewGradient: 'from-purple-700 via-fuchsia-600 to-slate-950',
  },
  {
    id: 'sleeve_egyptian_god_gold',
    kind: 'SLEEVE',
    skinId: 'egyptian_god_gold',
    name: 'Relique des Dieux Égyptiens',
    description: 'Foil holographique or pur gravé de l’Œil d’Oudjat.',
    costGems: 450,
    previewGradient: 'from-yellow-500 via-amber-400 to-amber-950',
    badgeText: 'COLLECTOR',
  },
  {
    id: 'sleeve_shadow_realm_purple',
    kind: 'SLEEVE',
    skinId: 'shadow_realm_purple',
    name: 'Sceau Maudit de Marik',
    description: 'Foil sombre irisé aux flammes du Royaume des Ombres.',
    costGems: 400,
    previewGradient: 'from-fuchsia-800 via-purple-600 to-black',
    badgeText: 'COLLECTOR',
  },
  {
    id: 'companion_kuriboh',
    kind: 'COMPANION',
    skinId: 'kuriboh',
    name: 'Compagnon 3D : Kuriboh',
    description: 'Mascotte holographique flottante qui réagit à vos invocations !',
    costGems: 280,
    previewGradient: 'from-amber-600 via-orange-500 to-stone-900',
  },
  {
    id: 'companion_bebe_dragon',
    kind: 'COMPANION',
    skinId: 'bebe_dragon',
    name: 'Compagnon 3D : Bébé Dragon',
    description: 'Dragonnet holographique de Joey qui accompagne votre plateau 3D.',
    costGems: 360,
    previewGradient: 'from-rose-600 via-orange-500 to-slate-900',
  },
  {
    id: 'companion_magicienne',
    kind: 'COMPANION',
    skinId: 'magicienne',
    name: 'Compagnon 3D : Orbe de la Magicienne',
    description: 'Cristal arcanique violet en lévitation près de votre Extra Deck.',
    costGems: 420,
    previewGradient: 'from-fuchsia-600 via-purple-500 to-slate-900',
  },
  {
    id: 'title_roi_des_jeux',
    kind: 'TITLE',
    skinId: 'roi_des_jeux',
    name: 'Titre : Roi des Jeux · Pharaon',
    description: 'Titre honorifique affiché en duel et dans le QG Battle City.',
    costGems: 300,
    previewGradient: 'from-amber-500 via-yellow-500 to-amber-950',
  },
  {
    id: 'title_pdg_kaibacorp',
    kind: 'TITLE',
    skinId: 'pdg_kaibacorp',
    name: 'Titre : Architecte Solid-Vision KaibaCorp',
    description: 'Insigne d’élite des ingénieurs holographiques de Seto Kaiba.',
    costGems: 300,
    previewGradient: 'from-cyan-500 via-blue-600 to-slate-950',
  },
  {
    id: 'title_elu_des_dieux',
    kind: 'TITLE',
    skinId: 'elu_des_dieux',
    name: 'Titre : Élu des Trois Dieux Égyptiens',
    description: 'Preuve de maîtrise suprême sur Slifer, Obelisk et Râ.',
    costGems: 500,
    previewGradient: 'from-yellow-400 via-red-500 to-blue-900',
  },
  {
    id: 'title_seigneur_des_ombres',
    kind: 'TITLE',
    skinId: 'seigneur_des_ombres',
    name: 'Titre : Maître du Royaume des Ombres',
    description: 'Aura redoutée des duellistes des ténèbres.',
    costGems: 380,
    previewGradient: 'from-purple-700 via-fuchsia-700 to-slate-950',
  },
];

export interface FactionMeta {
  id: FactionId;
  name: string;
  subtitle: string;
  accentHex: string;
  targetRep: number;
  signatureCardId: string;
}

export const FACTION_META: Record<FactionId, FactionMeta> = {
  kaibacorp: {
    id: 'kaibacorp',
    name: 'Division KaibaCorp',
    subtitle: 'Dragons Blancs & Technologie Solid-Vision',
    accentHex: '#22d3ee',
    targetRep: 100,
    signatureCardId: 'dragon_ultime_yeux_bleus',
  },
  millennium: {
    id: 'millennium',
    name: 'Ordre du Millénaire',
    subtitle: 'Magiciens Sombres, Exodia & Dieux Égyptiens',
    accentHex: '#eab308',
    targetRep: 100,
    signatureCardId: 'paladin_tenebres',
  },
  battle_city: {
    id: 'battle_city',
    name: 'Ligue Battle City',
    subtitle: 'Yeux Rouges, Jinzo & Maîtres Tacticiens',
    accentHex: '#f43f5e',
    targetRep: 100,
    signatureCardId: 'jinzo',
  },
};

export const DEFAULT_SETTINGS: UserSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  announcerEnabled: true,
  cinematicCam: true,
  highContrast: false,
  reducedMotion: false,
};

function buildStarterCollection(): Record<string, number> {
  const col: Record<string, number> = {};
  for (const id of [...STARTER_MAIN_DECK, ...STARTER_EXTRA_DECK]) {
    col[id] = (col[id] ?? 0) + 1;
  }
  // Ensure player has at least 2 of common staples and starter icons
  const bonusCards = [
    'dragon_blanc_yeux_bleus',
    'magicien_sombre',
    'dragon_noir_yeux_rouges',
    'bebe_dragon',
    'magicien_du_temps',
    'dragon_millenaire',
    'spadassin_flammes',
    'soldat_lustre_noir',
    'rituel_lustre_noir',
    'buster_blader',
    'chevalier_gaia',
    'seigneur_des_d',
    'yami',
    'trou_noir',
    'appel_etre_hante',
    'sangan',
    'exodia_tete',
    'exodia_bras_droit',
    'exodia_bras_gauche',
    'exodia_jambe_droite',
    'exodia_jambe_gauche',
  ];
  for (const id of bonusCards) {
    col[id] = Math.max(col[id] ?? 0, 1);
  }
  return col;
}

export const DEV_INITIAL_GEMS = 99999;
export const DEV_INITIAL_HOLO_DUST = 99999;

export function createInitialProfile(): PlayerProfile {
  return {
    duelistName: 'Yugi-Rival',
    gems: DEV_INITIAL_GEMS,
    holoDust: DEV_INITIAL_HOLO_DUST,
    devGrantApplied: true,
    level: 1,
    xp: 0,
    wins: 0,
    losses: 0,
    pityCounter: 0,
    collection: buildStarterCollection(),
    activeDeck: [...STARTER_MAIN_DECK],
    extraDeck: [...STARTER_EXTRA_DECK],
    defeatedStoryIds: [],
    solvedPuzzleIds: [],
    unlockedArenas: ['millennium_gold', ...ALL_UNIVERSE_ARENAS],
    equippedArena: 'pharaoh_sanctuary',
    arenaSelectionMode: 'random',
    unlockedSleeves: ['millennium_eye'],
    equippedSleeve: 'millennium_eye',
    unlockedCompanions: ['none'],
    equippedCompanion: 'none',
    unlockedTitles: ['initie_domino'],
    equippedTitle: 'initie_domino',
    factions: {
      kaibacorp: 20,
      millennium: 20,
      battle_city: 15,
    },
    tournamentWins: 0,
    draftWins: 0,
    replays: [],
    settings: { ...DEFAULT_SETTINGS },
    dailyQuests: [
      {
        id: 'q_play_duel',
        title: 'Disputer 1 Duel Holographique 3D',
        progress: 0,
        target: 1,
        rewardGems: 150,
        claimed: false,
      },
      {
        id: 'q_win_duel',
        title: 'Remporter 1 Victoire Battle City',
        progress: 0,
        target: 1,
        rewardGems: 250,
        claimed: false,
      },
      {
        id: 'q_open_pack',
        title: 'Déchirer 1 Booster Classique',
        progress: 0,
        target: 1,
        rewardGems: 120,
        claimed: false,
      },
      {
        id: 'q_summon_boss',
        title: 'Invoquer un Monstre Boss ou Dieu Égyptien',
        progress: 0,
        target: 1,
        rewardGems: 300,
        claimed: false,
      },
      {
        id: 'q_inspect_holo',
        title: 'Inspecter un Hologramme 3D avec la Caméra Libre',
        progress: 0,
        target: 1,
        rewardGems: 180,
        claimed: false,
      },
    ],
    seasonPassTier: 1,
    seasonPassXp: 20,
    winStreak: 0,
    bestWinStreak: 0,
    bestGauntletFloor: 0,
    millenniumPowersUsed: 0,
    godsSummoned: 0,
    exodiaWins: 0,
    packsOpened: 0,
    achievementsUnlocked: [],
    achievementsClaimed: [],
  };
}

/** Non-destructive Dev Mode grant: upgrades legacy saved profiles to at least 99,999 Gems & 99,999 Holo Dust */
export function applyDevResourcesMigration(profile: PlayerProfile): PlayerProfile {
  if (profile.devGrantApplied) return profile;
  return {
    ...profile,
    gems: Math.max(profile.gems ?? 0, DEV_INITIAL_GEMS),
    holoDust: Math.max(profile.holoDust ?? 0, DEV_INITIAL_HOLO_DUST),
    devGrantApplied: true,
  };
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createInitialProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const base = createInitialProfile();
    const merged: PlayerProfile = {
      ...base,
      ...parsed,
      devGrantApplied: Boolean(parsed.devGrantApplied),
      collection: { ...base.collection, ...(parsed.collection ?? {}) },
      factions: { ...base.factions, ...(parsed.factions ?? {}) },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      activeDeck:
        parsed.activeDeck && parsed.activeDeck.length >= 20
          ? parsed.activeDeck.filter((id) => Boolean(CARD_DATABASE[id]))
          : base.activeDeck,
      extraDeck:
        parsed.extraDeck && parsed.extraDeck.length > 0
          ? parsed.extraDeck.filter((id) => Boolean(CARD_DATABASE[id]))
          : base.extraDeck,
      dailyQuests: base.dailyQuests.map((baseQ) => {
        const existing = parsed.dailyQuests?.find((pq) => pq.id === baseQ.id);
        return existing ? { ...baseQ, ...existing } : baseQ;
      }),
      unlockedArenas: Array.from(
        new Set(['millennium_gold', ...ALL_UNIVERSE_ARENAS, ...(parsed.unlockedArenas ?? [])])
      ),
      arenaSelectionMode: parsed.arenaSelectionMode ?? 'random',
      replays: Array.isArray(parsed.replays) ? parsed.replays.slice(0, 12) : [],
      achievementsUnlocked: Array.isArray(parsed.achievementsUnlocked)
        ? parsed.achievementsUnlocked
        : [],
      achievementsClaimed: Array.isArray(parsed.achievementsClaimed)
        ? parsed.achievementsClaimed
        : [],
    };
    const migrated = applyDevResourcesMigration(merged);
    if (!parsed.devGrantApplied) {
      saveProfile(migrated);
    }
    return migrated;
  } catch {
    return createInitialProfile();
  }
}

/**
 * Picks the 3D Arena universe for a duel:
 * - In 'random' mode (default), randomly picks one of the 6 major universes, avoiding immediate repeats.
 * - In 'manual' mode, returns the player's equippedArena.
 */
export function resolveDuelArenaSkin(
  profile: PlayerProfile,
  rng: () => number = Math.random
): { arenaSkin: ArenaSkinId; updatedProfile: PlayerProfile } {
  const mode = profile.arenaSelectionMode ?? 'random';
  if (mode === 'manual') {
    return { arenaSkin: profile.equippedArena, updatedProfile: profile };
  }
  const pool = ALL_UNIVERSE_ARENAS.filter((a) => a !== profile.lastRandomArena);
  const candidates = pool.length > 0 ? pool : ALL_UNIVERSE_ARENAS;
  const chosen = candidates[Math.floor(rng() * candidates.length)] ?? 'pharaoh_sanctuary';
  const updatedProfile: PlayerProfile = {
    ...profile,
    lastRandomArena: chosen,
  };
  saveProfile(updatedProfile);
  return { arenaSkin: chosen, updatedProfile };
}

export function setArenaSelectionMode(
  profile: PlayerProfile,
  mode: 'random' | 'manual',
  manualArena?: ArenaSkinId
): PlayerProfile {
  const next: PlayerProfile = {
    ...profile,
    arenaSelectionMode: mode,
    equippedArena: manualArena ?? profile.equippedArena,
  };
  saveProfile(next);
  return next;
}

export function incrementQuestProgress(
  profile: PlayerProfile,
  questId: string,
  amount = 1
): PlayerProfile {
  let changed = false;
  const dailyQuests = profile.dailyQuests.map((q) => {
    if (q.id === questId && q.progress < q.target) {
      changed = true;
      return { ...q, progress: Math.min(q.target, q.progress + amount) };
    }
    return q;
  });
  if (!changed) return profile;
  const next: PlayerProfile = { ...profile, dailyQuests };
  saveProfile(next);
  return next;
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export interface OpenedCardResult {
  card: CardDefinition;
  isNew: boolean;
  convertedToDust: number;
}

export interface PackOpenResult {
  profile: PlayerProfile;
  cards: OpenedCardResult[];
  triggeredPity: boolean;
}

export const RARITY_ORDER: Record<CardRarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  UR: 3,
  SHR: 4,
  FAN: 5,
};

/**
 * Pure helper: sorts opened pack cards strictly ascending by rarity (N -> R -> SR -> UR -> SHR -> FAN)
 * so tension escalates naturally toward the rarest final reveal.
 */
export function sortPackPullsByRarity<T extends { card: CardDefinition }>(pulls: T[]): T[] {
  return [...pulls].sort((a, b) => {
    const diff = RARITY_ORDER[a.card.rarity] - RARITY_ORDER[b.card.rarity];
    if (diff !== 0) return diff;
    return (a.card.atk ?? 0) - (b.card.atk ?? 0);
  });
}

function rollRarity(
  rates: { N: number; R: number; SR: number; UR: number; SHR: number; FAN: number },
  minRarity?: CardRarity,
  rng: () => number = Math.random
): CardRarity {
  const order: CardRarity[] = ['N', 'R', 'SR', 'UR', 'SHR', 'FAN'];
  const total = order.reduce((sum, rar) => sum + (rates[rar] ?? 0), 0);
  const r = rng() * (total > 0 ? total : 100);
  let picked: CardRarity = 'N';
  let acc = 0;
  for (const rar of order) {
    acc += rates[rar] ?? 0;
    if (r <= acc) {
      picked = rar;
      break;
    }
  }
  if (minRarity && RARITY_ORDER[picked] < RARITY_ORDER[minRarity]) {
    return minRarity;
  }
  return picked;
}

export function openBoosterPack(
  profile: PlayerProfile,
  packId: string,
  rng: () => number = Math.random
): PackOpenResult | null {
  const pack = BOOSTER_PACKS.find((p) => p.id === packId);
  if (!pack || profile.gems < pack.costGems) return null;

  const next: PlayerProfile = {
    ...profile,
    gems: profile.gems - pack.costGems,
    collection: { ...profile.collection },
    dailyQuests: profile.dailyQuests.map((q) =>
      q.id === 'q_open_pack' ? { ...q, progress: Math.min(q.target, q.progress + 1) } : q
    ),
  };

  // Every booster draws from 100% of the global catalog (ALL_CARDS).
  // Boosters ONLY change rarity drop rates and guaranteed minimum rarity!
  const globalPool = ALL_CARDS;

  const nextPity = next.pityCounter + 1;
  const triggeredPity = nextPity >= 10;
  let gotUrOrHigher = false;

  const opened: OpenedCardResult[] = [];

  for (let i = 0; i < pack.cardsPerPack; i++) {
    const isLastCard = i === pack.cardsPerPack - 1;
    let rarity: CardRarity;
    if (isLastCard && triggeredPity) {
      const pityRoll = rng();
      rarity = pityRoll < 0.25 ? 'FAN' : pityRoll < 0.55 ? 'SHR' : 'UR';
    } else if (isLastCard && pack.guaranteedMinRarity) {
      rarity = rollRarity(pack.dropRates, pack.guaranteedMinRarity, rng);
    } else {
      rarity = rollRarity(pack.dropRates, undefined, rng);
    }

    if (rarity === 'UR' || rarity === 'SHR' || rarity === 'FAN') gotUrOrHigher = true;

    let candidates = globalPool.filter((c) => c.rarity === rarity);
    if (candidates.length === 0) candidates = globalPool;

    const chosen = candidates[Math.floor(rng() * candidates.length)];
    const prevCount = next.collection[chosen.id] ?? 0;

    if (prevCount >= 3) {
      next.holoDust += chosen.disenchantValue;
      opened.push({ card: chosen, isNew: false, convertedToDust: chosen.disenchantValue });
    } else {
      next.collection[chosen.id] = prevCount + 1;
      opened.push({ card: chosen, isNew: prevCount === 0, convertedToDust: 0 });
    }
  }

  // Strictly sort pulled cards from most common to rarest (N -> R -> SR -> UR -> SHR -> FAN)
  const sortedOpened = sortPackPullsByRarity(opened);

  next.pityCounter = gotUrOrHigher ? 0 : nextPity;
  next.packsOpened = (next.packsOpened ?? 0) + 1;
  next.seasonPassXp += 25;
  if (next.seasonPassXp >= 100) {
    next.seasonPassTier += 1;
    next.seasonPassXp -= 100;
    next.gems += 100;
  }

  const withAchievements = evaluateAchievements(next);
  saveProfile(withAchievements);
  return { profile: withAchievements, cards: sortedOpened, triggeredPity };
}

/** Generates a fair 30-card Sealed Draft Pool from 6 virtual Classic boosters */
export function generateDraftPool(rng: () => number = Math.random): {
  mainPool: string[];
  extraPool: string[];
} {
  const mainCards = ALL_CARDS.filter(
    (c) => c.category === 'MONSTER' || c.category === 'SPELL' || c.category === 'TRAP'
  );
  const lowMonsters = mainCards.filter(
    (c) => c.category === 'MONSTER' && (c.level ?? 4) <= 4 && !c.isEgyptianGod
  );
  const highMonsters = mainCards.filter(
    (c) => c.category === 'MONSTER' && (c.level ?? 4) >= 5 && !c.isEgyptianGod
  );
  const spellsTraps = mainCards.filter(
    (c) =>
      (c.category === 'SPELL' || c.category === 'TRAP') &&
      c.effectType !== 'RITUAL_SUMMON'
  );
  const extraCards = ALL_CARDS.filter(
    (c) =>
      c.category === 'FUSION' ||
      c.category === 'SYNCHRO' ||
      c.category === 'XYZ' ||
      c.category === 'LINK'
  );

  const pick = (arr: CardDefinition[]) => arr[Math.floor(rng() * arr.length)].id;
  const mainPool: string[] = [];

  // 16 Lv1-4 monsters, 6 Lv5+ bosses, 8 Spells/Traps = 30 cards (from 6 virtual 5-card packs)
  for (let i = 0; i < 16; i++) mainPool.push(pick(lowMonsters));
  for (let i = 0; i < 6; i++) mainPool.push(pick(highMonsters));
  for (let i = 0; i < 8; i++) mainPool.push(pick(spellsTraps));

  const extraPool: string[] = [];
  for (let i = 0; i < 4; i++) extraPool.push(pick(extraCards));

  return { mainPool, extraPool };
}

export function craftCard(profile: PlayerProfile, cardId: string): PlayerProfile | null {
  const card = getCard(cardId);
  const owned = profile.collection[cardId] ?? 0;
  if (owned >= 3 || profile.holoDust < card.craftCost) return null;

  const next: PlayerProfile = {
    ...profile,
    holoDust: profile.holoDust - card.craftCost,
    collection: {
      ...profile.collection,
      [cardId]: owned + 1,
    },
  };
  saveProfile(next);
  return next;
}

export function disenchantCard(profile: PlayerProfile, cardId: string): PlayerProfile | null {
  const card = getCard(cardId);
  const owned = profile.collection[cardId] ?? 0;
  const inDeckCount =
    profile.activeDeck.filter((id) => id === cardId).length +
    profile.extraDeck.filter((id) => id === cardId).length;
  if (owned <= 0 || owned <= inDeckCount) return null;

  const next: PlayerProfile = {
    ...profile,
    holoDust: profile.holoDust + card.disenchantValue,
    collection: {
      ...profile.collection,
      [cardId]: owned - 1,
    },
  };
  saveProfile(next);
  return next;
}

export function claimQuest(profile: PlayerProfile, questId: string): PlayerProfile {
  let bonus = 0;
  const dailyQuests = profile.dailyQuests.map((q) => {
    if (q.id === questId && !q.claimed && q.progress >= q.target) {
      bonus += q.rewardGems;
      return { ...q, claimed: true };
    }
    return q;
  });
  const next: PlayerProfile = {
    ...profile,
    gems: profile.gems + bonus,
    dailyQuests,
  };
  saveProfile(next);
  return next;
}

export function buyOrEquipCosmetic(profile: PlayerProfile, item: CosmeticShopItem): PlayerProfile | null {
  if (item.kind === 'ARENA') {
    const skin = item.skinId as ArenaSkinId;
    if (profile.unlockedArenas.includes(skin)) {
      const next = { ...profile, equippedArena: skin };
      saveProfile(next);
      return next;
    }
    if (profile.gems < item.costGems) return null;
    const next: PlayerProfile = {
      ...profile,
      gems: profile.gems - item.costGems,
      unlockedArenas: [...profile.unlockedArenas, skin],
      equippedArena: skin,
    };
    saveProfile(next);
    return next;
  }

  if (item.kind === 'SLEEVE') {
    const sleeve = item.skinId as SleeveSkinId;
    if (profile.unlockedSleeves.includes(sleeve)) {
      const next = { ...profile, equippedSleeve: sleeve };
      saveProfile(next);
      return next;
    }
    if (profile.gems < item.costGems) return null;
    const next: PlayerProfile = {
      ...profile,
      gems: profile.gems - item.costGems,
      unlockedSleeves: [...profile.unlockedSleeves, sleeve],
      equippedSleeve: sleeve,
    };
    saveProfile(next);
    return next;
  }

  if (item.kind === 'TITLE') {
    const titleId = item.skinId as DuelistTitleId;
    const unlocked = profile.unlockedTitles ?? ['initie_domino'];
    if (unlocked.includes(titleId)) {
      const next = { ...profile, equippedTitle: titleId };
      saveProfile(next);
      return next;
    }
    if (profile.gems < item.costGems) return null;
    const next: PlayerProfile = {
      ...profile,
      gems: profile.gems - item.costGems,
      unlockedTitles: [...unlocked, titleId],
      equippedTitle: titleId,
    };
    saveProfile(next);
    return next;
  }

  // Companion
  const comp = item.skinId as CompanionId;
  if (profile.unlockedCompanions.includes(comp)) {
    const next = {
      ...profile,
      equippedCompanion: profile.equippedCompanion === comp ? 'none' : comp,
    };
    saveProfile(next);
    return next;
  }
  if (profile.gems < item.costGems) return null;
  const next: PlayerProfile = {
    ...profile,
    gems: profile.gems - item.costGems,
    unlockedCompanions: [...profile.unlockedCompanions, comp],
    equippedCompanion: comp,
  };
  saveProfile(next);
  return next;
}

export function recordDuelOutcome(
  profile: PlayerProfile,
  won: boolean,
  options?: {
    storyNodeId?: string;
    rewardGems?: number;
    rewardCardId?: string;
    faction?: FactionId;
    puzzleId?: string;
    duelState?: DuelState;
    isDraft?: boolean;
    isTournamentFinal?: boolean;
    gauntletFloorCleared?: number;
  }
): PlayerProfile {
  const baseGems = options?.rewardGems ?? (won ? 120 : 40);
  const xpGain = won ? 60 : 25;
  let xp = profile.xp + xpGain;
  let level = profile.level;
  while (xp >= level * 100) {
    xp -= level * 100;
    level += 1;
  }

  const nextCollection = { ...profile.collection };
  let extraDust = 0;
  if (won && options?.rewardCardId) {
    const cur = nextCollection[options.rewardCardId] ?? 0;
    if (cur >= 3) {
      extraDust += getCard(options.rewardCardId).disenchantValue;
    } else {
      nextCollection[options.rewardCardId] = cur + 1;
    }
  }

  const defeatedStoryIds =
    won && options?.storyNodeId && !profile.defeatedStoryIds.includes(options.storyNodeId)
      ? [...profile.defeatedStoryIds, options.storyNodeId]
      : profile.defeatedStoryIds;

  const solvedPuzzleIds =
    won && options?.puzzleId && !profile.solvedPuzzleIds.includes(options.puzzleId)
      ? [...profile.solvedPuzzleIds, options.puzzleId]
      : profile.solvedPuzzleIds;

  // Faction reputation + automatic signature card unlock at 100 rep
  const nextFactions = { ...profile.factions };
  if (won && options?.faction) {
    const prevRep = nextFactions[options.faction] ?? 0;
    const newRep = Math.min(100, prevRep + 35);
    nextFactions[options.faction] = newRep;
    if (prevRep < 100 && newRep >= 100) {
      const sigId = FACTION_META[options.faction].signatureCardId;
      nextCollection[sigId] = Math.min(3, (nextCollection[sigId] ?? 0) + 1);
    }
  }

  // Save lightweight JSON Replay
  let replays = [...profile.replays];
  if (options?.duelState && options.duelState.replayEvents.length > 0) {
    const rep: SavedReplay = {
      id: `rep_${Date.now()}`,
      dateIso: new Date().toISOString(),
      opponentName: options.duelState.players.opponent.name,
      mode: options.duelState.mode,
      winner: won ? 'player' : 'opponent',
      winReason: options.duelState.winReason ?? (won ? 'Victoire' : 'Défaite'),
      turns: options.duelState.turn,
      events: options.duelState.replayEvents,
    };
    replays = [rep, ...replays].slice(0, 12);
  }

  let seasonPassXp = profile.seasonPassXp + (won ? 40 : 15);
  let seasonPassTier = profile.seasonPassTier;
  let passBonus = 0;
  if (seasonPassXp >= 100) {
    seasonPassTier += 1;
    seasonPassXp -= 100;
    passBonus = 100;
  }

  const nextWinStreak = won ? (profile.winStreak ?? 0) + 1 : 0;
  const bestWinStreak = Math.max(profile.bestWinStreak ?? 0, nextWinStreak);
  const floorFromState =
    won && options?.duelState?.mode === 'GAUNTLET' && options.duelState.gauntletFloor
      ? options.duelState.gauntletFloor
      : 0;
  const floorFromOpt = won && options?.gauntletFloorCleared ? options.gauntletFloorCleared : 0;
  const gauntletFloorCleared = Math.max(
    profile.bestGauntletFloor ?? 0,
    floorFromState,
    floorFromOpt
  );
  const duelMillenniumUses = options?.duelState?.stats?.millenniumPowersUsed ?? 0;
  const duelGodSummons = options?.duelState?.stats?.godsSummoned ?? 0;
  const wasExodiaWin =
    won && Boolean(options?.duelState?.winReason?.toUpperCase().includes('EXODIA'));

  const next: PlayerProfile = {
    ...profile,
    gems: profile.gems + baseGems + passBonus,
    holoDust: profile.holoDust + extraDust,
    xp,
    level,
    wins: profile.wins + (won ? 1 : 0),
    losses: profile.losses + (won ? 0 : 1),
    winStreak: nextWinStreak,
    bestWinStreak,
    bestGauntletFloor: gauntletFloorCleared,
    millenniumPowersUsed: (profile.millenniumPowersUsed ?? 0) + duelMillenniumUses,
    godsSummoned: (profile.godsSummoned ?? 0) + duelGodSummons,
    exodiaWins: (profile.exodiaWins ?? 0) + (wasExodiaWin ? 1 : 0),
    collection: nextCollection,
    defeatedStoryIds,
    solvedPuzzleIds,
    factions: nextFactions,
    tournamentWins: profile.tournamentWins + (won && options?.isTournamentFinal ? 1 : 0),
    draftWins: profile.draftWins + (won && options?.isDraft ? 1 : 0),
    replays,
    seasonPassTier,
    seasonPassXp,
    dailyQuests: profile.dailyQuests.map((q) => {
      if (q.id === 'q_play_duel') return { ...q, progress: Math.min(q.target, q.progress + 1) };
      if (q.id === 'q_win_duel' && won) return { ...q, progress: Math.min(q.target, q.progress + 1) };
      if (q.id === 'q_summon_boss' && (duelGodSummons > 0 || (options?.duelState?.stats?.extraDeckSummons ?? 0) > 0)) {
        return { ...q, progress: Math.min(q.target, q.progress + 1) };
      }
      return q;
    }),
  };
  const evaluated = evaluateAchievements(next);
  saveProfile(evaluated);
  return evaluated;
}

export function updateProfileSettings(
  profile: PlayerProfile,
  partial: Partial<UserSettings>
): PlayerProfile {
  const next: PlayerProfile = {
    ...profile,
    settings: { ...profile.settings, ...partial },
  };
  saveProfile(next);
  return next;
}

export function applyDeckPreset(profile: PlayerProfile, presetId: string): PlayerProfile | null {
  const preset = DECK_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;

  // Grant any missing preset cards into collection for frictionless trying (capped at preset copy count)
  const nextCollection = { ...profile.collection };
  const neededCounts: Record<string, number> = {};
  for (const id of [...preset.mainDeck, ...preset.extraDeck]) {
    neededCounts[id] = (neededCounts[id] ?? 0) + 1;
  }
  for (const [id, count] of Object.entries(neededCounts)) {
    nextCollection[id] = Math.max(nextCollection[id] ?? 0, count);
  }

  const next: PlayerProfile = {
    ...profile,
    collection: nextCollection,
    activeDeck: [...preset.mainDeck],
    extraDeck: [...preset.extraDeck],
  };
  saveProfile(next);
  return next;
}

/** Compact shareable Deck Code (YGOHN-...) */
export function encodeDeckCode(mainDeck: string[], extraDeck: string[]): string {
  const payload = JSON.stringify({ m: mainDeck, e: extraDeck });
  try {
    return `YGOHN-${btoa(unescape(encodeURIComponent(payload)))}`;
  } catch {
    return `YGOHN-${btoa(payload)}`;
  }
}

export function decodeDeckCode(
  code: string
): { mainDeck: string[]; extraDeck: string[] } | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith('YGOHN-')) return null;
  try {
    const raw = trimmed.slice(6);
    const json = decodeURIComponent(escape(atob(raw)));
    const parsed = JSON.parse(json) as { m?: unknown; e?: unknown };
    if (!Array.isArray(parsed.m) || !Array.isArray(parsed.e)) return null;
    const mainDeck = parsed.m.filter(
      (id): id is string => typeof id === 'string' && Boolean(CARD_DATABASE[id])
    );
    const extraDeck = parsed.e.filter(
      (id): id is string => typeof id === 'string' && Boolean(CARD_DATABASE[id])
    );
    if (mainDeck.length < 20 || mainDeck.length > 40) return null;
    return { mainDeck, extraDeck: extraDeck.slice(0, 10) };
  } catch {
    return null;
  }
}

// =========================================================================
// SUCCÈS DU PHARAON (ACHIEVEMENTS & TROPHY SYSTEM)
// =========================================================================

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardGems: number;
  rewardDust: number;
  accent: 'gold' | 'cyan' | 'fuchsia' | 'emerald';
  check: (p: PlayerProfile) => boolean;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'ach_first_victory',
    title: 'Premier Sang Battle City',
    description: 'Remporter votre toute première victoire en duel 3D.',
    rewardGems: 200,
    rewardDust: 100,
    accent: 'emerald',
    check: (p) => p.wins >= 1,
  },
  {
    id: 'ach_streak_3',
    title: 'Série Invaincue ×3',
    description: 'Enchaîner 3 victoires consécutives sans défaite.',
    rewardGems: 350,
    rewardDust: 180,
    accent: 'gold',
    check: (p) => (p.bestWinStreak ?? 0) >= 3,
  },
  {
    id: 'ach_millennium_power',
    title: 'Cœur des Cartes Éveillé',
    description: 'Déclencher le Pouvoir du Millénaire en duel.',
    rewardGems: 250,
    rewardDust: 150,
    accent: 'gold',
    check: (p) => (p.millenniumPowersUsed ?? 0) >= 1,
  },
  {
    id: 'ach_god_summoner',
    title: 'Élu des Dieux Égyptiens',
    description: 'Invoquer Slifer, Obelisk ou le Dragon Ailé de Râ sur l’arène 3D.',
    rewardGems: 400,
    rewardDust: 250,
    accent: 'gold',
    check: (p) => (p.godsSummoned ?? 0) >= 1,
  },
  {
    id: 'ach_exodia_master',
    title: 'Sceau de l’Interdit',
    description: 'Gagner un duel en réunissant les 5 pièces d’Exodia le Maudit.',
    rewardGems: 500,
    rewardDust: 300,
    accent: 'fuchsia',
    check: (p) => (p.exodiaWins ?? 0) >= 1,
  },
  {
    id: 'ach_puzzle_genius',
    title: 'Tacticien du Millénaire',
    description: 'Résoudre au moins 3 Duel Puzzles en 1 tour.',
    rewardGems: 350,
    rewardDust: 200,
    accent: 'cyan',
    check: (p) => p.solvedPuzzleIds.length >= 3,
  },
  {
    id: 'ach_gauntlet_climber',
    title: 'Conquérant de la Tour du Pharaon',
    description: 'Atteindre l’Étage 3 de la Tour du Pharaon (Mode Survie).',
    rewardGems: 450,
    rewardDust: 250,
    accent: 'fuchsia',
    check: (p) => (p.bestGauntletFloor ?? 0) >= 3,
  },
  {
    id: 'ach_pack_collector',
    title: 'Collectionneur KaibaCorp',
    description: 'Ouvrir au moins 3 boosters dans la boutique.',
    rewardGems: 250,
    rewardDust: 150,
    accent: 'cyan',
    check: (p) => (p.packsOpened ?? 0) >= 3,
  },
];

export function evaluateAchievements(profile: PlayerProfile): PlayerProfile {
  const unlocked = new Set(profile.achievementsUnlocked ?? []);
  let changed = false;
  for (const ach of ACHIEVEMENT_DEFS) {
    if (!unlocked.has(ach.id) && ach.check(profile)) {
      unlocked.add(ach.id);
      changed = true;
    }
  }
  if (!changed) return profile;
  return {
    ...profile,
    achievementsUnlocked: Array.from(unlocked),
  };
}

export function claimAchievement(profile: PlayerProfile, achievementId: string): PlayerProfile {
  const def = ACHIEVEMENT_DEFS.find((a) => a.id === achievementId);
  if (!def) return profile;
  const unlocked = profile.achievementsUnlocked ?? [];
  const claimed = profile.achievementsClaimed ?? [];
  if (!unlocked.includes(achievementId) || claimed.includes(achievementId)) {
    return profile;
  }
  const next: PlayerProfile = {
    ...profile,
    gems: profile.gems + def.rewardGems,
    holoDust: profile.holoDust + def.rewardDust,
    achievementsClaimed: [...claimed, achievementId],
  };
  saveProfile(next);
  return next;
}

