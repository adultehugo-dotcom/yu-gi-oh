import { EXODIA_PIECE_IDS, getCard } from './cardDatabase';
import {
  ArenaSkinId,
  BattlePosition,
  CardDefinition,
  CardInstance,
  DuelLogEntry,
  DuelMatchStats,
  DuelPlayerState,
  DuelState,
  FieldMonsterSlot,
  HoloEvent,
  MillenniumPowerId,
  MonsterAttribute,
  ReplayEvent,
  SpecialDuelRule,
} from './types';

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

const MAGNETIC_ROTATION: MonsterAttribute[] = [
  'LUMIÈRE',
  'TÉNÈBRES',
  'FEU',
  'EAU',
  'TERRE',
  'VENT',
];

export function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getRequiredTributes(cardOrLevel: CardDefinition | number | undefined): number {
  if (typeof cardOrLevel === 'object' && cardOrLevel !== null) {
    if (cardOrLevel.isEgyptianGod) return 2;
    const lvl = cardOrLevel.level ?? 4;
    if (lvl <= 4) return 0;
    if (lvl <= 6) return 1;
    return 2;
  }
  if (!cardOrLevel || cardOrLevel <= 4) return 0;
  if (cardOrLevel <= 6) return 1;
  return 2;
}

/**
 * Checks whether an Egyptian God can be summoned via "Appel Divin" from Turn 4+:
 * 1 monster on the controller's field + 1 card in the controller's Graveyard to banish.
 */
export function canDivineCallGod(
  state: DuelState,
  who: 'player' | 'opponent',
  card: CardDefinition
): boolean {
  if (!card.isEgyptianGod || state.turn < 4) return false;
  const p = state.players[who];
  const occupiedCount = p.monsters.filter((m) => m !== null).length;
  return occupiedCount >= 1 && p.graveyard.length >= 1;
}

export function isJinzoActive(state: DuelState): boolean {
  for (const side of [state.players.player, state.players.opponent]) {
    for (const m of side.monsters) {
      if (m && !m.faceDown && m.cardId === 'jinzo') return true;
    }
  }
  return false;
}

/**
 * Checks if a player controls 3+ face-up monsters sharing the same Attribute
 * -> Holographic Overload Resonance (+300 ATK/DEF).
 */
export function getActiveResonanceAttribute(
  player: DuelPlayerState
): MonsterAttribute | null {
  const counts: Partial<Record<MonsterAttribute, number>> = {};
  for (const m of player.monsters) {
    if (!m || m.faceDown) continue;
    const attr = getCard(m.cardId).attribute;
    if (!attr) continue;
    counts[attr] = (counts[attr] ?? 0) + 1;
    if ((counts[attr] ?? 0) >= 3) return attr;
  }
  return null;
}

export function getFieldBonus(
  card: CardDefinition,
  state: DuelState,
  owner?: 'player' | 'opponent'
): { atk: number; def: number } {
  let atk = 0;
  let def = 0;
  const fieldCards = [
    state.players.player.fieldSpell?.cardId,
    state.players.opponent.fieldSpell?.cardId,
  ].filter(Boolean) as string[];

  for (const fieldId of fieldCards) {
    const fieldDef = getCard(fieldId);
    if (
      fieldDef.effectType === 'FIELD_DRAGON_LIGHT' &&
      (card.archetype === 'Dragon' || card.attribute === 'LUMIÈRE')
    ) {
      atk += 400;
      def += 400;
    } else if (
      fieldDef.effectType === 'FIELD_DARK_SPELLCASTER' &&
      (card.archetype === 'Magicien' ||
        card.archetype === 'Démon' ||
        card.attribute === 'TÉNÈBRES')
    ) {
      atk += 400;
      def += 400;
    } else if (fieldDef.effectType === 'FIELD_BUFF') {
      const val = fieldDef.effectValue ?? 400;
      atk += val;
      def += val;
    }
  }

  // Magnetic Field Raid Rule (+500 ATK/DEF to rotating attribute)
  if (
    state.specialRule === 'MAGNETIC_FIELD' &&
    state.magneticAttribute &&
    card.attribute === state.magneticAttribute
  ) {
    atk += 500;
    def += 500;
  }

  // Attribute Resonance (+300 ATK/DEF when 3+ face-up allied monsters share an Attribute)
  if (owner) {
    const resAttr = getActiveResonanceAttribute(state.players[owner]);
    if (resAttr && card.attribute === resAttr) {
      atk += 300;
      def += 300;
    }
  }

  return { atk, def };
}

export function getEffectiveStats(
  slot: FieldMonsterSlot,
  state: DuelState,
  owner?: 'player' | 'opponent'
): { atk: number; def: number } {
  const card = getCard(slot.cardId);
  const resolvedOwner =
    owner ??
    (state.players.player.monsters.some((m) => m?.instanceId === slot.instanceId)
      ? 'player'
      : 'opponent');
  const fieldBonus = getFieldBonus(card, state, resolvedOwner);

  let baseAtk = card.atk ?? 0;
  let baseDef = card.def ?? 0;

  // Slifer the Sky Dragon: +1000 ATK/DEF per card in controller's hand
  if (card.effectType === 'GOD_SLIFER') {
    const handCount = state.players[resolvedOwner].hand.length;
    baseAtk = 1000 + handCount * 1000;
    baseDef = 1000 + handCount * 1000;
  }

  // Decode Talker (LINK_BOOST): +500 ATK per other allied monster
  if (card.effectType === 'LINK_BOOST') {
    const allies = state.players[resolvedOwner].monsters.filter(
      (m) => m !== null && m.instanceId !== slot.instanceId
    ).length;
    baseAtk += allies * 500;
  }

  // Buster Blader bonus vs Dragons on opponent's field/GY
  if (card.id === 'buster_blader') {
    const opp = state.players[resolvedOwner === 'player' ? 'opponent' : 'player'];
    const oppDragons =
      opp.monsters.filter((m) => m && !m.faceDown && getCard(m.cardId).archetype === 'Dragon')
        .length +
      opp.graveyard.filter((c) => getCard(c.cardId).archetype === 'Dragon').length;
    baseAtk += oppDragons * 500;
  }

  return {
    atk: Math.max(0, baseAtk + slot.atkBonus + fieldBonus.atk),
    def: Math.max(0, baseDef + slot.defBonus + fieldBonus.def),
  };
}

function addLog(
  state: DuelState,
  text: string,
  accent: DuelLogEntry['accent'] = 'slate'
): DuelLogEntry[] {
  const entry: DuelLogEntry = {
    id: nextUid('log'),
    turn: state.turn,
    phase: state.phase,
    text,
    accent,
  };
  return [entry, ...state.logs].slice(0, 50);
}

function pushReplay(
  state: DuelState,
  actor: 'player' | 'opponent',
  action: string,
  detail: string
): void {
  const ev: ReplayEvent = {
    turn: state.turn,
    phase: state.phase,
    actor,
    action,
    detail,
    playerLp: Math.max(0, Math.round(state.players.player.lp)),
    opponentLp: Math.max(0, Math.round(state.players.opponent.lp)),
  };
  state.replayEvents = [...state.replayEvents, ev].slice(-80);
}

function makeHoloEvent(event: Omit<HoloEvent, 'id' | 'timestamp'>): HoloEvent {
  return {
    ...event,
    id: nextUid('holo'),
    timestamp: Date.now(),
  };
}

function cloneState(state: DuelState): DuelState {
  return {
    ...state,
    players: {
      player: {
        ...state.players.player,
        deck: [...state.players.player.deck],
        extraDeck: [...state.players.player.extraDeck],
        hand: [...state.players.player.hand],
        monsters: state.players.player.monsters.map((m) =>
          m
            ? {
                ...m,
                equippedCardIds: [...m.equippedCardIds],
                xyzMaterials: m.xyzMaterials ? [...m.xyzMaterials] : undefined,
              }
            : null
        ),
        spellTraps: state.players.player.spellTraps.map((s) => (s ? { ...s } : null)),
        graveyard: [...state.players.player.graveyard],
        banished: [...state.players.player.banished],
      },
      opponent: {
        ...state.players.opponent,
        deck: [...state.players.opponent.deck],
        extraDeck: [...state.players.opponent.extraDeck],
        hand: [...state.players.opponent.hand],
        monsters: state.players.opponent.monsters.map((m) =>
          m
            ? {
                ...m,
                equippedCardIds: [...m.equippedCardIds],
                xyzMaterials: m.xyzMaterials ? [...m.xyzMaterials] : undefined,
              }
            : null
        ),
        spellTraps: state.players.opponent.spellTraps.map((s) => (s ? { ...s } : null)),
        graveyard: [...state.players.opponent.graveyard],
        banished: [...state.players.opponent.banished],
      },
    },
    logs: [...state.logs],
    replayEvents: [...state.replayEvents],
    stats: { ...state.stats },
    pendingChain: state.pendingChain
      ? {
          ...state.pendingChain,
          eligibleTrapSlots: [...state.pendingChain.eligibleTrapSlots],
          chainLinks: [...state.pendingChain.chainLinks],
        }
      : null,
  };
}

function createInitialStats(): DuelMatchStats {
  return {
    summonsCount: 0,
    extraDeckSummons: 0,
    spellsPlayed: 0,
    trapsTriggered: 0,
    maxSingleHit: 0,
    totalDamageDealt: 0,
    tributesUsed: 0,
    resonanceTriggered: false,
    millenniumPowersUsed: 0,
    godsSummoned: 0,
  };
}

function addMillenniumCharge(player: DuelPlayerState, delta: number): void {
  const cur = typeof player.millenniumGauge === 'number' ? player.millenniumGauge : 0;
  player.millenniumGauge = Math.max(0, Math.min(100, Math.round(cur + delta)));
}

function buildPlayerState(
  id: 'player' | 'opponent',
  name: string,
  title: string,
  deckCardIds: string[],
  extraCardIds: string[],
  rng: () => number,
  skipShuffle = false
): DuelPlayerState {
  const rawDeck: CardInstance[] = deckCardIds.map((cardId) => ({
    instanceId: nextUid(id === 'player' ? 'p' : 'o'),
    cardId,
  }));
  const deck = skipShuffle ? rawDeck : shuffleCards(rawDeck, rng);
  const hand = deck.splice(0, 5);
  const extraDeck: CardInstance[] = extraCardIds.map((cardId) => ({
    instanceId: nextUid(id === 'player' ? 'px' : 'ox'),
    cardId,
  }));

  return {
    id,
    name,
    title,
    lp: 8000,
    maxLp: 8000,
    deck,
    extraDeck,
    hand,
    monsters: [null, null, null, null, null],
    spellTraps: [null, null, null, null, null],
    fieldSpell: null,
    graveyard: [],
    banished: [],
    normalSummonUsed: false,
    swordsTurnsRemaining: 0,
    millenniumGauge: 25,
    millenniumUsedThisTurn: false,
    overdriveTurnsRemaining: 0,
  };
}

export interface CreateDuelOptions {
  playerName: string;
  playerDeck: string[];
  playerExtraDeck: string[];
  opponentName: string;
  opponentTitle: string;
  opponentDeck: string[];
  opponentExtraDeck: string[];
  mode?: DuelState['mode'];
  storyNodeId?: string;
  gauntletFloor?: number;
  specialRule?: SpecialDuelRule;
  arenaSkin?: ArenaSkinId;
  rng?: () => number;
  skipShuffle?: boolean;
}

export function hasExodiaInHand(player: DuelPlayerState): boolean {
  const handIds = new Set(player.hand.map((c) => c.cardId));
  return EXODIA_PIECE_IDS.every((piece) => handIds.has(piece));
}

function checkWinner(state: DuelState): DuelState {
  if (state.winner) return state;

  // 1. Instant Win: Exodia the Forbidden One
  if (hasExodiaInHand(state.players.player)) {
    state.winner = 'player';
    state.winReason = 'EXODIA LE MAUDIT ! Vous avez réuni les 5 pièces de l’Interdit !';
    state.lastHoloEvent = makeHoloEvent({
      type: 'EXODIA',
      owner: 'player',
      cardId: 'exodia_tete',
      label: 'EXODIA — ANÉANTISSEMENT TOTAL !',
      isAceCutIn: true,
    });
    state.logs = addLog(state, state.winReason, 'gold');
    pushReplay(state, 'player', 'EXODIA', state.winReason);
    return state;
  }
  if (hasExodiaInHand(state.players.opponent)) {
    state.winner = 'opponent';
    state.winReason = `${state.players.opponent.name} a réuni les 5 pièces d’Exodia le Maudit !`;
    state.lastHoloEvent = makeHoloEvent({
      type: 'EXODIA',
      owner: 'opponent',
      cardId: 'exodia_tete',
      label: 'EXODIA ADVERSE — ANÉANTISSEMENT !',
      isAceCutIn: true,
    });
    state.logs = addLog(state, state.winReason, 'rose');
    return state;
  }

  // 2. LP == 0
  if (state.players.opponent.lp <= 0) {
    state.players.opponent.lp = 0;
    state.winner = 'player';
    state.winReason = 'Les Points de Vie adverses sont tombés à 0 !';
    state.logs = addLog(state, `VICTOIRE ! ${state.players.player.name} remporte le duel !`, 'gold');
  } else if (state.players.player.lp <= 0) {
    state.players.player.lp = 0;
    state.winner = 'opponent';
    state.winReason = 'Vos Points de Vie sont tombés à 0.';
    state.logs = addLog(state, `DÉFAITE ! ${state.players.opponent.name} remporte le duel.`, 'rose');
  }
  return state;
}

export function createInitialDuelState(options: CreateDuelOptions): DuelState {
  const rng = options.rng ?? Math.random;
  const player = buildPlayerState(
    'player',
    options.playerName,
    'Duelliste Millénaire',
    options.playerDeck,
    options.playerExtraDeck,
    rng,
    options.skipShuffle
  );
  const opponent = buildPlayerState(
    'opponent',
    options.opponentName,
    options.opponentTitle,
    options.opponentDeck,
    options.opponentExtraDeck,
    rng,
    options.skipShuffle
  );

  const specialRule = options.specialRule ?? 'NONE';
  const initial: DuelState = {
    turn: 1,
    activePlayer: 'player',
    phase: 'MP1',
    players: { player, opponent },
    winner: null,
    winReason: null,
    logs: [],
    lastHoloEvent: null,
    pendingChain: null,
    mode: options.mode ?? 'QUICK',
    storyNodeId: options.storyNodeId,
    gauntletFloor: options.gauntletFloor,
    specialRule,
    magneticAttribute: specialRule === 'MAGNETIC_FIELD' ? 'LUMIÈRE' : undefined,
    arenaSkin: options.arenaSkin ?? 'millennium_gold',
    replayEvents: [],
    stats: createInitialStats(),
  };

  initial.logs = addLog(
    initial,
    `Duel initialisé : ${player.name} affronte ${opponent.name} (8000 LP). Tour 1 — Main Phase 1.`,
    'cyan'
  );
  pushReplay(initial, 'player', 'START', `${player.name} vs ${opponent.name}`);
  return checkWinner(initial);
}

export function drawCards(
  state: DuelState,
  who: 'player' | 'opponent',
  count: number
): DuelState {
  const next = cloneState(state);
  const p = next.players[who];
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      next.winner = who === 'player' ? 'opponent' : 'player';
      next.winReason = `${p.name} n’a plus de cartes dans son Deck (Deck Out).`;
      next.logs = addLog(next, next.winReason, who === 'player' ? 'rose' : 'gold');
      return next;
    }
    const card = p.deck.shift()!;
    p.hand.push(card);
  }
  return checkWinner(next);
}

function findTargetZone<T>(zones: (T | null)[], preferred?: number): number {
  if (
    preferred !== undefined &&
    preferred >= 0 &&
    preferred < zones.length &&
    zones[preferred] === null
  ) {
    return preferred;
  }
  // Prefer center zone (2) first for classic Master Duel symmetry
  const order = [2, 1, 3, 0, 4];
  for (const idx of order) {
    if (idx < zones.length && zones[idx] === null) return idx;
  }
  return zones.findIndex((z) => z === null);
}

function findStrongestMonsterIndex(
  player: DuelPlayerState,
  state: DuelState,
  owner: 'player' | 'opponent'
): number {
  let bestIdx = -1;
  let bestAtk = -1;
  player.monsters.forEach((m, idx) => {
    if (!m) return;
    const atk = getEffectiveStats(m, state, owner).atk;
    if (atk > bestAtk) {
      bestAtk = atk;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

function applyOnSummonEffect(
  state: DuelState,
  who: 'player' | 'opponent',
  card: CardDefinition,
  slotIndex: number
): DuelState {
  const p = state.players[who];
  const oppOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const opp = state.players[oppOwner];

  if (card.effectType === 'ON_SUMMON_DRAW') {
    const drawn = drawCards(state, who, 1);
    drawn.logs = addLog(
      drawn,
      `Effet de ${card.name} : ${drawn.players[who].name} pioche 1 carte !`,
      'cyan'
    );
    return drawn;
  }
  if (card.effectType === 'ON_SUMMON_BUFF') {
    for (const m of p.monsters) {
      if (m) m.atkBonus += 400;
    }
    state.logs = addLog(
      state,
      `Effet de ${card.name} : tous les monstres alliés gagnent +400 ATK !`,
      'gold'
    );
  } else if (card.effectType === 'ON_SUMMON_SEARCH_EXODIA') {
    const exodiaIdx = p.deck.findIndex((c) =>
      (EXODIA_PIECE_IDS as readonly string[]).includes(c.cardId)
    );
    const lowAtkIdx = p.deck.findIndex((c) => {
      const def = getCard(c.cardId);
      return def.category === 'MONSTER' && (def.atk ?? 9999) <= 1500;
    });
    const pickIdx = exodiaIdx !== -1 ? exodiaIdx : lowAtkIdx;
    if (pickIdx !== -1) {
      const [found] = p.deck.splice(pickIdx, 1);
      p.hand.push(found);
      state.logs = addLog(
        state,
        `Effet de ${card.name} : ${getCard(found.cardId).name} ajouté du Deck à la main !`,
        'gold'
      );
    }
  } else if (card.effectType === 'GOD_OBELISK') {
    let wiped = 0;
    for (let i = 0; i < 5; i++) {
      const m = opp.monsters[i];
      if (m && getEffectiveStats(m, state, oppOwner).atk <= 2000) {
        opp.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
        opp.monsters[i] = null;
        wiped += 1;
      }
    }
    state.logs = addLog(
      state,
      `POING DE FUREUR D’OBELISK : ${wiped} monstre(s) adverse(s) (≤2000 ATK) pulvérisé(s) !`,
      'gold'
    );
  } else if (card.effectType === 'GOD_RA') {
    const slot = p.monsters[slotIndex];
    if (slot && p.lp > 1500) {
      p.lp -= 1500;
      slot.atkBonus += 2000;
      state.logs = addLog(
        state,
        `FLAMME SOLAIRE DE RÂ : ${p.name} offre 1500 LP → +2000 ATK pour Le Dragon Ailé de Râ !`,
        'gold'
      );
    }
  } else if (card.effectType === 'ON_SUMMON_DESTROY_ALL') {
    let count = 0;
    for (let i = 0; i < 5; i++) {
      const m = opp.monsters[i];
      if (m) {
        opp.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
        opp.monsters[i] = null;
        count += 1;
      }
    }
    state.logs = addLog(
      state,
      `FLEUR INCANDESCENTE (${card.name}) : détruit ${count} monstre(s) adverse(s) !`,
      'rose'
    );
  } else if (card.effectType === 'DESTROY_ONE_OPP_MONSTER') {
    const targetIdx = opp.monsters.findIndex((m) => m !== null);
    if (targetIdx !== -1 && opp.monsters[targetIdx]) {
      const victim = opp.monsters[targetIdx]!;
      opp.graveyard.push({ instanceId: victim.instanceId, cardId: victim.cardId });
      opp.monsters[targetIdx] = null;
      state.logs = addLog(
        state,
        `Effet de ${card.name} : détruit ${getCard(victim.cardId).name} sur le terrain adverse !`,
        'rose'
      );
    }
  } else if (card.effectType === 'BURN_DAMAGE') {
    const dmg = card.effectValue ?? 800;
    opp.lp = Math.max(0, opp.lp - dmg);
    state.logs = addLog(
      state,
      `Effet de ${card.name} : inflige ${dmg} dégâts directs à ${opp.name} !`,
      'rose'
    );
  } else if (card.effectType === 'HEAL_LP') {
    const heal = card.effectValue ?? 800;
    p.lp += heal;
    state.logs = addLog(
      state,
      `Effet de ${card.name} : ${p.name} récupère +${heal} LP !`,
      'emerald'
    );
  } else if (card.effectType === 'DRAW_CARDS') {
    const count = Math.max(1, card.effectValue ?? 1);
    const drawn = drawCards(state, who, count);
    drawn.logs = addLog(
      drawn,
      `Effet de ${card.name} : ${drawn.players[who].name} pioche ${count} carte(s) !`,
      'cyan'
    );
    return drawn;
  } else if (card.effectType === 'BUFF_ALL_OWN') {
    const bonus = card.effectValue ?? 500;
    for (const m of p.monsters) {
      if (m) {
        m.atkBonus += bonus;
        m.defBonus += bonus;
      }
    }
    state.logs = addLog(
      state,
      `Effet de ${card.name} : tous vos monstres gagnent +${bonus} ATK/DEF !`,
      'gold'
    );
  } else if (card.effectType === 'DESTROY_BACKROW') {
    let wiped = 0;
    for (let i = 0; i < 5; i++) {
      const st = opp.spellTraps[i];
      if (st) {
        opp.graveyard.push({ instanceId: st.instanceId, cardId: st.cardId });
        opp.spellTraps[i] = null;
        wiped += 1;
      }
    }
    state.logs = addLog(
      state,
      `Effet de ${card.name} : balaie ${wiped} Magie/Piège adverse(s) !`,
      'cyan'
    );
  }

  // Track Attribute Resonance trigger for player
  if (who === 'player' && getActiveResonanceAttribute(p)) {
    state.stats.resonanceTriggered = true;
  }

  return checkWinner(state);
}

function getEligibleTrapSlots(
  state: DuelState,
  defender: 'player' | 'opponent',
  trigger: 'ON_ATTACK' | 'ON_SUMMON',
  attackerOrSummonedSlot: FieldMonsterSlot | null
): number[] {
  if (isJinzoActive(state)) return [];
  if (!attackerOrSummonedSlot) return [];
  const card = getCard(attackerOrSummonedSlot.cardId);
  if (card.effectType === 'TRAP_IMMUNE' || card.isEgyptianGod) return [];

  const defPlayer = state.players[defender];
  const eligible: number[] = [];

  defPlayer.spellTraps.forEach((st, idx) => {
    if (!st || !st.faceDown || st.setTurn >= state.turn) return;
    const def = getCard(st.cardId);
    if (trigger === 'ON_SUMMON') {
      const owner = defender === 'player' ? 'opponent' : 'player';
      const stats = getEffectiveStats(attackerOrSummonedSlot, state, owner);
      if (def.effectType === 'TRAP_TRAP_HOLE' && stats.atk >= 1000) {
        eligible.push(idx);
      }
    } else if (trigger === 'ON_ATTACK') {
      if (
        def.effectType === 'TRAP_MIRROR_FORCE' ||
        def.effectType === 'TRAP_MAGIC_CYLINDER' ||
        def.effectType === 'TRAP_KUNAI_CHAIN'
      ) {
        eligible.push(idx);
      } else if (
        def.effectType === 'TRAP_CALL_HAUNTED' &&
        findTargetZone(defPlayer.monsters) !== -1 &&
        defPlayer.graveyard.some((g) => {
          const gd = getCard(g.cardId);
          return gd.category !== 'SPELL' && gd.category !== 'TRAP';
        })
      ) {
        eligible.push(idx);
      }
    }
  });

  return eligible;
}

function executeTrapEffect(
  state: DuelState,
  defenderOwner: 'player' | 'opponent',
  trapSlotIdx: number,
  trigger: 'ON_ATTACK' | 'ON_SUMMON',
  actorOwner: 'player' | 'opponent',
  actorSlotIdx: number
): { attackCancelled: boolean; state: DuelState } {
  const defender = state.players[defenderOwner];
  const actor = state.players[actorOwner];
  const trapSlot = defender.spellTraps[trapSlotIdx];
  if (!trapSlot) return { attackCancelled: false, state };

  const trapCard = getCard(trapSlot.cardId);
  defender.spellTraps[trapSlotIdx] = null;
  defender.graveyard.push({ instanceId: trapSlot.instanceId, cardId: trapSlot.cardId });

  if (defenderOwner === 'player') {
    state.stats.trapsTriggered += 1;
  }
  addMillenniumCharge(defender, 18);

  if (trigger === 'ON_SUMMON' && trapCard.effectType === 'TRAP_TRAP_HOLE') {
    const summoned = actor.monsters[actorSlotIdx];
    if (summoned) {
      const sCard = getCard(summoned.cardId);
      actor.monsters[actorSlotIdx] = null;
      actor.graveyard.push({ instanceId: summoned.instanceId, cardId: summoned.cardId });
      state.lastHoloEvent = makeHoloEvent({
        type: 'TRAP',
        owner: defenderOwner,
        cardId: trapSlot.cardId,
        zoneIndex: trapSlotIdx,
        targetZoneIndex: actorSlotIdx,
        label: `CHAÎNE CL2 — ${trapCard.name} détruit ${sCard.name} !`,
      });
      state.logs = addLog(
        state,
        `CHAÎNE CL2 ! ${defender.name} active ${trapCard.name} et détruit ${sCard.name} !`,
        'rose'
      );
      pushReplay(state, defenderOwner, 'TRAP', `${trapCard.name} détruit ${sCard.name}`);
    }
    return { attackCancelled: true, state: checkWinner(state) };
  }

  if (trapCard.effectType === 'TRAP_MIRROR_FORCE') {
    let destroyed = 0;
    for (let i = 0; i < 5; i++) {
      const m = actor.monsters[i];
      if (
        m &&
        m.position === 'ATK' &&
        getCard(m.cardId).effectType !== 'TRAP_IMMUNE' &&
        !getCard(m.cardId).isEgyptianGod
      ) {
        actor.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
        actor.monsters[i] = null;
        destroyed += 1;
      }
    }
    state.lastHoloEvent = makeHoloEvent({
      type: 'TRAP',
      owner: defenderOwner,
      cardId: trapSlot.cardId,
      zoneIndex: trapSlotIdx,
      label: `CHAÎNE CL2 — ${trapCard.name} pulvérise ${destroyed} attaquant(s) !`,
      isAceCutIn: true,
    });
    state.logs = addLog(
      state,
      `CHAÎNE CL2 ! ${defender.name} active ${trapCard.name} et détruit ${destroyed} monstre(s) en Attaque !`,
      'rose'
    );
    pushReplay(state, defenderOwner, 'TRAP', `${trapCard.name} (${destroyed} détruits)`);
    return { attackCancelled: true, state: checkWinner(state) };
  }

  if (trapCard.effectType === 'TRAP_MAGIC_CYLINDER') {
    const attacker = actor.monsters[actorSlotIdx];
    if (attacker) {
      const atkStats = getEffectiveStats(attacker, state, actorOwner);
      attacker.attacksRemaining = Math.max(0, attacker.attacksRemaining - 1);
      if (attacker.attacksRemaining === 0) attacker.hasAttacked = true;
      actor.lp -= atkStats.atk;
      if (defenderOwner === 'player') {
        state.stats.totalDamageDealt += atkStats.atk;
        state.stats.maxSingleHit = Math.max(state.stats.maxSingleHit, atkStats.atk);
      }
      state.lastHoloEvent = makeHoloEvent({
        type: 'TRAP',
        owner: defenderOwner,
        cardId: trapSlot.cardId,
        zoneIndex: trapSlotIdx,
        amount: atkStats.atk,
        label: `CHAÎNE CL2 — ${trapCard.name} renvoie ${atkStats.atk} dégâts !`,
      });
      state.logs = addLog(
        state,
        `CHAÎNE CL2 ! ${defender.name} active ${trapCard.name} : -${atkStats.atk} LP renvoyés !`,
        'rose'
      );
      pushReplay(state, defenderOwner, 'TRAP', `${trapCard.name} (-${atkStats.atk} LP)`);
    }
    return { attackCancelled: true, state: checkWinner(state) };
  }

  if (trapCard.effectType === 'TRAP_KUNAI_CHAIN') {
    const attacker = actor.monsters[actorSlotIdx];
    if (attacker) {
      attacker.position = 'DEF';
      attacker.attacksRemaining = 0;
      attacker.hasAttacked = true;
      attacker.isGlitched = true;
    }
    const bestAllyIdx = findStrongestMonsterIndex(defender, state, defenderOwner);
    if (bestAllyIdx !== -1 && defender.monsters[bestAllyIdx]) {
      defender.monsters[bestAllyIdx]!.atkBonus += 500;
    }
    state.lastHoloEvent = makeHoloEvent({
      type: 'TRAP',
      owner: defenderOwner,
      cardId: trapSlot.cardId,
      zoneIndex: trapSlotIdx,
      label: `CHAÎNE CL2 — ${trapCard.name} bloque l’attaquant (+500 ATK allié) !`,
    });
    state.logs = addLog(
      state,
      `CHAÎNE CL2 ! ${defender.name} active ${trapCard.name} : attaquant forcé en Défense !`,
      'rose'
    );
    pushReplay(state, defenderOwner, 'TRAP', `${trapCard.name} bloque l'attaque`);
    return { attackCancelled: true, state: checkWinner(state) };
  }

  if (trapCard.effectType === 'TRAP_CALL_HAUNTED') {
    const zone = findTargetZone(defender.monsters);
    const revCandidates = defender.graveyard
      .filter((c) => {
        const d = getCard(c.cardId);
        return d.category !== 'SPELL' && d.category !== 'TRAP';
      })
      .sort((a, b) => (getCard(b.cardId).def ?? 0) - (getCard(a.cardId).def ?? 0));
    if (zone !== -1 && revCandidates.length > 0) {
      const best = revCandidates[0];
      const gyIdx = defender.graveyard.findIndex((c) => c.instanceId === best.instanceId);
      if (gyIdx !== -1) defender.graveyard.splice(gyIdx, 1);
      defender.monsters[zone] = {
        instanceId: best.instanceId,
        cardId: best.cardId,
        position: 'DEF',
        faceDown: false,
        hasAttacked: false,
        attacksRemaining: 1,
        summonedThisTurn: true,
        changedPositionThisTurn: false,
        atkBonus: 0,
        defBonus: 0,
        equippedCardIds: [],
      };
      const attacker = actor.monsters[actorSlotIdx];
      if (attacker) {
        attacker.attacksRemaining = Math.max(0, attacker.attacksRemaining - 1);
        if (attacker.attacksRemaining === 0) attacker.hasAttacked = true;
      }
      state.lastHoloEvent = makeHoloEvent({
        type: 'TRAP',
        owner: defenderOwner,
        cardId: trapSlot.cardId,
        zoneIndex: zone,
        label: `CHAÎNE CL2 — ${trapCard.name} ressuscite ${getCard(best.cardId).name} en bouclier !`,
      });
      state.logs = addLog(
        state,
        `CHAÎNE CL2 ! ${defender.name} active ${trapCard.name} et bloque l’attaque avec ${getCard(best.cardId).name} !`,
        'rose'
      );
      return { attackCancelled: true, state: checkWinner(state) };
    }
  }

  return { attackCancelled: false, state };
}

export function canNormalSummonCard(
  state: DuelState,
  who: 'player' | 'opponent',
  handInstanceId: string
): { allowed: boolean; reason?: string; requiredTributes: number } {
  const p = state.players[who];
  if (state.winner) return { allowed: false, reason: 'Le duel est terminé.', requiredTributes: 0 };
  if (state.pendingChain) return { allowed: false, reason: 'Résolvez la Chaîne en cours.', requiredTributes: 0 };
  if (state.activePlayer !== who) return { allowed: false, reason: 'Ce n’est pas votre tour.', requiredTributes: 0 };
  if (state.phase !== 'MP1' && state.phase !== 'MP2') {
    return { allowed: false, reason: 'Invocation possible en Main Phase 1 ou 2.', requiredTributes: 0 };
  }
  if (p.normalSummonUsed) {
    return { allowed: false, reason: 'Invocation Normale déjà utilisée ce tour.', requiredTributes: 0 };
  }
  const inst = p.hand.find((c) => c.instanceId === handInstanceId);
  if (!inst) return { allowed: false, reason: 'Carte introuvable en main.', requiredTributes: 0 };
  const card = getCard(inst.cardId);
  if (card.category !== 'MONSTER') {
    return {
      allowed: false,
      reason:
        card.category === 'RITUAL'
          ? 'Utilisez la Magie Rituelle associée pour invoquer ce monstre.'
          : 'Cette carte n’est pas un monstre invocable normalement.',
      requiredTributes: 0,
    };
  }
  const requiredTributes = getRequiredTributes(card);
  const occupiedCount = p.monsters.filter((m) => m !== null).length;
  if (occupiedCount < requiredTributes) {
    if (canDivineCallGod(state, who, card)) {
      return { allowed: true, requiredTributes: 1 };
    }
    return {
      allowed: false,
      reason: card.isEgyptianGod
        ? 'Un Dieu Égyptien exige 2 Sacrifices (ou Appel Divin dès le Tour 4 : 1 Monstre + 1 carte du Cimetière) !'
        : `Nécessite ${requiredTributes} sacrifice(s) sur votre terrain.`,
      requiredTributes,
    };
  }
  const emptyZone = findTargetZone(p.monsters);
  if (emptyZone === -1 && requiredTributes === 0) {
    return { allowed: false, reason: 'Toutes vos zones Monstre sont occupées.', requiredTributes: 0 };
  }
  return { allowed: true, requiredTributes };
}

export function summonMonster(
  state: DuelState,
  who: 'player' | 'opponent',
  handInstanceId: string,
  position: BattlePosition,
  faceDown: boolean,
  tributeSlotIndices: number[] = [],
  preferredZoneIndex?: number
): DuelState {
  const check = canNormalSummonCard(state, who, handInstanceId);
  if (!check.allowed) return state;

  let next = cloneState(state);
  const p = next.players[who];
  const handIdx = p.hand.findIndex((c) => c.instanceId === handInstanceId);
  if (handIdx === -1) return state;
  const inst = p.hand[handIdx];
  const card = getCard(inst.cardId);

  const baseRequiredTributes = getRequiredTributes(card);
  const occupiedCount = p.monsters.filter((m) => m !== null).length;
  const usedDivineCalling =
    Boolean(card.isEgyptianGod) && occupiedCount < baseRequiredTributes && check.requiredTributes === 1;
  let banishedGyCardName: string | null = null;

  // Handle tributes
  if (check.requiredTributes > 0) {
    const validTributes = tributeSlotIndices.filter(
      (idx) => idx >= 0 && idx < 5 && p.monsters[idx] !== null
    );
    const chosen: number[] = [...validTributes];
    if (chosen.length < check.requiredTributes) {
      const candidates = p.monsters
        .map((m, i) => ({ m, i }))
        .filter((x) => x.m !== null && !chosen.includes(x.i))
        .sort(
          (a, b) =>
            getEffectiveStats(a.m!, next, who).atk - getEffectiveStats(b.m!, next, who).atk
        );
      for (const c of candidates) {
        if (chosen.length < check.requiredTributes) chosen.push(c.i);
      }
    }
    if (chosen.length < check.requiredTributes) return state;

    if (usedDivineCalling) {
      if (p.graveyard.length === 0) return state;
      const banished = p.graveyard.shift()!;
      banishedGyCardName = getCard(banished.cardId).name;
    }

    for (const idx of chosen) {
      const sacrificed = p.monsters[idx]!;
      p.graveyard.push({ instanceId: sacrificed.instanceId, cardId: sacrificed.cardId });
      p.monsters[idx] = null;
    }
    if (who === 'player') next.stats.tributesUsed += chosen.length;
  }

  const targetZone = findTargetZone(p.monsters, preferredZoneIndex);
  if (targetZone === -1) return state;

  p.hand.splice(handIdx, 1);
  p.normalSummonUsed = true;

  const isFaceDown = position === 'DEF' && faceDown;
  p.monsters[targetZone] = {
    instanceId: inst.instanceId,
    cardId: inst.cardId,
    position: isFaceDown ? 'DEF' : position,
    faceDown: isFaceDown,
    hasAttacked: false,
    attacksRemaining: card.effectType === 'DOUBLE_ATTACK' ? 2 : 1,
    summonedThisTurn: true,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };

  if (who === 'player') {
    next.stats.summonsCount += 1;
    if (card.isEgyptianGod) {
      next.stats.godsSummoned = (next.stats.godsSummoned ?? 0) + 1;
    }
  }
  addMillenniumCharge(p, card.isEgyptianGod ? 35 : check.requiredTributes > 0 ? 22 : 14);

  const isGod = Boolean(card.isEgyptianGod);
  const label = isFaceDown
    ? `${p.name} pose un monstre face verso en Défense.`
    : isGod
      ? usedDivineCalling
        ? `APPEL DIVIN (${card.name.toUpperCase()}) : 1 Sacrifice + ${banishedGyCardName} banni du Cimetière !`
        : `INVOCATION DIVINE : ${card.name.toUpperCase()} DESCEND SUR L’ARÈNE !`
      : check.requiredTributes > 0
        ? `INVOCATION SACRIFICE : ${card.name} (ATK ${card.atk} / DEF ${card.def}) !`
        : `INVOCATION : ${card.name} (${position === 'ATK' ? 'Attaque' : 'Défense'}) !`;

  next.lastHoloEvent = makeHoloEvent({
    type: isGod ? 'GOD_SUMMON' : 'SUMMON',
    owner: who,
    cardId: isFaceDown ? undefined : inst.cardId,
    zoneIndex: targetZone,
    label,
    isAceCutIn: !isFaceDown && Boolean(card.isAceMonster),
  });
  next.logs = addLog(next, label, isGod ? 'gold' : who === 'player' ? 'cyan' : 'gold');
  pushReplay(next, who, 'SUMMON', isFaceDown ? 'Monstre posé face verso' : card.name);

  if (!isFaceDown) {
    next = applyOnSummonEffect(next, who, card, targetZone);
    if (next.winner) return next;

    // Check reactive Trap Hole chain
    const defender: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
    const eligible = getEligibleTrapSlots(next, defender, 'ON_SUMMON', next.players[who].monsters[targetZone]);
    if (eligible.length > 0) {
      if (defender === 'player' && next.mode !== 'MULTIPLAYER') {
        // Open interactive Chain Link prompt for player!
        next.pendingChain = {
          id: nextUid('chain'),
          trigger: 'ON_SUMMON',
          respondingPlayer: 'player',
          summonerOwner: who,
          summonedSlotIndex: targetZone,
          eligibleTrapSlots: eligible,
          chainLinks: [
            {
              linkNumber: 1,
              owner: who,
              cardId: inst.cardId,
              label: `Invocation de ${card.name}`,
            },
          ],
        };
        return next;
      } else {
        // AI or direct resolution triggers immediately
        const res = executeTrapEffect(next, defender, eligible[0], 'ON_SUMMON', who, targetZone);
        next = res.state;
      }
    }
  }
  return checkWinner(next);
}

export function toggleMonsterPosition(
  state: DuelState,
  who: 'player' | 'opponent',
  slotIndex: number
): DuelState {
  if (state.winner || state.pendingChain || state.activePlayer !== who) return state;
  if (state.phase !== 'MP1' && state.phase !== 'MP2') return state;

  const next = cloneState(state);
  const p = next.players[who];
  const oppOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const opp = next.players[oppOwner];
  const slot = p.monsters[slotIndex];
  if (!slot || slot.summonedThisTurn || slot.changedPositionThisTurn) return state;

  const card = getCard(slot.cardId);
  if (slot.faceDown) {
    slot.faceDown = false;
    slot.position = 'ATK';
    slot.changedPositionThisTurn = true;
    next.logs = addLog(next, `INVOCATION FLIP : ${card.name} passe en Attaque !`, 'cyan');
    next.lastHoloEvent = makeHoloEvent({
      type: 'SUMMON',
      owner: who,
      cardId: slot.cardId,
      zoneIndex: slotIndex,
      label: `INVOCATION FLIP : ${card.name} !`,
    });

    if (card.effectType === 'FLIP_DESTROY') {
      const targetIdx = findStrongestMonsterIndex(opp, next, oppOwner);
      if (targetIdx !== -1) {
        const destroyed = opp.monsters[targetIdx]!;
        opp.monsters[targetIdx] = null;
        opp.graveyard.push({ instanceId: destroyed.instanceId, cardId: destroyed.cardId });
        next.logs = addLog(
          next,
          `Effet FLIP de ${card.name} : détruit ${getCard(destroyed.cardId).name} !`,
          'gold'
        );
      }
    } else if (card.effectType === 'FLIP_BOUNCE') {
      const targetIdx = findStrongestMonsterIndex(opp, next, oppOwner);
      if (targetIdx !== -1) {
        const bounced = opp.monsters[targetIdx]!;
        opp.monsters[targetIdx] = null;
        opp.hand.push({ instanceId: bounced.instanceId, cardId: bounced.cardId });
        next.logs = addLog(
          next,
          `Effet FLIP de ${card.name} : renvoie ${getCard(bounced.cardId).name} dans la main adverse !`,
          'gold'
        );
      }
    }
  } else {
    slot.position = slot.position === 'ATK' ? 'DEF' : 'ATK';
    slot.changedPositionThisTurn = true;
    next.logs = addLog(
      next,
      `${card.name} passe en Position ${slot.position === 'ATK' ? 'd’Attaque' : 'de Défense'}.`,
      'slate'
    );
  }
  return next;
}

export function canFusionSummon(state: DuelState, who: 'player' | 'opponent'): CardInstance | null {
  const p = state.players[who];
  const fusions = p.extraDeck.filter((c) => getCard(c.cardId).category === 'FUSION');
  if (fusions.length === 0) return null;
  const availableMonsters = [
    ...p.hand.filter((c) => getCard(c.cardId).category === 'MONSTER'),
    ...p.monsters
      .filter((m): m is FieldMonsterSlot => m !== null)
      .map((m) => ({ instanceId: m.instanceId, cardId: m.cardId })),
  ];
  if (availableMonsters.length < 2) return null;

  for (const fusionInst of fusions) {
    const fDef = getCard(fusionInst.cardId);
    const [matA, matB] = fDef.fusionMaterials ?? ['Dragon', 'LUMIÈRE'];
    const matchA = availableMonsters.find((m) => {
      const d = getCard(m.cardId);
      return d.archetype === matA || d.attribute === matA;
    });
    const matchB = availableMonsters.find((m) => {
      if (matchA && m.instanceId === matchA.instanceId) return false;
      const d = getCard(m.cardId);
      return d.archetype === matB || d.attribute === matB || d.category === 'MONSTER';
    });
    if (matchA && matchB) return fusionInst;
  }
  return fusions[0];
}

export function canRitualSummon(
  state: DuelState,
  who: 'player' | 'opponent',
  ritualSpellId: string
): { allowed: boolean; ritualMonsterInst?: CardInstance; tributeSourceIds?: string[]; reason?: string } {
  const p = state.players[who];
  const spell = getCard(ritualSpellId);
  const ritualInst = p.hand.find(
    (c) =>
      getCard(c.cardId).category === 'RITUAL' &&
      (!spell.ritualTargetId || c.cardId === spell.ritualTargetId)
  ) ?? p.hand.find((c) => getCard(c.cardId).category === 'RITUAL');

  if (!ritualInst) {
    return { allowed: false, reason: 'Aucun Monstre Rituel correspondant dans votre main.' };
  }
  const ritualDef = getCard(ritualInst.cardId);
  const reqLevel = ritualDef.level ?? 4;

  // Gather candidate tribute monsters from hand (excluding ritual monster) & field
  const candidates: { instanceId: string; level: number; source: 'hand' | 'field'; fieldIdx?: number }[] = [];
  p.monsters.forEach((m, idx) => {
    if (m) {
      const d = getCard(m.cardId);
      candidates.push({ instanceId: m.instanceId, level: d.level ?? 4, source: 'field', fieldIdx: idx });
    }
  });
  p.hand.forEach((c) => {
    if (c.instanceId === ritualInst.instanceId) return;
    const d = getCard(c.cardId);
    if (d.category === 'MONSTER') {
      candidates.push({ instanceId: c.instanceId, level: d.level ?? 4, source: 'hand' });
    }
  });

  // Sort ascending so we spend minimal levels >= reqLevel
  candidates.sort((a, b) => a.level - b.level);
  let sum = 0;
  const picked: string[] = [];
  for (const cand of candidates) {
    if (sum >= reqLevel) break;
    picked.push(cand.instanceId);
    sum += cand.level;
  }

  if (sum < reqLevel) {
    return { allowed: false, reason: `Sacrifices insuffisants (Niveau total requis : ${reqLevel}).` };
  }
  return { allowed: true, ritualMonsterInst: ritualInst, tributeSourceIds: picked };
}

export interface AvailableExtraSummon {
  extraInstance: CardInstance;
  card: CardDefinition;
  method: 'SYNCHRO' | 'XYZ' | 'LINK';
  materialSlotIndices: number[];
  label: string;
}

export function getAvailableExtraSummons(
  state: DuelState,
  who: 'player' | 'opponent'
): AvailableExtraSummon[] {
  if (state.winner || state.pendingChain || state.activePlayer !== who) return [];
  if (state.phase !== 'MP1' && state.phase !== 'MP2') return [];

  const p = state.players[who];
  const faceUpMonsters = p.monsters
    .map((m, idx) => ({ m, idx }))
    .filter((x): x is { m: FieldMonsterSlot; idx: number } => x.m !== null && !x.m.faceDown);

  const results: AvailableExtraSummon[] = [];

  for (const extraInst of p.extraDeck) {
    const def = getCard(extraInst.cardId);

    // 1. SYNCHRO: 1 Tuner + 1 non-Tuner summing to exact level (or 1 Tuner + 2 non-Tuners)
    if (def.category === 'SYNCHRO' && def.level) {
      const tuners = faceUpMonsters.filter((x) => getCard(x.m.cardId).isTuner);
      const nonTuners = faceUpMonsters.filter((x) => !getCard(x.m.cardId).isTuner);
      let found: number[] | null = null;

      for (const t of tuners) {
        const tLv = getCard(t.m.cardId).level ?? 1;
        for (const nt of nonTuners) {
          const ntLv = getCard(nt.m.cardId).level ?? 4;
          if (tLv + ntLv === def.level) {
            found = [t.idx, nt.idx];
            break;
          }
        }
        if (found) break;
        // Try 2 non-tuners
        for (let i = 0; i < nonTuners.length && !found; i++) {
          for (let j = i + 1; j < nonTuners.length && !found; j++) {
            const sum =
              tLv +
              (getCard(nonTuners[i].m.cardId).level ?? 4) +
              (getCard(nonTuners[j].m.cardId).level ?? 4);
            if (sum === def.level) {
              found = [t.idx, nonTuners[i].idx, nonTuners[j].idx];
            }
          }
        }
        if (found) break;
      }

      if (found) {
        results.push({
          extraInstance: extraInst,
          card: def,
          method: 'SYNCHRO',
          materialSlotIndices: found,
          label: `Synchro Nv ${def.level} (${found.length} matériels)`,
        });
      }
    }

    // 2. XYZ: 2 monsters of matching Level === Rank
    if (def.category === 'XYZ' && def.rank) {
      const matching = faceUpMonsters.filter((x) => {
        const d = getCard(x.m.cardId);
        return d.category !== 'XYZ' && d.category !== 'LINK' && d.level === def.rank;
      });
      if (matching.length >= 2) {
        results.push({
          extraInstance: extraInst,
          card: def,
          method: 'XYZ',
          materialSlotIndices: [matching[0].idx, matching[1].idx],
          label: `Xyz Rang ${def.rank} (2× Nv ${def.rank})`,
        });
      }
    }

    // 3. LINK: Link-1 (1 monster Lv <= 2) or Link-3 (2+ monsters)
    if (def.category === 'LINK' && def.linkRating) {
      if (def.linkRating === 1) {
        const low = faceUpMonsters.find((x) => {
          const d = getCard(x.m.cardId);
          return d.category !== 'LINK' && (d.level ?? 4) <= 2;
        });
        if (low) {
          results.push({
            extraInstance: extraInst,
            card: def,
            method: 'LINK',
            materialSlotIndices: [low.idx],
            label: `Lien-1 (1 monstre Nv ≤2)`,
          });
        }
      } else if (faceUpMonsters.length >= 2) {
        const matSlots = faceUpMonsters.slice(0, Math.min(2, faceUpMonsters.length)).map((x) => x.idx);
        results.push({
          extraInstance: extraInst,
          card: def,
          method: 'LINK',
          materialSlotIndices: matSlots,
          label: `Lien-${def.linkRating} (${matSlots.length} monstres)`,
        });
      }
    }
  }

  return results;
}

export function specialSummonFromExtraDeck(
  state: DuelState,
  who: 'player' | 'opponent',
  extraInstanceId: string,
  preferredZoneIndex?: number
): DuelState {
  const options = getAvailableExtraSummons(state, who);
  const chosen = options.find((o) => o.extraInstance.instanceId === extraInstanceId);
  if (!chosen) return state;

  let next = cloneState(state);
  const p = next.players[who];
  const extraIdx = p.extraDeck.findIndex((c) => c.instanceId === extraInstanceId);
  if (extraIdx === -1) return state;

  const xyzMats: CardInstance[] = [];
  for (const slotIdx of chosen.materialSlotIndices) {
    const m = p.monsters[slotIdx];
    if (!m) return state;
    if (chosen.method === 'XYZ') {
      xyzMats.push({ instanceId: m.instanceId, cardId: m.cardId });
    } else {
      p.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
    }
    p.monsters[slotIdx] = null;
  }

  const targetZone = findTargetZone(p.monsters, preferredZoneIndex ?? chosen.materialSlotIndices[0]);
  if (targetZone === -1) return state;

  const [summonedInst] = p.extraDeck.splice(extraIdx, 1);
  const def = chosen.card;

  p.monsters[targetZone] = {
    instanceId: summonedInst.instanceId,
    cardId: summonedInst.cardId,
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: def.effectType === 'DOUBLE_ATTACK' ? 2 : 1,
    summonedThisTurn: true,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
    xyzMaterials: chosen.method === 'XYZ' ? xyzMats : undefined,
  };

  if (who === 'player') {
    next.stats.summonsCount += 1;
    next.stats.extraDeckSummons += 1;
  }
  addMillenniumCharge(p, 24);

  const label = `INVOCATION ${chosen.method} : ${def.name} (${def.atk} ATK) !`;
  next.lastHoloEvent = makeHoloEvent({
    type: chosen.method,
    owner: who,
    cardId: def.id,
    zoneIndex: targetZone,
    label,
    isAceCutIn: Boolean(def.isAceMonster),
  });
  next.logs = addLog(next, `${p.name} réalise une ${label}`, 'gold');
  pushReplay(next, who, chosen.method, def.name);

  next = applyOnSummonEffect(next, who, def, targetZone);
  return checkWinner(next);
}

export function detachXyzMaterial(
  state: DuelState,
  who: 'player' | 'opponent',
  slotIndex: number
): DuelState {
  if (state.winner || state.pendingChain || state.activePlayer !== who) return state;
  if (state.phase !== 'MP1' && state.phase !== 'MP2') return state;

  const next = cloneState(state);
  const p = next.players[who];
  const slot = p.monsters[slotIndex];
  if (!slot || !slot.xyzMaterials || slot.xyzMaterials.length === 0) return state;

  const detached = slot.xyzMaterials.pop()!;
  p.graveyard.push(detached);
  slot.atkBonus += 600;

  const card = getCard(slot.cardId);
  let extraMsg = '';
  if (card.id === 'numero_39_utopie') {
    p.lp += 800;
    extraMsg = ' et +800 LP';
  }

  next.lastHoloEvent = makeHoloEvent({
    type: 'XYZ',
    owner: who,
    cardId: slot.cardId,
    zoneIndex: slotIndex,
    label: `UNITÉ SUPERPOSÉE : ${card.name} gagne +600 ATK${extraMsg} !`,
  });
  next.logs = addLog(
    next,
    `${p.name} détache 1 Matériel Xyz de ${card.name} → +600 ATK${extraMsg} !`,
    'gold'
  );
  pushReplay(next, who, 'XYZ_DETACH', `${card.name} (+600 ATK)`);
  return next;
}

export function playSpellOrTrap(
  state: DuelState,
  who: 'player' | 'opponent',
  handInstanceId: string,
  setFaceDown = false,
  preferredZoneIndex?: number
): DuelState {
  if (state.winner || state.pendingChain || state.activePlayer !== who) return state;
  if (state.phase !== 'MP1' && state.phase !== 'MP2') return state;

  let next = cloneState(state);
  const p = next.players[who];
  const oppOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const opp = next.players[oppOwner];
  const handIdx = p.hand.findIndex((c) => c.instanceId === handInstanceId);
  if (handIdx === -1) return state;

  const inst = p.hand[handIdx];
  const card = getCard(inst.cardId);
  if (card.category !== 'SPELL' && card.category !== 'TRAP') return state;

  // Traps (or set Spells) go face-down into a Spell/Trap Zone
  if (card.category === 'TRAP' || setFaceDown) {
    const zoneIdx = findTargetZone(p.spellTraps, preferredZoneIndex);
    if (zoneIdx === -1) return state;
    p.hand.splice(handIdx, 1);
    p.spellTraps[zoneIdx] = {
      instanceId: inst.instanceId,
      cardId: inst.cardId,
      faceDown: true,
      setTurn: next.turn,
    };
    next.lastHoloEvent = makeHoloEvent({
      type: 'TRAP',
      owner: who,
      zoneIndex: zoneIdx,
      label: `${p.name} pose une carte face verso en zone Magie/Piège.`,
    });
    next.logs = addLog(next, `${p.name} pose une carte Magie/Piège face verso.`, 'slate');
    pushReplay(next, who, 'SET_ST', 'Carte Magie/Piège posée');
    return next;
  }

  if (who === 'player') next.stats.spellsPlayed += 1;
  addMillenniumCharge(p, 12);

  // Field Spell
  if (card.spellSubType === 'TERRAIN') {
    p.hand.splice(handIdx, 1);
    if (p.fieldSpell) p.graveyard.push(p.fieldSpell);
    p.fieldSpell = inst;
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `MAGIE DE TERRAIN : ${card.name} !`,
    });
    next.logs = addLog(next, `${p.name} active le Terrain ${card.name} !`, 'emerald');
    pushReplay(next, who, 'SPELL', `Terrain ${card.name}`);
    return next;
  }

  // Equip Spell
  if (card.spellSubType === 'ÉQUIPEMENT') {
    const targetIdx = findStrongestMonsterIndex(p, next, who);
    const stZone = findTargetZone(p.spellTraps, preferredZoneIndex);
    if (targetIdx === -1 || stZone === -1) return state;
    p.hand.splice(handIdx, 1);
    const monster = p.monsters[targetIdx]!;
    if (card.effectType === 'EQUIP_ATK_800') monster.atkBonus += 800;
    else {
      monster.atkBonus += 500;
      monster.defBonus += 500;
    }
    monster.equippedCardIds.push(inst.cardId);
    p.spellTraps[stZone] = {
      instanceId: inst.instanceId,
      cardId: inst.cardId,
      faceDown: false,
      setTurn: next.turn,
      equippedTargetInstanceId: monster.instanceId,
    };
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      zoneIndex: targetIdx,
      label: `ÉQUIPEMENT : ${card.name} renforce ${getCard(monster.cardId).name} (+800 ATK) !`,
    });
    next.logs = addLog(
      next,
      `${p.name} équipe ${card.name} sur ${getCard(monster.cardId).name} (+800 ATK) !`,
      'emerald'
    );
    pushReplay(next, who, 'SPELL', `${card.name} sur ${getCard(monster.cardId).name}`);
    return next;
  }

  // Swords of Revealing Light
  if (card.effectType === 'SWORDS_REVEALING') {
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    for (const m of opp.monsters) {
      if (m && m.faceDown) m.faceDown = false;
    }
    opp.swordsTurnsRemaining = 2;
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `ÉPÉES DE RÉVÉLATION : l’adversaire ne peut plus attaquer (2 tours) !`,
      isAceCutIn: true,
    });
    next.logs = addLog(
      next,
      `${p.name} active ${card.name} : monstres adverses révélés et attaques bloquées pendant 2 tours !`,
      'emerald'
    );
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  // Ritual Spell
  if (card.effectType === 'RITUAL_SUMMON') {
    const check = canRitualSummon(next, who, card.id);
    if (!check.allowed || !check.ritualMonsterInst || !check.tributeSourceIds) return state;

    // Remove Ritual Spell
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);

    // Remove Ritual Monster from hand
    const ritHandIdx = p.hand.findIndex((c) => c.instanceId === check.ritualMonsterInst!.instanceId);
    if (ritHandIdx === -1) return state;
    const [ritualInst] = p.hand.splice(ritHandIdx, 1);

    // Send tributes from field or hand to GY
    for (const tid of check.tributeSourceIds) {
      const fIdx = p.monsters.findIndex((m) => m?.instanceId === tid);
      if (fIdx !== -1 && p.monsters[fIdx]) {
        const m = p.monsters[fIdx]!;
        p.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
        p.monsters[fIdx] = null;
      } else {
        const hIdx = p.hand.findIndex((c) => c.instanceId === tid);
        if (hIdx !== -1) {
          const [hm] = p.hand.splice(hIdx, 1);
          p.graveyard.push(hm);
        }
      }
    }

    const targetZone = findTargetZone(p.monsters);
    if (targetZone === -1) return state;
    const ritDef = getCard(ritualInst.cardId);

    p.monsters[targetZone] = {
      instanceId: ritualInst.instanceId,
      cardId: ritualInst.cardId,
      position: 'ATK',
      faceDown: false,
      hasAttacked: false,
      attacksRemaining: ritDef.effectType === 'DOUBLE_ATTACK' ? 2 : 1,
      summonedThisTurn: true,
      changedPositionThisTurn: false,
      atkBonus: ritDef.id === 'paladin_dragon_blanc' ? 500 : 0,
      defBonus: 0,
      equippedCardIds: [],
    };
    if (who === 'player') next.stats.summonsCount += 1;

    next.lastHoloEvent = makeHoloEvent({
      type: 'RITUAL',
      owner: who,
      cardId: ritDef.id,
      zoneIndex: targetZone,
      label: `INVOCATION RITUELLE : ${ritDef.name} (${ritDef.atk} ATK) !`,
      isAceCutIn: true,
    });
    next.logs = addLog(next, `RITUEL ! ${p.name} invoque ${ritDef.name} !`, 'gold');
    pushReplay(next, who, 'RITUAL', ritDef.name);
    return checkWinner(next);
  }

  // Pot of Greed
  if (card.effectType === 'DRAW_TWO') {
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    next = drawCards(next, who, 2);
    if (!next.winner) {
      next.lastHoloEvent = makeHoloEvent({
        type: 'SPELL',
        owner: who,
        cardId: inst.cardId,
        label: `MAGIE : ${card.name} — Piochez 2 cartes !`,
      });
    }
    next.logs = addLog(next, `${p.name} active ${card.name} et pioche 2 cartes !`, 'emerald');
    pushReplay(next, who, 'SPELL', `${card.name} (+2 cartes)`);
    return checkWinner(next);
  }

  // Raigeki
  if (card.effectType === 'DESTROY_OPP_MONSTERS') {
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    let destroyedCount = 0;
    for (let i = 0; i < 5; i++) {
      const m = opp.monsters[i];
      if (m) {
        opp.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
        opp.monsters[i] = null;
        destroyedCount += 1;
      }
    }
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `RAIGEKI : ${destroyedCount} monstre(s) adverse(s) foudroyé(s) !`,
      isAceCutIn: true,
    });
    next.logs = addLog(
      next,
      `${p.name} active ${card.name} : ${destroyedCount} monstre(s) adverse(s) détruit(s) !`,
      'emerald'
    );
    pushReplay(next, who, 'SPELL', `${card.name} (${destroyedCount} détruits)`);
    return next;
  }

  // Dark Hole
  if (card.effectType === 'DESTROY_ALL_MONSTERS') {
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    for (const side of [p, opp]) {
      for (let i = 0; i < 5; i++) {
        const m = side.monsters[i];
        if (m) {
          side.graveyard.push({ instanceId: m.instanceId, cardId: m.cardId });
          side.monsters[i] = null;
        }
      }
    }
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `TROU NOIR : tous les monstres sont engloutis !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} : tous les monstres sont détruits !`, 'emerald');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  // Mystical Space Typhoon
  if (card.effectType === 'DESTROY_SPELL_TRAP') {
    const oppStIdx = opp.spellTraps.findIndex((s) => s !== null);
    if (oppStIdx === -1 && !opp.fieldSpell) return state;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    if (oppStIdx !== -1) {
      const destroyed = opp.spellTraps[oppStIdx]!;
      opp.graveyard.push({ instanceId: destroyed.instanceId, cardId: destroyed.cardId });
      opp.spellTraps[oppStIdx] = null;
    } else if (opp.fieldSpell) {
      opp.graveyard.push(opp.fieldSpell);
      opp.fieldSpell = null;
    }
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `TYPHON : détruit 1 Magie/Piège adverse !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} et détruit une Magie/Piège adverse !`, 'emerald');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  // Expansion Spells: SWORDS_FREEZE, DRAW_CARDS, BURN_DAMAGE, HEAL_LP, BUFF_ALL_OWN, DESTROY_ONE_OPP_MONSTER, DESTROY_BACKROW
  if (card.effectType === 'SWORDS_FREEZE') {
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    opp.swordsTurnsRemaining = 2;
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : bloque les attaques adverses !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} : les attaques adverses sont gelées !`, 'emerald');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  if (card.effectType === 'DRAW_CARDS') {
    const count = Math.max(1, card.effectValue ?? 2);
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    next = drawCards(next, who, count);
    if (!next.winner) {
      next.lastHoloEvent = makeHoloEvent({
        type: 'SPELL',
        owner: who,
        cardId: inst.cardId,
        label: `MAGIE : ${card.name} (+${count} carte(s)) !`,
      });
    }
    next.logs = addLog(next, `${p.name} active ${card.name} et pioche ${count} carte(s) !`, 'emerald');
    pushReplay(next, who, 'SPELL', `${card.name} (+${count})`);
    return checkWinner(next);
  }

  if (card.effectType === 'BURN_DAMAGE') {
    const dmg = card.effectValue ?? 800;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    opp.lp = Math.max(0, opp.lp - dmg);
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : -${dmg} LP adverses !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} : ${opp.name} perd ${dmg} LP !`, 'rose');
    pushReplay(next, who, 'SPELL', `${card.name} (-${dmg} LP)`);
    return checkWinner(next);
  }

  if (card.effectType === 'HEAL_LP') {
    const heal = card.effectValue ?? 1000;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    p.lp += heal;
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : +${heal} LP !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} et récupère +${heal} LP !`, 'emerald');
    pushReplay(next, who, 'SPELL', `${card.name} (+${heal} LP)`);
    return next;
  }

  if (card.effectType === 'BUFF_ALL_OWN') {
    const bonus = card.effectValue ?? 500;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    for (const m of p.monsters) {
      if (m) {
        m.atkBonus += bonus;
        m.defBonus += bonus;
      }
    }
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : +${bonus} ATK/DEF à tous vos monstres !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} (+${bonus} ATK/DEF) !`, 'gold');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  if (card.effectType === 'DESTROY_ONE_OPP_MONSTER') {
    const targetIdx = opp.monsters.findIndex((m) => m !== null);
    if (targetIdx === -1) return state;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    const victim = opp.monsters[targetIdx]!;
    opp.graveyard.push({ instanceId: victim.instanceId, cardId: victim.cardId });
    opp.monsters[targetIdx] = null;
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : détruit ${getCard(victim.cardId).name} !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} et détruit ${getCard(victim.cardId).name} !`, 'emerald');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  if (card.effectType === 'DESTROY_BACKROW') {
    let wiped = 0;
    for (let i = 0; i < 5; i++) {
      const st = opp.spellTraps[i];
      if (st) {
        opp.graveyard.push({ instanceId: st.instanceId, cardId: st.cardId });
        opp.spellTraps[i] = null;
        wiped += 1;
      }
    }
    if (opp.fieldSpell) {
      opp.graveyard.push(opp.fieldSpell);
      opp.fieldSpell = null;
      wiped += 1;
    }
    if (wiped === 0) return state;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);
    next.lastHoloEvent = makeHoloEvent({
      type: 'SPELL',
      owner: who,
      cardId: inst.cardId,
      label: `${card.name} : ${wiped} Magie/Piège détruite(s) !`,
    });
    next.logs = addLog(next, `${p.name} active ${card.name} et balaie ${wiped} carte(s) Magie/Piège !`, 'emerald');
    pushReplay(next, who, 'SPELL', card.name);
    return next;
  }

  // Monster Reborn
  if (card.effectType === 'REVIVE_MONSTER') {
    const targetZone = findTargetZone(p.monsters);
    if (targetZone === -1) return state;
    const allGy = [
      ...p.graveyard.map((c) => ({ c, from: 'self' as const })),
      ...opp.graveyard.map((c) => ({ c, from: 'opp' as const })),
    ]
      .filter((x) => {
        const def = getCard(x.c.cardId);
        return def.category !== 'SPELL' && def.category !== 'TRAP';
      })
      .sort((a, b) => (getCard(b.c.cardId).atk ?? 0) - (getCard(a.c.cardId).atk ?? 0));

    if (allGy.length === 0) return state;
    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);

    const best = allGy[0];
    const sourceGy = best.from === 'self' ? p.graveyard : opp.graveyard;
    const gyIdx = sourceGy.findIndex((c) => c.instanceId === best.c.instanceId);
    if (gyIdx !== -1) sourceGy.splice(gyIdx, 1);

    const revCard = getCard(best.c.cardId);
    p.monsters[targetZone] = {
      instanceId: best.c.instanceId,
      cardId: best.c.cardId,
      position: 'ATK',
      faceDown: false,
      hasAttacked: false,
      attacksRemaining: revCard.effectType === 'DOUBLE_ATTACK' ? 2 : 1,
      summonedThisTurn: true,
      changedPositionThisTurn: false,
      atkBonus: 0,
      defBonus: 0,
      equippedCardIds: [],
    };
    next.lastHoloEvent = makeHoloEvent({
      type: 'SUMMON',
      owner: who,
      cardId: best.c.cardId,
      zoneIndex: targetZone,
      label: `MONSTER REBORN : ${revCard.name} revient du Cimetière !`,
      isAceCutIn: Boolean(revCard.isAceMonster),
    });
    next.logs = addLog(next, `${p.name} active ${card.name} et ressuscite ${revCard.name} !`, 'emerald');
    pushReplay(next, who, 'SPELL', `Monster Reborn → ${revCard.name}`);
    return next;
  }

  // Polymerization Fusion Summon
  if (card.effectType === 'FUSION_SUMMON') {
    const fusionInst = canFusionSummon(next, who);
    if (!fusionInst) return state;

    const handMonsters = p.hand.filter(
      (c) => c.instanceId !== inst.instanceId && getCard(c.cardId).category === 'MONSTER'
    );
    const fieldMonsters = p.monsters
      .map((m, idx) => ({ m, idx }))
      .filter((x): x is { m: FieldMonsterSlot; idx: number } => x.m !== null)
      .sort((a, b) => (getCard(a.m.cardId).atk ?? 0) - (getCard(b.m.cardId).atk ?? 0));

    let materialsNeeded = 2;
    const removedHandIds: string[] = [];
    const removedFieldIdx: number[] = [];

    for (const hm of handMonsters) {
      if (materialsNeeded > 0) {
        removedHandIds.push(hm.instanceId);
        materialsNeeded -= 1;
      }
    }
    for (const fm of fieldMonsters) {
      if (materialsNeeded > 0) {
        removedFieldIdx.push(fm.idx);
        materialsNeeded -= 1;
      }
    }
    if (materialsNeeded > 0) return state;

    p.hand.splice(handIdx, 1);
    p.graveyard.push(inst);

    for (const rid of removedHandIds) {
      const idx = p.hand.findIndex((c) => c.instanceId === rid);
      if (idx !== -1) {
        const [mat] = p.hand.splice(idx, 1);
        p.graveyard.push(mat);
      }
    }
    for (const fidx of removedFieldIdx) {
      const mat = p.monsters[fidx];
      if (mat) {
        p.graveyard.push({ instanceId: mat.instanceId, cardId: mat.cardId });
        p.monsters[fidx] = null;
      }
    }

    const targetZone = findTargetZone(p.monsters);
    if (targetZone === -1) return state;

    const extraIdx = p.extraDeck.findIndex((c) => c.instanceId === fusionInst.instanceId);
    if (extraIdx !== -1) p.extraDeck.splice(extraIdx, 1);

    const fDef = getCard(fusionInst.cardId);
    p.monsters[targetZone] = {
      instanceId: fusionInst.instanceId,
      cardId: fusionInst.cardId,
      position: 'ATK',
      faceDown: false,
      hasAttacked: false,
      attacksRemaining: fDef.effectType === 'DOUBLE_ATTACK' ? 2 : 1,
      summonedThisTurn: true,
      changedPositionThisTurn: false,
      atkBonus: fDef.id === 'paladin_tenebres' ? 500 : 0,
      defBonus: 0,
      equippedCardIds: [],
    };
    if (who === 'player') {
      next.stats.summonsCount += 1;
      next.stats.extraDeckSummons += 1;
    }

    next.lastHoloEvent = makeHoloEvent({
      type: 'FUSION',
      owner: who,
      cardId: fusionInst.cardId,
      zoneIndex: targetZone,
      label: `INVOCATION FUSION : ${fDef.name} (${fDef.atk} ATK) !`,
      isAceCutIn: true,
    });
    next.logs = addLog(next, `FUSION ! ${p.name} invoque ${fDef.name} depuis l’Extra Deck !`, 'gold');
    pushReplay(next, who, 'FUSION', fDef.name);
    return next;
  }

  return state;
}

export function advancePhase(state: DuelState): DuelState {
  if (state.winner || state.pendingChain) return state;
  const next = cloneState(state);

  if (next.phase === 'DP') {
    next.phase = 'SP';
    return next;
  }
  if (next.phase === 'SP') {
    next.phase = 'MP1';
    return next;
  }
  if (next.phase === 'MP1') {
    if (next.turn === 1 && !next.puzzleId) {
      return endTurn(next);
    }
    if (next.players[next.activePlayer].swordsTurnsRemaining > 0) {
      next.logs = addLog(
        next,
        `Épées de Révélation de la Lumière bloquent votre Battle Phase (${next.players[next.activePlayer].swordsTurnsRemaining} tour(s) restant(s)) !`,
        'gold'
      );
      return endTurn(next);
    }
    next.phase = 'BP';
    next.logs = addLog(
      next,
      `Battle Phase — ${next.players[next.activePlayer].name} peut déclarer ses attaques !`,
      'gold'
    );
    return next;
  }
  if (next.phase === 'BP') {
    next.phase = 'MP2';
    next.logs = addLog(next, `Main Phase 2.`, 'slate');
    return next;
  }
  if (next.phase === 'MP2' || next.phase === 'EP') {
    return endTurn(next);
  }
  return next;
}

export function endTurn(state: DuelState): DuelState {
  if (state.winner || state.pendingChain) return state;
  let next = cloneState(state);

  // Puzzle mode: failing to win within puzzleMaxTurn ends in defeat!
  if (next.puzzleId && next.puzzleMaxTurn && next.turn >= next.puzzleMaxTurn && next.activePlayer === 'player') {
    next.winner = 'opponent';
    next.winReason = 'Énigme échouée : vous deviez remporter la victoire en 1 seul tour !';
    next.logs = addLog(next, next.winReason, 'rose');
    return next;
  }

  // Decrement Swords & Overdrive counters at end of active player's turn
  if (next.players[next.activePlayer].swordsTurnsRemaining > 0) {
    next.players[next.activePlayer].swordsTurnsRemaining -= 1;
  }
  if ((next.players[next.activePlayer].overdriveTurnsRemaining ?? 0) > 0) {
    next.players[next.activePlayer].overdriveTurnsRemaining = Math.max(
      0,
      (next.players[next.activePlayer].overdriveTurnsRemaining ?? 0) - 1
    );
  }
  next.players[next.activePlayer].millenniumUsedThisTurn = false;

  const nextPlayer: 'player' | 'opponent' =
    next.activePlayer === 'player' ? 'opponent' : 'player';

  next.turn += 1;
  next.activePlayer = nextPlayer;
  next.phase = 'MP1';
  next.pendingChain = null;

  // Rotate Magnetic Field attribute if active
  if (next.specialRule === 'MAGNETIC_FIELD') {
    next.magneticAttribute = MAGNETIC_ROTATION[(next.turn - 1) % MAGNETIC_ROTATION.length];
  }

  const p = next.players[nextPlayer];
  p.normalSummonUsed = false;
  p.millenniumUsedThisTurn = false;
  addMillenniumCharge(p, 8);
  for (const m of p.monsters) {
    if (m) {
      const def = getCard(m.cardId);
      m.hasAttacked = false;
      m.attacksRemaining = def.effectType === 'DOUBLE_ATTACK' ? 2 : 1;
      m.summonedThisTurn = false;
      m.changedPositionThisTurn = false;
    }
  }

  const drawCount = next.specialRule === 'DOUBLE_DRAW' ? 2 : 1;
  next = drawCards(next, nextPlayer, drawCount);
  if (!next.winner) {
    next.logs = addLog(
      next,
      `Tour ${next.turn} — ${next.players[nextPlayer].name} pioche ${drawCount} carte(s) (Main Phase 1).`,
      nextPlayer === 'player' ? 'cyan' : 'gold'
    );
  }
  return next;
}

function resolveBattleDamage(
  next: DuelState,
  who: 'player' | 'opponent',
  attackerSlotIdx: number,
  targetSlotIdx: number | 'DIRECT'
): DuelState {
  const attackerPlayer = next.players[who];
  const defenderOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const defenderPlayer = next.players[defenderOwner];

  const attacker = attackerPlayer.monsters[attackerSlotIdx];
  if (!attacker || attacker.faceDown || attacker.position !== 'ATK' || attacker.attacksRemaining <= 0) {
    return next;
  }

  const attackerCard = getCard(attacker.cardId);
  const attackerStats = getEffectiveStats(attacker, next, who);

  attacker.attacksRemaining -= 1;
  if (attacker.attacksRemaining <= 0) {
    attacker.hasAttacked = true;
  }

  if (targetSlotIdx === 'DIRECT') {
    defenderPlayer.lp -= attackerStats.atk;
    addMillenniumCharge(defenderPlayer, Math.min(48, Math.max(12, Math.round(attackerStats.atk / 75))));
    addMillenniumCharge(attackerPlayer, 10);
    if (who === 'player') {
      next.stats.totalDamageDealt += attackerStats.atk;
      next.stats.maxSingleHit = Math.max(next.stats.maxSingleHit, attackerStats.atk);
    }
    let healNote = '';
    if (attackerCard.effectType === 'LIFE_DRAIN') {
      const heal = Math.floor(attackerStats.atk * 0.5);
      attackerPlayer.lp += heal;
      healNote = ` (+${heal} LP drainés)`;
    }
    next.lastHoloEvent = makeHoloEvent({
      type: 'DIRECT_ATTACK',
      owner: who,
      cardId: attacker.cardId,
      zoneIndex: attackerSlotIdx,
      amount: attackerStats.atk,
      attackerDestroyed: false,
      defenderDestroyed: false,
      label: `ATTAQUE DIRECTE : ${attackerCard.name} inflige ${attackerStats.atk} dégâts !`,
    });
    next.logs = addLog(
      next,
      `${attackerCard.name} attaque directement ${defenderPlayer.name} : -${attackerStats.atk} LP${healNote} !`,
      who === 'player' ? 'gold' : 'rose'
    );
    pushReplay(next, who, 'DIRECT_ATTACK', `${attackerCard.name} (-${attackerStats.atk} LP)`);
    return checkWinner(next);
  }

  const target = defenderPlayer.monsters[targetSlotIdx];
  if (!target) return next;

  const targetCard = getCard(target.cardId);
  const wasFaceDown = target.faceDown;
  if (wasFaceDown) target.faceDown = false;
  const targetStats = getEffectiveStats(target, next, defenderOwner);

  if (target.position === 'ATK') {
    if (attackerStats.atk > targetStats.atk) {
      const diff = attackerStats.atk - targetStats.atk;
      defenderPlayer.lp -= diff;
      if (diff > 0) {
        addMillenniumCharge(defenderPlayer, Math.min(42, Math.max(10, Math.round(diff / 80))));
      }
      addMillenniumCharge(attackerPlayer, 10);
      if (who === 'player') {
        next.stats.totalDamageDealt += diff;
        next.stats.maxSingleHit = Math.max(next.stats.maxSingleHit, diff);
      }
      defenderPlayer.graveyard.push({ instanceId: target.instanceId, cardId: target.cardId });
      defenderPlayer.monsters[targetSlotIdx] = null;

      if (attackerCard.effectType === 'LIFE_DRAIN' && diff > 0) {
        attackerPlayer.lp += Math.floor(diff * 0.5);
      }

      next.lastHoloEvent = makeHoloEvent({
        type: 'ATTACK',
        owner: who,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'ATK',
        attackerDestroyed: false,
        defenderDestroyed: true,
        amount: diff,
        label: `${attackerCard.name} détruit ${targetCard.name} (-${diff} LP) !`,
      });
      next.logs = addLog(
        next,
        `COMBAT : ${attackerCard.name} (${attackerStats.atk}) détruit ${targetCard.name} (${targetStats.atk}) → -${diff} LP !`,
        who === 'player' ? 'gold' : 'rose'
      );
      pushReplay(next, who, 'ATTACK', `${attackerCard.name} détruit ${targetCard.name} (-${diff} LP)`);
    } else if (attackerStats.atk === targetStats.atk) {
      defenderPlayer.graveyard.push({ instanceId: target.instanceId, cardId: target.cardId });
      defenderPlayer.monsters[targetSlotIdx] = null;
      attackerPlayer.graveyard.push({ instanceId: attacker.instanceId, cardId: attacker.cardId });
      attackerPlayer.monsters[attackerSlotIdx] = null;

      next.lastHoloEvent = makeHoloEvent({
        type: 'DESTROY',
        owner: who,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'ATK',
        attackerDestroyed: true,
        defenderDestroyed: true,
        amount: 0,
        label: `DOUBLE DESTRUCTION : ${attackerCard.name} et ${targetCard.name} !`,
      });
      next.logs = addLog(
        next,
        `ÉGALITÉ : ${attackerCard.name} et ${targetCard.name} s’autodétruisent !`,
        'slate'
      );
    } else {
      const diff = targetStats.atk - attackerStats.atk;
      attackerPlayer.lp -= diff;
      if (diff > 0) {
        addMillenniumCharge(attackerPlayer, Math.min(40, Math.max(10, Math.round(diff / 80))));
      }
      attackerPlayer.graveyard.push({ instanceId: attacker.instanceId, cardId: attacker.cardId });
      attackerPlayer.monsters[attackerSlotIdx] = null;

      next.lastHoloEvent = makeHoloEvent({
        type: 'DAMAGE',
        owner: defenderOwner,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'ATK',
        attackerDestroyed: true,
        defenderDestroyed: false,
        amount: diff,
        label: `CONTRE-CHOC : ${attackerCard.name} détruit (-${diff} LP) !`,
      });
      next.logs = addLog(
        next,
        `CONTRE : ${targetCard.name} (${targetStats.atk}) repousse et détruit ${attackerCard.name} (-${diff} LP) !`,
        who === 'player' ? 'rose' : 'gold'
      );
    }
  } else {
    // ATK vs DEF
    if (attackerStats.atk > targetStats.def) {
      defenderPlayer.graveyard.push({ instanceId: target.instanceId, cardId: target.cardId });
      defenderPlayer.monsters[targetSlotIdx] = null;
      let pierceDmg = 0;
      const hasOverdrivePierce = (attackerPlayer.overdriveTurnsRemaining ?? 0) > 0;
      if (
        attackerCard.effectType === 'PIERCING' ||
        attackerCard.effectType === 'GOD_RA' ||
        hasOverdrivePierce
      ) {
        pierceDmg = attackerStats.atk - targetStats.def;
        defenderPlayer.lp -= pierceDmg;
        if (pierceDmg > 0) {
          addMillenniumCharge(defenderPlayer, Math.min(35, Math.max(8, Math.round(pierceDmg / 80))));
        }
        if (who === 'player') {
          next.stats.totalDamageDealt += pierceDmg;
          next.stats.maxSingleHit = Math.max(next.stats.maxSingleHit, pierceDmg);
        }
      }
      next.lastHoloEvent = makeHoloEvent({
        type: 'ATTACK',
        owner: who,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'DEF',
        attackerDestroyed: false,
        defenderDestroyed: true,
        amount: pierceDmg,
        label:
          pierceDmg > 0
            ? `PERFORATION : ${targetCard.name} détruit (-${pierceDmg} LP) !`
            : `${attackerCard.name} brise la défense de ${targetCard.name} !`,
      });
      next.logs = addLog(
        next,
        pierceDmg > 0
          ? `PERFORATION ! ${attackerCard.name} détruit ${targetCard.name} (DEF ${targetStats.def}) → -${pierceDmg} LP !`
          : `${attackerCard.name} détruit ${targetCard.name} en Défense (0 dommage LP).`,
        who === 'player' ? 'cyan' : 'rose'
      );
    } else if (attackerStats.atk < targetStats.def) {
      const recoil = targetStats.def - attackerStats.atk;
      attackerPlayer.lp -= recoil;
      attacker.isGlitched = true; // Visual hologram glitch on blocked recoil!
      next.lastHoloEvent = makeHoloEvent({
        type: 'DAMAGE',
        owner: defenderOwner,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'DEF',
        attackerDestroyed: false,
        defenderDestroyed: false,
        isDefenseBlock: true,
        amount: recoil,
        label: `MURAILLE DEF : ${attackerPlayer.name} subit -${recoil} LP de recul !`,
      });
      next.logs = addLog(
        next,
        `DÉFENSE SOLIDE ! ${targetCard.name} (DEF ${targetStats.def}) bloque ${attackerCard.name} → -${recoil} LP !`,
        who === 'player' ? 'rose' : 'gold'
      );
    } else {
      next.lastHoloEvent = makeHoloEvent({
        type: 'ATTACK',
        owner: who,
        cardId: attacker.cardId,
        targetCardId: target.cardId,
        zoneIndex: attackerSlotIdx,
        targetZoneIndex: targetSlotIdx,
        defenderPosition: 'DEF',
        attackerDestroyed: false,
        defenderDestroyed: false,
        isDefenseBlock: true,
        amount: 0,
        label: `BOUCLIER DEF : ${targetCard.name} bloque l'attaque de ${attackerCard.name} !`,
      });
      next.logs = addLog(
        next,
        `${attackerCard.name} attaque ${targetCard.name} (DEF égale) : aucun monstre détruit.`,
        'slate'
      );
    }

    // Trigger FLIP effect if target was attacked face-down
    if (wasFaceDown) {
      if (targetCard.effectType === 'FLIP_DESTROY') {
        const strongIdx = findStrongestMonsterIndex(attackerPlayer, next, who);
        if (strongIdx !== -1) {
          const victim = attackerPlayer.monsters[strongIdx]!;
          attackerPlayer.graveyard.push({ instanceId: victim.instanceId, cardId: victim.cardId });
          attackerPlayer.monsters[strongIdx] = null;
          next.logs = addLog(
            next,
            `Effet FLIP de ${targetCard.name} : détruit ${getCard(victim.cardId).name} en riposte !`,
            'rose'
          );
        }
      } else if (targetCard.effectType === 'FLIP_BOUNCE') {
        const strongIdx = findStrongestMonsterIndex(attackerPlayer, next, who);
        if (strongIdx !== -1) {
          const victim = attackerPlayer.monsters[strongIdx]!;
          attackerPlayer.hand.push({ instanceId: victim.instanceId, cardId: victim.cardId });
          attackerPlayer.monsters[strongIdx] = null;
          next.logs = addLog(
            next,
            `Effet FLIP de ${targetCard.name} : renvoie ${getCard(victim.cardId).name} en main !`,
            'rose'
          );
        }
      }
    }
  }

  return checkWinner(next);
}

export function declareAttack(
  state: DuelState,
  who: 'player' | 'opponent',
  attackerSlotIdx: number,
  targetSlotIdx: number | 'DIRECT'
): DuelState {
  if (state.winner || state.pendingChain || state.activePlayer !== who) return state;
  if (state.phase !== 'BP' || (state.turn === 1 && !state.puzzleId)) return state;
  if (state.players[who].swordsTurnsRemaining > 0) return state;

  const next = cloneState(state);
  const attackerPlayer = next.players[who];
  const defenderOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const defenderPlayer = next.players[defenderOwner];

  const attacker = attackerPlayer.monsters[attackerSlotIdx];
  if (!attacker || attacker.faceDown || attacker.position !== 'ATK' || attacker.attacksRemaining <= 0) {
    return state;
  }

  const oppHasMonsters = defenderPlayer.monsters.some((m) => m !== null);
  if (targetSlotIdx === 'DIRECT' && oppHasMonsters) {
    return state;
  }
  if (targetSlotIdx !== 'DIRECT' && !defenderPlayer.monsters[targetSlotIdx]) {
    return state;
  }

  // Check interactive Chain Links for Traps!
  const eligibleTraps = getEligibleTrapSlots(next, defenderOwner, 'ON_ATTACK', attacker);
  if (eligibleTraps.length > 0) {
    if (defenderOwner === 'player' && next.mode !== 'MULTIPLAYER') {
      const attackerCard = getCard(attacker.cardId);
      next.pendingChain = {
        id: nextUid('chain'),
        trigger: 'ON_ATTACK',
        respondingPlayer: 'player',
        attackerOwner: who,
        attackerSlotIndex: attackerSlotIdx,
        targetSlotIndex: targetSlotIdx,
        eligibleTrapSlots: eligibleTraps,
        chainLinks: [
          {
            linkNumber: 1,
            owner: who,
            cardId: attacker.cardId,
            label: `Attaque de ${attackerCard.name}`,
          },
        ],
      };
      return next;
    } else {
      const trapRes = executeTrapEffect(
        next,
        defenderOwner,
        eligibleTraps[0],
        'ON_ATTACK',
        who,
        attackerSlotIdx
      );
      if (trapRes.attackCancelled) {
        return trapRes.state;
      }
    }
  }

  return resolveBattleDamage(next, who, attackerSlotIdx, targetSlotIdx);
}

/**
 * Resolves an interactive Chain Prompt (LIFO: Chain Link 2 Trap resolves before Chain Link 1).
 * Pass `trapSlotIndex = null` to decline chaining and let Chain Link 1 resolve normally.
 */
export function resolveChainResponse(
  state: DuelState,
  trapSlotIndex: number | null
): DuelState {
  if (!state.pendingChain || state.winner) return state;

  let next = cloneState(state);
  const chain = next.pendingChain!;
  next.pendingChain = null;

  if (trapSlotIndex !== null && chain.eligibleTrapSlots.includes(trapSlotIndex)) {
    const actorOwner =
      chain.trigger === 'ON_ATTACK' ? chain.attackerOwner! : chain.summonerOwner!;
    const actorSlotIdx =
      chain.trigger === 'ON_ATTACK' ? chain.attackerSlotIndex! : chain.summonedSlotIndex!;

    const res = executeTrapEffect(
      next,
      chain.respondingPlayer,
      trapSlotIndex,
      chain.trigger,
      actorOwner,
      actorSlotIdx
    );
    next = res.state;
    if (res.attackCancelled || next.winner) {
      return next;
    }
  }

  // If declined (or trap did not cancel), resolve Chain Link 1
  if (chain.trigger === 'ON_ATTACK' && chain.attackerOwner && chain.attackerSlotIndex !== undefined) {
    return resolveBattleDamage(
      next,
      chain.attackerOwner,
      chain.attackerSlotIndex,
      chain.targetSlotIndex ?? 'DIRECT'
    );
  }

  return checkWinner(next);
}

export interface HandCardPlayability {
  playable: boolean;
  actionLabel: string;
  badgeTone: 'gold' | 'emerald' | 'fuchsia' | 'cyan';
  reason?: string;
  requiredTributes: number;
}

export interface FieldMonsterActionability {
  canAttack: boolean;
  canTogglePosition: boolean;
  canDetachXyz: boolean;
  isActionable: boolean;
}

/**
 * Pure deterministic check for whether a card in a duelist's hand can currently
 * be played (summoned, activated, or set) right now, plus a concise action badge.
 */
export function getHandCardPlayability(
  state: DuelState,
  who: 'player' | 'opponent',
  handInstanceId: string
): HandCardPlayability {
  const p = state.players[who];
  const opp = state.players[who === 'player' ? 'opponent' : 'player'];
  const inst = p.hand.find((c) => c.instanceId === handInstanceId);
  if (!inst) {
    return { playable: false, actionLabel: '', badgeTone: 'gold', reason: 'Carte introuvable.', requiredTributes: 0 };
  }

  const card = getCard(inst.cardId);

  if (state.winner) {
    return { playable: false, actionLabel: '', badgeTone: 'gold', reason: 'Duel terminé.', requiredTributes: 0 };
  }
  if (state.pendingChain) {
    return { playable: false, actionLabel: '', badgeTone: 'fuchsia', reason: 'Chaîne en cours.', requiredTributes: 0 };
  }
  if (state.activePlayer !== who) {
    return { playable: false, actionLabel: '', badgeTone: 'gold', reason: 'Tour adverse.', requiredTributes: 0 };
  }
  if (state.phase !== 'MP1' && state.phase !== 'MP2') {
    return {
      playable: false,
      actionLabel: '',
      badgeTone: 'gold',
      reason: 'Jouable en Main Phase uniquement.',
      requiredTributes: 0,
    };
  }

  if (card.category === 'MONSTER') {
    const check = canNormalSummonCard(state, who, handInstanceId);
    if (!check.allowed) {
      return {
        playable: false,
        actionLabel: '',
        badgeTone: 'gold',
        reason: check.reason,
        requiredTributes: check.requiredTributes,
      };
    }
    return {
      playable: true,
      actionLabel: check.requiredTributes > 0 ? `SACRIFICE ×${check.requiredTributes}` : 'INVOQUER',
      badgeTone: check.requiredTributes > 0 ? 'cyan' : 'gold',
      requiredTributes: check.requiredTributes,
    };
  }

  if (card.category === 'RITUAL') {
    return {
      playable: false,
      actionLabel: '',
      badgeTone: 'cyan',
      reason: 'Invoqué via sa Carte Magie Rituelle.',
      requiredTributes: 0,
    };
  }

  if (card.category === 'SPELL') {
    if (card.spellSubType === 'TERRAIN') {
      return {
        playable: true,
        actionLabel: 'TERRAIN',
        badgeTone: 'emerald',
        requiredTributes: 0,
      };
    }

    if (card.effectType === 'FUSION_SUMMON') {
      const hasFusion = Boolean(canFusionSummon(state, who));
      return hasFusion
        ? { playable: true, actionLabel: 'FUSION', badgeTone: 'cyan', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: 'Requiert 2 monstres matériels + 1 Fusion en Extra Deck.',
            requiredTributes: 0,
          };
    }

    if (card.effectType === 'RITUAL_SUMMON') {
      const check = canRitualSummon(state, who, card.id);
      return check.allowed
        ? { playable: true, actionLabel: 'RITUEL', badgeTone: 'cyan', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: check.reason ?? 'Conditions du Rituel non réunies.',
            requiredTributes: 0,
          };
    }

    if (card.effectType === 'REVIVE_MONSTER') {
      const hasEmptyZone = p.monsters.some((m) => m === null);
      const hasMonsterInGy = [...p.graveyard, ...opp.graveyard].some((c) => {
        const d = getCard(c.cardId);
        return d.category !== 'SPELL' && d.category !== 'TRAP';
      });
      if (!hasEmptyZone) {
        return {
          playable: false,
          actionLabel: '',
          badgeTone: 'emerald',
          reason: 'Aucune Zone Monstre libre.',
          requiredTributes: 0,
        };
      }
      return hasMonsterInGy
        ? { playable: true, actionLabel: 'RÉANIMER', badgeTone: 'emerald', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: 'Aucun monstre dans les Cimetières.',
            requiredTributes: 0,
          };
    }

    if (card.effectType === 'EQUIP_ATK_800' || card.effectType === 'EQUIP_ATK_500_DEF_500') {
      const hasAlly = p.monsters.some((m) => m !== null);
      const hasStSlot = p.spellTraps.some((s) => s === null);
      if (!hasAlly) {
        return {
          playable: false,
          actionLabel: '',
          badgeTone: 'emerald',
          reason: 'Aucun monstre allié à équiper.',
          requiredTributes: 0,
        };
      }
      if (!hasStSlot) {
        return {
          playable: false,
          actionLabel: '',
          badgeTone: 'emerald',
          reason: 'Zones Magie/Piège pleines.',
          requiredTributes: 0,
        };
      }
      return { playable: true, actionLabel: 'ÉQUIPER', badgeTone: 'emerald', requiredTributes: 0 };
    }

    if (card.effectType === 'DESTROY_SPELL_TRAP') {
      const hasOppSt = opp.spellTraps.some((s) => s !== null) || Boolean(opp.fieldSpell);
      return hasOppSt
        ? { playable: true, actionLabel: 'DÉTRUIRE', badgeTone: 'emerald', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: 'Aucune Magie/Piège adverse à détruire.',
            requiredTributes: 0,
          };
    }

    if (card.effectType === 'DESTROY_OPP_MONSTERS') {
      const hasOppMonster = opp.monsters.some((m) => m !== null);
      return hasOppMonster
        ? { playable: true, actionLabel: 'ACTIVER', badgeTone: 'emerald', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: 'Aucun monstre adverse sur le terrain.',
            requiredTributes: 0,
          };
    }

    if (card.effectType === 'DESTROY_ALL_MONSTERS') {
      const hasAnyMonster = p.monsters.some((m) => m !== null) || opp.monsters.some((m) => m !== null);
      return hasAnyMonster
        ? { playable: true, actionLabel: 'ACTIVER', badgeTone: 'emerald', requiredTributes: 0 }
        : {
            playable: false,
            actionLabel: '',
            badgeTone: 'emerald',
            reason: 'Aucun monstre sur le terrain.',
            requiredTributes: 0,
          };
    }

    return { playable: true, actionLabel: 'ACTIVER', badgeTone: 'emerald', requiredTributes: 0 };
  }

  if (card.category === 'TRAP') {
    const hasStSlot = p.spellTraps.some((s) => s === null);
    if (!hasStSlot) {
      return {
        playable: false,
        actionLabel: '',
        badgeTone: 'fuchsia',
        reason: 'Zones Magie/Piège pleines.',
        requiredTributes: 0,
      };
    }
    return { playable: true, actionLabel: 'POSER', badgeTone: 'fuchsia', requiredTributes: 0 };
  }

  return { playable: false, actionLabel: '', badgeTone: 'gold', requiredTributes: 0 };
}

/**
 * Pure deterministic check for what actions a monster currently on the field can take.
 */
export function getFieldMonsterActionability(
  state: DuelState,
  who: 'player' | 'opponent',
  slotIndex: number
): FieldMonsterActionability {
  const empty: FieldMonsterActionability = {
    canAttack: false,
    canTogglePosition: false,
    canDetachXyz: false,
    isActionable: false,
  };
  if (state.winner || state.pendingChain || state.activePlayer !== who) return empty;
  const p = state.players[who];
  const slot = p.monsters[slotIndex];
  if (!slot) return empty;

  const canAttack =
    state.phase === 'BP' &&
    (state.turn > 1 || Boolean(state.puzzleId)) &&
    p.swordsTurnsRemaining <= 0 &&
    !slot.faceDown &&
    slot.position === 'ATK' &&
    slot.attacksRemaining > 0;

  const isMain = state.phase === 'MP1' || state.phase === 'MP2';
  const canTogglePosition = isMain && !slot.summonedThisTurn && !slot.changedPositionThisTurn;
  const canDetachXyz = isMain && Boolean(slot.xyzMaterials && slot.xyzMaterials.length > 0);

  return {
    canAttack,
    canTogglePosition,
    canDetachXyz,
    isActionable: canAttack || canTogglePosition || canDetachXyz,
  };
}

export interface BattlePreviewResult {
  valid: boolean;
  attackerName: string;
  attackerAtk: number;
  targetName: string;
  targetStat: number;
  targetMode: 'ATK' | 'DEF' | 'DIRECT';
  isFaceDownTarget: boolean;
  outcome:
    | 'WIN'
    | 'PIERCE_WIN'
    | 'DEF_DESTROY_ONLY'
    | 'TIE_MUTUAL'
    | 'DEF_STALEMATE'
    | 'RECOIL_BLOCKED'
    | 'LOSE';
  verdictLabel: string;
  verdictTone: 'emerald' | 'gold' | 'amber' | 'rose';
  opponentLpDamage: number;
  attackerLpRecoil: number;
  isLethalToOpponent: boolean;
  isLethalToAttacker: boolean;
  opponentSetTrapCount: number;
}

/**
 * Pure pre-combat battle calculator: computes exact ATK vs ATK/DEF comparison,
 * monster destruction outcome, LP damage/recoil delta, and lethal blow detection.
 */
export function computeBattlePreview(
  state: DuelState,
  who: 'player' | 'opponent',
  attackerSlotIdx: number,
  targetSlotIdx: number | 'DIRECT'
): BattlePreviewResult | null {
  const attackerPlayer = state.players[who];
  const defenderOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const defenderPlayer = state.players[defenderOwner];

  const attacker = attackerPlayer.monsters[attackerSlotIdx];
  if (!attacker || attacker.faceDown || attacker.position !== 'ATK') {
    return null;
  }

  const attackerCard = getCard(attacker.cardId);
  const attackerStats = getEffectiveStats(attacker, state, who);
  const opponentSetTrapCount = defenderPlayer.spellTraps.filter(
    (s) => s !== null && s.faceDown
  ).length;

  if (targetSlotIdx === 'DIRECT') {
    const oppHasMonsters = defenderPlayer.monsters.some((m) => m !== null);
    if (oppHasMonsters) return null;
    const dmg = attackerStats.atk;
    const lethal = dmg >= defenderPlayer.lp;
    return {
      valid: true,
      attackerName: attackerCard.name,
      attackerAtk: attackerStats.atk,
      targetName: defenderPlayer.name,
      targetStat: defenderPlayer.lp,
      targetMode: 'DIRECT',
      isFaceDownTarget: false,
      outcome: 'WIN',
      verdictLabel: lethal ? '⚡ COUP LÉTAL DIRECT !' : 'ATTAQUE DIRECTE',
      verdictTone: lethal ? 'gold' : 'emerald',
      opponentLpDamage: dmg,
      attackerLpRecoil: 0,
      isLethalToOpponent: lethal,
      isLethalToAttacker: false,
      opponentSetTrapCount,
    };
  }

  const target = defenderPlayer.monsters[targetSlotIdx];
  if (!target) return null;

  const targetCard = getCard(target.cardId);
  const targetStats = getEffectiveStats(target, state, defenderOwner);
  const isFaceDownTarget = target.faceDown;

  if (target.position === 'ATK') {
    if (attackerStats.atk > targetStats.atk) {
      const dmg = attackerStats.atk - targetStats.atk;
      const lethal = dmg >= defenderPlayer.lp;
      return {
        valid: true,
        attackerName: attackerCard.name,
        attackerAtk: attackerStats.atk,
        targetName: targetCard.name,
        targetStat: targetStats.atk,
        targetMode: 'ATK',
        isFaceDownTarget,
        outcome: 'WIN',
        verdictLabel: lethal ? '⚡ VICTOIRE — COUP LÉTAL !' : 'VICTOIRE — CIBLE DÉTRUITE',
        verdictTone: lethal ? 'gold' : 'emerald',
        opponentLpDamage: dmg,
        attackerLpRecoil: 0,
        isLethalToOpponent: lethal,
        isLethalToAttacker: false,
        opponentSetTrapCount,
      };
    }
    if (attackerStats.atk === targetStats.atk) {
      return {
        valid: true,
        attackerName: attackerCard.name,
        attackerAtk: attackerStats.atk,
        targetName: targetCard.name,
        targetStat: targetStats.atk,
        targetMode: 'ATK',
        isFaceDownTarget,
        outcome: 'TIE_MUTUAL',
        verdictLabel: 'ÉGALITÉ — DOUBLE DESTRUCTION',
        verdictTone: 'amber',
        opponentLpDamage: 0,
        attackerLpRecoil: 0,
        isLethalToOpponent: false,
        isLethalToAttacker: false,
        opponentSetTrapCount,
      };
    }
    const recoil = targetStats.atk - attackerStats.atk;
    const lethalSelf = recoil >= attackerPlayer.lp;
    return {
      valid: true,
      attackerName: attackerCard.name,
      attackerAtk: attackerStats.atk,
      targetName: targetCard.name,
      targetStat: targetStats.atk,
      targetMode: 'ATK',
      isFaceDownTarget,
      outcome: 'LOSE',
      verdictLabel: 'DÉFAITE — VOTRE MONSTRE DÉTRUIT',
      verdictTone: 'rose',
      opponentLpDamage: 0,
      attackerLpRecoil: recoil,
      isLethalToOpponent: false,
      isLethalToAttacker: lethalSelf,
      opponentSetTrapCount,
    };
  }

  // Target is in DEF position
  if (attackerStats.atk > targetStats.def) {
    const hasPierce =
      attackerCard.effectType === 'PIERCING' || attackerCard.effectType === 'GOD_RA';
    const dmg = hasPierce ? attackerStats.atk - targetStats.def : 0;
    const lethal = dmg > 0 && dmg >= defenderPlayer.lp;
    return {
      valid: true,
      attackerName: attackerCard.name,
      attackerAtk: attackerStats.atk,
      targetName: isFaceDownTarget ? `${targetCard.name} (Verso)` : targetCard.name,
      targetStat: targetStats.def,
      targetMode: 'DEF',
      isFaceDownTarget,
      outcome: hasPierce ? 'PIERCE_WIN' : 'DEF_DESTROY_ONLY',
      verdictLabel: lethal
        ? '⚡ PERFORATION LÉTALE !'
        : hasPierce
          ? 'PERFORATION — DÉFENSE BRISÉE'
          : 'DÉFENSE BRISÉE (0 DÉGÂT LP)',
      verdictTone: lethal ? 'gold' : 'emerald',
      opponentLpDamage: dmg,
      attackerLpRecoil: 0,
      isLethalToOpponent: lethal,
      isLethalToAttacker: false,
      opponentSetTrapCount,
    };
  }

  if (attackerStats.atk === targetStats.def) {
    return {
      valid: true,
      attackerName: attackerCard.name,
      attackerAtk: attackerStats.atk,
      targetName: isFaceDownTarget ? `${targetCard.name} (Verso)` : targetCard.name,
      targetStat: targetStats.def,
      targetMode: 'DEF',
      isFaceDownTarget,
      outcome: 'DEF_STALEMATE',
      verdictLabel: 'DÉFENSE ÉGALE — AUCUN DÉTRUIT',
      verdictTone: 'amber',
      opponentLpDamage: 0,
      attackerLpRecoil: 0,
      isLethalToOpponent: false,
      isLethalToAttacker: false,
      opponentSetTrapCount,
    };
  }

  const recoil = targetStats.def - attackerStats.atk;
  const lethalSelf = recoil >= attackerPlayer.lp;
  return {
    valid: true,
    attackerName: attackerCard.name,
    attackerAtk: attackerStats.atk,
    targetName: isFaceDownTarget ? `${targetCard.name} (Verso)` : targetCard.name,
    targetStat: targetStats.def,
    targetMode: 'DEF',
    isFaceDownTarget,
    outcome: 'RECOIL_BLOCKED',
    verdictLabel: 'BLOQUÉ EN DÉFENSE — CONTRE-COUP',
    verdictTone: 'rose',
    opponentLpDamage: 0,
    attackerLpRecoil: recoil,
    isLethalToOpponent: false,
    isLethalToAttacker: lethalSelf,
    opponentSetTrapCount,
  };
}

export interface PhaseObjectiveGuide {
  phaseBadge: string;
  headline: string;
  subline: string;
  recommendedAction: 'NONE' | 'GO_BATTLE' | 'END_TURN' | 'OPEN_EXTRA';
  recommendedLabel?: string;
  tone: 'cyan' | 'amber' | 'rose' | 'fuchsia' | 'emerald';
}

/**
 * Pure tactical phase coach that explains clearly what the player can do right now
 * and what the next recommended action is.
 */
export function getPhaseObjectiveGuide(state: DuelState): PhaseObjectiveGuide {
  const player = state.players.player;
  const opponent = state.players.opponent;

  if (state.pendingChain && state.pendingChain.respondingPlayer === 'player') {
    return {
      phaseBadge: 'CHAÎNE CL2',
      headline: 'Opportunité de Contre-Piège ! Activez un Piège posé ou laissez l’action se résoudre.',
      subline: `${state.pendingChain.eligibleTrapSlots.length} Piège(s) activable(s) en Maillon 2`,
      recommendedAction: 'NONE',
      tone: 'fuchsia',
    };
  }

  if (state.activePlayer !== 'player') {
    return {
      phaseBadge: 'TOUR ADVERSE',
      headline: `${opponent.name} joue son tour — Vos Pièges posés s’activeront automatiquement s’il attaque.`,
      subline: `Tour ${state.turn} · Surveillez le Journal Visuel des actions adverses à droite`,
      recommendedAction: 'NONE',
      tone: 'rose',
    };
  }

  const playableCards = player.hand.filter(
    (c) => getHandCardPlayability(state, 'player', c.instanceId).playable
  );
  const playableMonsters = playableCards.filter((c) => getCard(c.cardId).category === 'MONSTER');
  const playableSpellsTraps = playableCards.filter(
    (c) => getCard(c.cardId).category === 'SPELL' || getCard(c.cardId).category === 'TRAP'
  );
  const extraOptions = getAvailableExtraSummons(state, 'player');
  const readyAttackers =
    player.swordsTurnsRemaining > 0
      ? 0
      : player.monsters.filter(
          (m) => m !== null && !m.faceDown && m.position === 'ATK' && m.attacksRemaining > 0
        ).length;

  if (state.phase === 'MP1' || state.phase === 'MP2') {
    const canBattleThisTurn = state.phase === 'MP1' && (state.turn > 1 || Boolean(state.puzzleId)) && readyAttackers > 0;

    if (extraOptions.length > 0) {
      return {
        phaseBadge: state.phase === 'MP1' ? 'MAIN PHASE 1' : 'MAIN PHASE 2',
        headline: `Invocation Extra Deck disponible ! Vous pouvez invoquer ${extraOptions[0].card.name} (${extraOptions[0].method}).`,
        subline: `${extraOptions.length} Boss Extra Deck prêt(s) · ${playableCards.length} carte(s) jouable(s) en main`,
        recommendedAction: 'OPEN_EXTRA',
        recommendedLabel: `Invoquer Extra (${extraOptions.length})`,
        tone: 'amber',
      };
    }

    if (!player.normalSummonUsed && playableMonsters.length > 0) {
      return {
        phaseBadge: state.phase === 'MP1' ? 'MAIN PHASE 1' : 'MAIN PHASE 2',
        headline: 'Objectif : Invoquez un monstre depuis votre main (cliquez dessus ou glissez-le sur une case 3D).',
        subline: `1 Invocation Normale dispo · ${playableMonsters.length} monstre(s) invocable(s) · ${playableSpellsTraps.length} Magie/Piège`,
        recommendedAction: canBattleThisTurn ? 'GO_BATTLE' : 'NONE',
        recommendedLabel: canBattleThisTurn ? `Phase Combat (${readyAttackers}) ⚔️` : undefined,
        tone: 'cyan',
      };
    }

    if (playableSpellsTraps.length > 0) {
      return {
        phaseBadge: state.phase === 'MP1' ? 'MAIN PHASE 1' : 'MAIN PHASE 2',
        headline: canBattleThisTurn
          ? 'Activez vos Magies / posez vos Pièges, ou lancez la Phase Combat pour attaquer !'
          : 'Activez vos Magies ou posez vos Pièges face verso avant de terminer votre tour.',
        subline: `${playableSpellsTraps.length} Magie(s)/Piège(s) jouable(s) en main · ${readyAttackers} attaquant(s) sur le terrain`,
        recommendedAction: canBattleThisTurn ? 'GO_BATTLE' : 'END_TURN',
        recommendedLabel: canBattleThisTurn ? `Phase Combat (${readyAttackers}) ⚔️` : 'Finir le Tour →',
        tone: canBattleThisTurn ? 'amber' : 'emerald',
      };
    }

    if (canBattleThisTurn) {
      return {
        phaseBadge: 'MAIN PHASE 1',
        headline: `Vos monstres sont prêts au combat ! Passez en Battle Phase pour attaquer avec ${readyAttackers} monstre(s).`,
        subline: `${readyAttackers} attaquant(s) en position d'Attaque prêt(s)`,
        recommendedAction: 'GO_BATTLE',
        recommendedLabel: `Lancer Phase Combat (${readyAttackers}) ⚔️`,
        tone: 'amber',
      };
    }

    return {
      phaseBadge: state.phase === 'MP1' ? 'MAIN PHASE 1' : 'MAIN PHASE 2',
      headline:
        state.turn === 1 && !state.puzzleId
          ? 'Tour 1 (aucune attaque permise au 1er tour) : terminez votre tour quand vous êtes prêt.'
          : 'Aucune action restante en Main Phase : vous pouvez terminer votre tour.',
      subline: `Main : ${player.hand.length} carte(s) · Monstres alliés : ${player.monsters.filter(Boolean).length}/5`,
      recommendedAction: 'END_TURN',
      recommendedLabel: 'Terminer le Tour →',
      tone: 'cyan',
    };
  }

  if (state.phase === 'BP') {
    if (readyAttackers > 0) {
      const oppMonsters = opponent.monsters.filter(Boolean).length;
      return {
        phaseBadge: 'BATTLE PHASE',
        headline:
          oppMonsters > 0
            ? 'Objectif Combat : Cliquez ou glissez une flèche depuis votre monstre (ATTAQUER) vers une cible ennemie !'
            : 'Voie libre ! Sélectionnez votre monstre (ATTAQUER) et frappez directement les Points de Vie adverses !',
        subline: `${readyAttackers} attaque(s) disponible(s) · Survolez une cible pour voir le calcul ATK/DEF et les dégâts LP`,
        recommendedAction: 'NONE',
        tone: 'amber',
      };
    }

    return {
      phaseBadge: 'BATTLE PHASE',
      headline: 'Toutes vos attaques ont été effectuées ! Passez en Main Phase 2 ou terminez votre tour.',
      subline: '0 attaque restante ce tour',
      recommendedAction: 'END_TURN',
      recommendedLabel: 'Terminer le Tour →',
      tone: 'emerald',
    };
  }

  return {
    phaseBadge: state.phase,
    headline: 'Passez à la phase suivante pour continuer le duel.',
    subline: `Tour ${state.turn}`,
    recommendedAction: 'END_TURN',
    recommendedLabel: 'Continuer →',
    tone: 'cyan',
  };
}

// =========================================================================
// POUVOIR DU MILLÉNAIRE / CŒUR DES CARTES (Signature Comeback & Skill System)
// =========================================================================

export function canActivateMillenniumPower(
  state: DuelState,
  who: 'player' | 'opponent',
  powerId?: MillenniumPowerId
): { allowed: boolean; reason?: string } {
  if (state.winner) return { allowed: false, reason: 'Duel terminé.' };
  if (state.pendingChain) return { allowed: false, reason: 'Résolvez la Chaîne en cours.' };
  if (state.activePlayer !== who) return { allowed: false, reason: 'Uniquement durant votre tour.' };
  if (state.phase !== 'MP1' && state.phase !== 'MP2') {
    return { allowed: false, reason: 'Activable en Main Phase 1 ou 2.' };
  }
  const p = state.players[who];
  if ((p.millenniumGauge ?? 0) < 100) {
    return {
      allowed: false,
      reason: `Jauge du Millénaire insuffisante (${Math.round(p.millenniumGauge ?? 0)}%/100%).`,
    };
  }
  if (p.millenniumUsedThisTurn) {
    return { allowed: false, reason: 'Pouvoir du Millénaire déjà déclenché ce tour.' };
  }
  if (powerId === 'DESTINY_DRAW' && p.deck.length === 0) {
    return { allowed: false, reason: 'Votre Deck est vide.' };
  }
  if (
    powerId === 'SOLID_VISION_OVERDRIVE' &&
    !p.monsters.some((m) => m !== null && !m.faceDown)
  ) {
    return { allowed: false, reason: 'Requiert au moins 1 monstre face recto sur votre terrain.' };
  }
  return { allowed: true };
}

/**
 * Picks the highest-impact tactical card in a duelist's Deck for Destiny Draw ("Cœur des Cartes").
 */
export function pickBestDestinyCardId(state: DuelState, who: 'player' | 'opponent'): string | null {
  const p = state.players[who];
  const opp = state.players[who === 'player' ? 'opponent' : 'player'];
  if (p.deck.length === 0) return null;

  const oppHasMonsters = opp.monsters.some((m) => m !== null);
  const handExodiaCount = p.hand.filter((c) =>
    (EXODIA_PIECE_IDS as readonly string[]).includes(c.cardId)
  ).length;

  let bestId = p.deck[0].cardId;
  let bestScore = -1;

  for (const inst of p.deck) {
    const c = getCard(inst.cardId);
    let score = 100;
    if (handExodiaCount >= 3 && (EXODIA_PIECE_IDS as readonly string[]).includes(c.id)) {
      score += 10000;
    }
    if (c.effectType === 'DESTROY_OPP_MONSTERS' && oppHasMonsters) score += 4200;
    if (c.effectType === 'DRAW_TWO' || c.effectType === 'DRAW_CARDS') score += 3400;
    if (c.effectType === 'REVIVE_MONSTER' && (p.graveyard.length > 0 || opp.graveyard.length > 0)) {
      score += 3600;
    }
    if (c.effectType === 'BURN_DAMAGE' && opp.lp <= (c.effectValue ?? 800)) score += 9000;
    if (c.category === 'MONSTER') {
      const req = getRequiredTributes(c);
      const boardCount = p.monsters.filter(Boolean).length;
      if (req <= boardCount) {
        score += (c.atk ?? 0) + (c.isEgyptianGod ? 2400 : 0);
      } else {
        score += Math.floor((c.atk ?? 0) * 0.35);
      }
    }
    if (c.rarity === 'FAN' || c.rarity === 'SHR' || c.rarity === 'UR') score += 450;
    if (score > bestScore) {
      bestScore = score;
      bestId = inst.cardId;
    }
  }
  return bestId;
}

export function activateMillenniumPower(
  state: DuelState,
  who: 'player' | 'opponent',
  powerId: MillenniumPowerId,
  preferredCardId?: string
): DuelState {
  const check = canActivateMillenniumPower(state, who, powerId);
  if (!check.allowed) return state;

  const next = cloneState(state);
  const p = next.players[who];
  p.millenniumGauge = 0;
  p.millenniumUsedThisTurn = true;
  if (who === 'player') {
    next.stats.millenniumPowersUsed = (next.stats.millenniumPowersUsed ?? 0) + 1;
  }

  if (powerId === 'DESTINY_DRAW') {
    const targetCardId = preferredCardId ?? pickBestDestinyCardId(next, who);
    let deckIdx = targetCardId ? p.deck.findIndex((c) => c.cardId === targetCardId) : 0;
    if (deckIdx === -1) deckIdx = 0;
    const [drawn] = p.deck.splice(deckIdx, 1);
    p.hand.push(drawn);
    p.lp += 500;
    const drawnCard = getCard(drawn.cardId);

    next.lastHoloEvent = makeHoloEvent({
      type: 'MILLENNIUM_POWER',
      owner: who,
      cardId: drawn.cardId,
      amount: 500,
      label: `CŒUR DES CARTES ! ${p.name} pioche ${drawnCard.name} par Destinée (+500 LP) !`,
      isAceCutIn: true,
    });
    next.logs = addLog(
      next,
      `POUVOIR DU MILLÉNAIRE — CŒUR DES CARTES : ${p.name} invoque sa destinée, pioche ${drawnCard.name} et récupère +500 LP !`,
      'gold'
    );
    pushReplay(next, who, 'MILLENNIUM', `Cœur des Cartes → ${drawnCard.name} (+500 LP)`);
    return checkWinner(next);
  }

  // SOLID_VISION_OVERDRIVE
  p.overdriveTurnsRemaining = 1;
  let boosted = 0;
  for (const m of p.monsters) {
    if (m && !m.faceDown) {
      m.atkBonus += 600;
      m.defBonus += 600;
      boosted += 1;
    }
  }

  next.lastHoloEvent = makeHoloEvent({
    type: 'MILLENNIUM_POWER',
    owner: who,
    amount: 600,
    label: `SURCHARGE SOLID-VISION ! +600 ATK/DEF & Perforation sur ${boosted} monstre(s) !`,
    isAceCutIn: true,
  });
  next.logs = addLog(
    next,
    `POUVOIR DU MILLÉNAIRE — SURCHARGE SOLID-VISION : ${boosted} hologramme(s) gagnent +600 ATK/DEF et dégâts Perçants ce tour !`,
    'gold'
  );
  pushReplay(next, who, 'MILLENNIUM', `Surcharge Solid-Vision (+600 ATK/DEF × ${boosted})`);
  return checkWinner(next);
}

// =========================================================================
// TACTICAL LETHAL & THREAT ANALYZER (HUD Coach + Master AI)
// =========================================================================

export interface DuelTacticalAnalysis {
  canWinThisTurn: boolean;
  maxPotentialDamage: number;
  readyAttackersCount: number;
  opponentBlockersCount: number;
  threatLevel: 'DOMINANT' | 'EVEN' | 'DANGER' | 'LETHAL';
  summary: string;
}

export function analyzeDuelTactics(
  state: DuelState,
  who: 'player' | 'opponent'
): DuelTacticalAnalysis {
  const me = state.players[who];
  const oppOwner: 'player' | 'opponent' = who === 'player' ? 'opponent' : 'player';
  const opp = state.players[oppOwner];

  const canAttackNow =
    !state.winner &&
    (state.turn > 1 || Boolean(state.puzzleId)) &&
    me.swordsTurnsRemaining === 0;

  const readyAttackers = me.monsters
    .filter((m): m is FieldMonsterSlot => m !== null && !m.faceDown && m.position === 'ATK' && m.attacksRemaining > 0)
    .map((m) => ({
      slot: m,
      atk: getEffectiveStats(m, state, who).atk,
      attacks: m.attacksRemaining,
      piercing:
        getCard(m.cardId).effectType === 'PIERCING' ||
        getCard(m.cardId).effectType === 'GOD_RA' ||
        (me.overdriveTurnsRemaining ?? 0) > 0,
    }))
    .sort((a, b) => a.atk - b.atk);

  const oppBlockers = opp.monsters
    .filter((m): m is FieldMonsterSlot => m !== null)
    .map((m) => ({
      slot: m,
      stats: getEffectiveStats(m, state, oppOwner),
      isDef: m.position === 'DEF' || m.faceDown,
    }));

  // Expand multi-attackers into individual attack swings
  const swings: { atk: number; piercing: boolean }[] = [];
  for (const a of readyAttackers) {
    for (let i = 0; i < a.attacks; i++) {
      swings.push({ atk: a.atk, piercing: a.piercing });
    }
  }
  swings.sort((a, b) => a.atk - b.atk);

  // Greedy optimal simulation: clear each blocker with the smallest swing that beats it, then swing directly with remaining!
  let maxPotentialDamage = 0;
  if (canAttackNow) {
    const remainingBlockers = [...oppBlockers].sort((a, b) => {
      const aVal = a.isDef ? a.stats.def : a.stats.atk;
      const bVal = b.isDef ? b.stats.def : b.stats.atk;
      return aVal - bVal;
    });
    const usedSwing = new Array<boolean>(swings.length).fill(false);

    for (const blk of remainingBlockers) {
      const threshold = blk.isDef ? blk.stats.def : blk.stats.atk;
      const idx = swings.findIndex((s, i) => !usedSwing[i] && s.atk > threshold);
      if (idx !== -1) {
        usedSwing[idx] = true;
        if (!blk.isDef) {
          maxPotentialDamage += swings[idx].atk - blk.stats.atk;
        } else if (swings[idx].piercing) {
          maxPotentialDamage += swings[idx].atk - blk.stats.def;
        }
      }
    }

    const blockersCleared =
      remainingBlockers.length === 0 ||
      usedSwing.filter(Boolean).length >= remainingBlockers.length;

    if (blockersCleared) {
      for (let i = 0; i < swings.length; i++) {
        if (!usedSwing[i]) {
          maxPotentialDamage += swings[i].atk;
        }
      }
    }
  }

  // Add immediate burn spells in hand if active player in MP1/MP2
  if (state.activePlayer === who && (state.phase === 'MP1' || state.phase === 'MP2')) {
    for (const h of me.hand) {
      const card = getCard(h.cardId);
      if (card.category === 'SPELL' && card.effectType === 'BURN_DAMAGE') {
        maxPotentialDamage += card.effectValue ?? 800;
      }
    }
  }

  const canWinThisTurn = maxPotentialDamage >= opp.lp && opp.lp > 0;
  const oppTotalAtk = opp.monsters.reduce((sum, m) => {
    if (!m || m.faceDown || m.position !== 'ATK') return sum;
    return sum + getEffectiveStats(m, state, oppOwner).atk;
  }, 0);

  let threatLevel: DuelTacticalAnalysis['threatLevel'] = 'EVEN';
  if (canWinThisTurn) threatLevel = 'LETHAL';
  else if (oppTotalAtk >= me.lp || me.lp <= 2000) threatLevel = 'DANGER';
  else if (maxPotentialDamage > oppTotalAtk + 1200 || me.lp > opp.lp + 2000) threatLevel = 'DOMINANT';

  const summary = canWinThisTurn
    ? `LÉTAL POSSIBLE (${maxPotentialDamage} DMG ≥ ${opp.lp} LP) !`
    : threatLevel === 'DANGER'
      ? `ALERTE LP (${me.lp} LP) — Protégez votre terrain ou chargez le Pouvoir du Millénaire`
      : maxPotentialDamage > 0
        ? `Potentiel d'attaque ce tour : ${maxPotentialDamage} DMG`
        : 'Préparez vos invocations et vos défenses';

  return {
    canWinThisTurn,
    maxPotentialDamage,
    readyAttackersCount: readyAttackers.length,
    opponentBlockersCount: oppBlockers.length,
    threatLevel,
    summary,
  };
}

// =========================================================================
// MULTIPLAYER GUEST PROJECTION (Preserves & flips pendingChain properly)
// =========================================================================

export function projectDuelStateForGuest(state: DuelState): DuelState {
  const flipOwner = (owner: 'player' | 'opponent'): 'player' | 'opponent' =>
    owner === 'player' ? 'opponent' : 'player';

  return {
    ...state,
    activePlayer: flipOwner(state.activePlayer),
    winner: state.winner ? flipOwner(state.winner) : null,
    players: {
      player: { ...state.players.opponent, id: 'player' },
      opponent: { ...state.players.player, id: 'opponent' },
    },
    lastHoloEvent: state.lastHoloEvent
      ? {
          ...state.lastHoloEvent,
          owner: flipOwner(state.lastHoloEvent.owner),
        }
      : null,
    pendingChain: state.pendingChain
      ? {
          ...state.pendingChain,
          respondingPlayer: flipOwner(state.pendingChain.respondingPlayer),
          attackerOwner: state.pendingChain.attackerOwner
            ? flipOwner(state.pendingChain.attackerOwner)
            : undefined,
          summonerOwner: state.pendingChain.summonerOwner
            ? flipOwner(state.pendingChain.summonerOwner)
            : undefined,
          chainLinks: state.pendingChain.chainLinks.map((cl) => ({
            ...cl,
            owner: flipOwner(cl.owner),
          })),
        }
      : null,
  };
}



