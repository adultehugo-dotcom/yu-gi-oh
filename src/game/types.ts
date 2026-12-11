export type CardCategory =
  | 'MONSTER'
  | 'FUSION'
  | 'RITUAL'
  | 'SYNCHRO'
  | 'XYZ'
  | 'LINK'
  | 'SPELL'
  | 'TRAP';

export type MonsterAttribute =
  | 'LUMIÈRE'
  | 'TÉNÈBRES'
  | 'FEU'
  | 'EAU'
  | 'TERRE'
  | 'VENT'
  | 'DIVIN';

export type MonsterArchetype =
  | 'Dragon'
  | 'Magicien'
  | 'Guerrier'
  | 'Démon'
  | 'Machine'
  | 'Bête'
  | 'Bête Divine'
  | 'Insecte'
  | 'Aqua'
  | 'Rocher'
  | 'Tonnerre'
  | 'Pyro'
  | 'Serpent de Mer'
  | 'Bête Ailée'
  | 'Bête-Guerrier'
  | 'Zombie'
  | 'Elfe'
  | 'Cyberse';

export type CardRarity = 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN';

export type SpellSubType = 'NORMALE' | 'ÉQUIPEMENT' | 'TERRAIN' | 'RITUEL' | 'JEU-RAPIDE' | 'CONTINUE';
export type TrapSubType = 'NORMALE' | 'CONTRE' | 'CONTRE-PIÈGE' | 'CONTINUE';

export type CardEraTag = 'Yugi' | 'Kaiba' | 'Joey' | 'Exodia' | 'Dieux' | 'Extra' | 'Classique' | 'GX' | '5Ds' | 'FanCard';

export type CardEffectType =
  | 'NONE'
  | 'PIERCING'
  | 'DOUBLE_ATTACK'
  | 'ON_SUMMON_DRAW'
  | 'ON_SUMMON_BUFF'
  | 'ON_SUMMON_SEARCH_EXODIA'
  | 'ON_SUMMON_DESTROY_ALL'
  | 'FLIP_DESTROY'
  | 'FLIP_BOUNCE'
  | 'TRAP_IMMUNE'
  | 'LIFE_DRAIN'
  | 'EXODIA_PIECE'
  | 'GOD_SLIFER'
  | 'GOD_OBELISK'
  | 'GOD_RA'
  | 'XYZ_NEGATE_OR_BUFF'
  | 'LINK_BOOST'
  | 'DESTROY_ALL_MONSTERS'
  | 'DESTROY_OPP_MONSTERS'
  | 'DESTROY_ONE_OPP_MONSTER'
  | 'DESTROY_BACKROW'
  | 'DRAW_TWO'
  | 'DRAW_CARDS'
  | 'BURN_DAMAGE'
  | 'HEAL_LP'
  | 'BUFF_ALL_OWN'
  | 'FIELD_BUFF'
  | 'SWORDS_FREEZE'
  | 'REVIVE_MONSTER'
  | 'FUSION_SUMMON'
  | 'RITUAL_SUMMON'
  | 'DESTROY_SPELL_TRAP'
  | 'EQUIP_ATK_800'
  | 'EQUIP_ATK_500_DEF_500'
  | 'FIELD_DRAGON_LIGHT'
  | 'FIELD_DARK_SPELLCASTER'
  | 'SWORDS_REVEALING'
  | 'TRAP_MIRROR_FORCE'
  | 'TRAP_MAGIC_CYLINDER'
  | 'TRAP_TRAP_HOLE'
  | 'TRAP_KUNAI_CHAIN'
  | 'TRAP_CALL_HAUNTED';

export interface CardDefinition {
  id: string;
  passcode: number;
  name: string;
  category: CardCategory;
  rarity: CardRarity;
  eraTag?: CardEraTag;
  isNormalMonster?: boolean;
  isTuner?: boolean;
  isAceMonster?: boolean;
  isEgyptianGod?: 'SLIFER' | 'OBELISK' | 'RA';
  isFanCard?: boolean;
  fanCreator?: string;
  fanOriginNote?: string;
  customArtUrl?: string;
  level?: number; // 1 to 12 for monsters / synchro / ritual / fusion
  rank?: number; // For Xyz monsters
  linkRating?: number; // For Link monsters
  atk?: number;
  def?: number;
  attribute?: MonsterAttribute;
  archetype?: MonsterArchetype;
  monsterType?: MonsterArchetype;
  spellSubType?: SpellSubType;
  trapSubType?: TrapSubType;
  spellTrapSubType?: string;
  effectType: CardEffectType;
  effectValue?: number;
  effectText: string;
  loreText?: string;
  lore?: string;
  /** Local fallback image path if API art is unavailable */
  fallbackImage?: string;
  artSvgId?: string;
  holoColor: string;
  holoForm: 'dragon' | 'mage' | 'knight' | 'fiend' | 'mecha' | 'beast' | 'god' | 'spell' | 'trap';
  fusionMaterials?: [string, string];
  ritualTargetId?: string;
  packIds: string[];
  craftCost: number;
  disenchantValue: number;
}

export type DuelPhase = 'DP' | 'SP' | 'MP1' | 'BP' | 'MP2' | 'EP';
export type BattlePosition = 'ATK' | 'DEF';

export interface CardInstance {
  instanceId: string;
  cardId: string;
}

export interface FieldMonsterSlot {
  instanceId: string;
  cardId: string;
  position: BattlePosition;
  faceDown: boolean;
  hasAttacked: boolean;
  attacksRemaining: number;
  summonedThisTurn: boolean;
  changedPositionThisTurn: boolean;
  atkBonus: number;
  defBonus: number;
  equippedCardIds: string[];
  xyzMaterials?: CardInstance[];
  isGlitched?: boolean;
}

export interface FieldSpellTrapSlot {
  instanceId: string;
  cardId: string;
  faceDown: boolean;
  setTurn: number;
  equippedTargetInstanceId?: string;
}

export interface DuelPlayerState {
  id: 'player' | 'opponent';
  name: string;
  title: string;
  lp: number;
  maxLp: number;
  deck: CardInstance[];
  extraDeck: CardInstance[];
  hand: CardInstance[];
  monsters: (FieldMonsterSlot | null)[]; // 5 Main Monster Zones
  spellTraps: (FieldSpellTrapSlot | null)[]; // 5 Spell/Trap Zones
  fieldSpell: CardInstance | null;
  graveyard: CardInstance[];
  banished: CardInstance[];
  normalSummonUsed: boolean;
  swordsTurnsRemaining: number; // Épées de Révélation de la Lumière
  millenniumGauge: number; // 0..100 Pouvoir du Millénaire / Cœur des Cartes
  millenniumUsedThisTurn?: boolean;
  overdriveTurnsRemaining?: number; // Surcharge Solid-Vision (Perforation + Aura dorée)
}

export type MillenniumPowerId = 'DESTINY_DRAW' | 'SOLID_VISION_OVERDRIVE';

export interface HoloEvent {
  id: string;
  type:
    | 'SUMMON'
    | 'FUSION'
    | 'RITUAL'
    | 'SYNCHRO'
    | 'XYZ'
    | 'LINK'
    | 'GOD_SUMMON'
    | 'EXODIA'
    | 'SPELL'
    | 'TRAP'
    | 'CHAIN'
    | 'ATTACK'
    | 'DESTROY'
    | 'DAMAGE'
    | 'DIRECT_ATTACK'
    | 'HEAL'
    | 'MILLENNIUM_POWER';
  owner: 'player' | 'opponent';
  cardId?: string;
  targetCardId?: string;
  zoneIndex?: number;
  targetZoneIndex?: number;
  defenderPosition?: 'ATK' | 'DEF';
  attackerDestroyed?: boolean;
  defenderDestroyed?: boolean;
  isDefenseBlock?: boolean;
  amount?: number;
  label: string;
  isAceCutIn?: boolean;
  timestamp: number;
}

export interface DuelLogEntry {
  id: string;
  turn: number;
  phase: DuelPhase;
  text: string;
  accent: 'cyan' | 'gold' | 'rose' | 'emerald' | 'slate';
}

export interface ChainLinkEntry {
  linkNumber: number;
  owner: 'player' | 'opponent';
  cardId: string;
  label: string;
}

export interface PendingChainPrompt {
  id: string;
  trigger: 'ON_ATTACK' | 'ON_SUMMON';
  respondingPlayer: 'player' | 'opponent';
  attackerOwner?: 'player' | 'opponent';
  attackerSlotIndex?: number;
  targetSlotIndex?: number | 'DIRECT';
  summonerOwner?: 'player' | 'opponent';
  summonedSlotIndex?: number;
  eligibleTrapSlots: number[];
  chainLinks: ChainLinkEntry[];
}

export interface ReplayEvent {
  turn: number;
  phase: DuelPhase;
  actor: 'player' | 'opponent';
  action: string;
  detail: string;
  playerLp: number;
  opponentLp: number;
}

export interface DuelMatchStats {
  summonsCount: number;
  extraDeckSummons: number;
  spellsPlayed: number;
  trapsTriggered: number;
  maxSingleHit: number;
  totalDamageDealt: number;
  tributesUsed: number;
  resonanceTriggered: boolean;
  millenniumPowersUsed?: number;
  godsSummoned?: number;
}

export type SpecialDuelRule = 'NONE' | 'DOUBLE_DRAW' | 'MAGNETIC_FIELD';

export interface DuelState {
  turn: number;
  activePlayer: 'player' | 'opponent';
  phase: DuelPhase;
  players: {
    player: DuelPlayerState;
    opponent: DuelPlayerState;
  };
  winner: 'player' | 'opponent' | null;
  winReason: string | null;
  logs: DuelLogEntry[];
  lastHoloEvent: HoloEvent | null;
  pendingChain: PendingChainPrompt | null;
  mode: 'QUICK' | 'STORY' | 'MULTIPLAYER' | 'DRAFT' | 'TOURNAMENT' | 'PUZZLE' | 'GAUNTLET';
  storyNodeId?: string;
  gauntletFloor?: number;
  puzzleId?: string;
  puzzleTitle?: string;
  puzzleMaxTurn?: number;
  specialRule: SpecialDuelRule;
  magneticAttribute?: MonsterAttribute;
  arenaSkin: ArenaSkinId;
  replayEvents: ReplayEvent[];
  stats: DuelMatchStats;
}

export type ArenaSkinId =
  | 'millennium_gold'
  | 'kaibacorp_cyan'
  | 'battle_city_crimson'
  | 'shadow_realm_void'
  | 'pharaoh_sanctuary'
  | 'cyber_dome'
  | 'nordic_frost';
export type SleeveSkinId =
  | 'millennium_eye'
  | 'kaiba_blue_eyes'
  | 'dark_magician_sigil'
  | 'egyptian_god_gold'
  | 'shadow_realm_purple';
export type CompanionId = 'none' | 'kuriboh' | 'bebe_dragon' | 'magicienne';
export type DuelistTitleId =
  | 'initie_domino'
  | 'roi_des_jeux'
  | 'pdg_kaibacorp'
  | 'elu_des_dieux'
  | 'seigneur_des_ombres';
export type FactionId = 'kaibacorp' | 'millennium' | 'battle_city';

export interface SavedReplay {
  id: string;
  dateIso: string;
  opponentName: string;
  mode: DuelState['mode'];
  winner: 'player' | 'opponent';
  winReason: string;
  turns: number;
  events: ReplayEvent[];
}

export interface UserSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  announcerEnabled: boolean;
  cinematicCam: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  mobileMode?: boolean;
}

export interface PlayerProfile {
  duelistName: string;
  gems: number;
  holoDust: number;
  level: number;
  xp: number;
  wins: number;
  losses: number;
  pityCounter: number;
  collection: Record<string, number>;
  activeDeck: string[];
  extraDeck: string[];
  defeatedStoryIds: string[];
  solvedPuzzleIds: string[];
  unlockedArenas: ArenaSkinId[];
  equippedArena: ArenaSkinId;
  arenaSelectionMode?: 'random' | 'manual';
  lastRandomArena?: ArenaSkinId;
  unlockedSleeves: SleeveSkinId[];
  equippedSleeve: SleeveSkinId;
  unlockedCompanions: CompanionId[];
  equippedCompanion: CompanionId;
  unlockedTitles?: DuelistTitleId[];
  equippedTitle?: DuelistTitleId;
  factions: Record<FactionId, number>;
  tournamentWins: number;
  draftWins: number;
  replays: SavedReplay[];
  settings: UserSettings;
  dailyQuests: {
    id: string;
    title: string;
    progress: number;
    target: number;
    rewardGems: number;
    claimed: boolean;
  }[];
  seasonPassTier: number;
  seasonPassXp: number;
  devGrantApplied?: boolean;
  winStreak?: number;
  bestWinStreak?: number;
  bestGauntletFloor?: number;
  millenniumPowersUsed?: number;
  godsSummoned?: number;
  exodiaWins?: number;
  packsOpened?: number;
  achievementsUnlocked?: string[];
  achievementsClaimed?: string[];
}

export interface StoryDuelistNode {
  id: string;
  chapter: number;
  name: string;
  title: string;
  locationName: string;
  faction: FactionId;
  x: number;
  y: number;
  difficulty: 'Initié' | 'Tacticien' | 'Maître' | 'Élite' | 'Légende';
  accentColor: string;
  avatarCardId: string;
  loreIntro: string;
  preDuelDialogue: string;
  victoryDialogue: string;
  rewardGems: number;
  rewardCardId: string;
  specialRule: SpecialDuelRule;
  specialRuleLabel?: string;
  deckIds: string[];
  extraDeckIds: string[];
  requiredPrevId?: string;
}

export interface DuelPuzzleDef {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Tactique' | 'Expert' | 'Maître';
  rewardGems: number;
  hint: string;
  x: number;
  y: number;
  buildState: (playerName: string, arenaSkin: ArenaSkinId) => DuelState;
}

export interface BoosterPackDef {
  id: string;
  name: string;
  subtitle: string;
  costGems: number;
  cardsPerPack: number;
  accentHex: string;
  coverCardId: string;
  guaranteedMinRarity?: CardRarity;
  dropRates: {
    N: number;
    R: number;
    SR: number;
    UR: number;
    SHR: number;
    FAN: number;
  };
  description: string;
}

export interface DeckPreset {
  id: string;
  name: string;
  character: string;
  description: string;
  coverCardId: string;
  mainDeck: string[];
  extraDeck: string[];
}
