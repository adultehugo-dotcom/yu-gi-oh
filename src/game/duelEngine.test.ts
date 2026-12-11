import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advancePhase,
  createInitialDuelState,
  declareAttack,
  detachXyzMaterial,
  endTurn,
  getActiveResonanceAttribute,
  getAvailableExtraSummons,
  getEffectiveStats,
  getFieldMonsterActionability,
  getHandCardPlayability,
  playSpellOrTrap,
  resolveChainResponse,
  specialSummonFromExtraDeck,
  summonMonster,
} from './duelEngine';
import {
  DEV_INITIAL_GEMS,
  DEV_INITIAL_HOLO_DUST,
  applyDevResourcesMigration,
  createInitialProfile,
  decodeDeckCode,
  encodeDeckCode,
} from './economy';
import { STARTER_EXTRA_DECK, STARTER_MAIN_DECK } from './cardDatabase';

function makeDeterministicDuel(
  playerDeck: string[],
  opponentDeck: string[],
  playerExtraDeck: string[] = [],
  opponentExtraDeck: string[] = []
) {
  return createInitialDuelState({
    playerName: 'YugiTest',
    playerDeck,
    playerExtraDeck,
    opponentName: 'KaibaTest',
    opponentTitle: 'Rival',
    opponentDeck,
    opponentExtraDeck,
    skipShuffle: true,
  });
}

test('Combat: ATK vs ATK, ATK vs DEF Piercing, Recoil glitch, and Direct Attack', () => {
  let state = makeDeterministicDuel(
    [
      'dragon_blanc_yeux_bleus',
      'dragon_alexandrite',
      'elfe_mystique',
      'boeuf_combat',
      'kuriboh',
      'garde_celte',
    ],
    [
      'boeuf_combat',
      'elfe_mystique',
      'genie_lampe',
      'kuriboh',
      'garde_celte',
      'bebe_dragon',
    ]
  );

  // Turn 1: Player summons Dragon Alexandrite (2000 ATK)
  const alex = state.players.player.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  state = summonMonster(state, 'player', alex.instanceId, 'ATK', false, [], 2);
  assert.equal(state.players.player.monsters[2]?.cardId, 'dragon_alexandrite');

  // End Turn 1 -> Opponent Turn 2
  state = endTurn(state);
  assert.equal(state.turn, 2);
  assert.equal(state.activePlayer, 'opponent');

  // Opponent sets Elfe Mystique (2000 DEF) in zone 2 & summons Boeuf (1700 ATK) next turn
  const oppBoeuf = state.players.opponent.hand.find((c) => c.cardId === 'boeuf_combat')!;
  state = summonMonster(state, 'opponent', oppBoeuf.instanceId, 'ATK', false, [], 1);

  // Opponent attacks Dragon Alexandrite (2000) with Boeuf (1700) -> Opponent loses 300 LP and Boeuf dies
  state = advancePhase(state); // BP
  state = declareAttack(state, 'opponent', 1, 2);
  assert.equal(state.players.opponent.lp, 7700);
  assert.equal(state.players.opponent.monsters[1], null);

  // End Turn 2 -> Player Turn 3 Direct Attack
  state = endTurn(state);
  state = advancePhase(state); // BP
  state = declareAttack(state, 'player', 2, 'DIRECT');
  assert.equal(state.players.opponent.lp, 5700);
});

test('Exodia instant win triggers automatically when 5th piece enters hand via Sangan + Pot of Greed', () => {
  let state = makeDeterministicDuel(
    [
      'exodia_tete',
      'exodia_bras_droit',
      'exodia_bras_gauche',
      'sangan',
      'pot_de_cupidite',
      'exodia_jambe_droite',
      'exodia_jambe_gauche',
      'kuriboh',
    ],
    ['boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat']
  );

  assert.equal(state.winner, null);
  const sangan = state.players.player.hand.find((c) => c.cardId === 'sangan')!;
  state = summonMonster(state, 'player', sangan.instanceId, 'ATK', false);
  // Sangan searches 1 Exodia piece -> now 4 pieces in hand
  assert.equal(state.winner, null);

  const pot = state.players.player.hand.find((c) => c.cardId === 'pot_de_cupidite')!;
  state = playSpellOrTrap(state, 'player', pot.instanceId, false);
  // Draws 5th piece -> instant Exodia victory!
  assert.equal(state.winner, 'player');
  assert.ok(state.winReason?.includes('EXODIA'));
});

test('Interactive LIFO Chain Link: Player Mirror Force cancels opponent attack when activated', () => {
  let state = makeDeterministicDuel(
    ['force_de_miroir', 'kuriboh', 'elfe_mystique', 'boeuf_combat', 'garde_celte', 'sangan'],
    ['dragon_alexandrite', 'boeuf_combat', 'genie_lampe', 'kuriboh', 'garde_celte', 'bebe_dragon']
  );

  // Turn 1: Player sets Mirror Force
  const mf = state.players.player.hand.find((c) => c.cardId === 'force_de_miroir')!;
  state = playSpellOrTrap(state, 'player', mf.instanceId, true, 2);
  assert.equal(state.players.player.spellTraps[2]?.cardId, 'force_de_miroir');

  // Turn 2: Opponent summons Dragon Alexandrite and attacks directly
  state = endTurn(state);
  const oppAlex = state.players.opponent.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  state = summonMonster(state, 'opponent', oppAlex.instanceId, 'ATK', false, [], 2);
  state = advancePhase(state); // BP
  state = declareAttack(state, 'opponent', 2, 'DIRECT');

  // Interactive Chain prompt must open for Player!
  assert.ok(state.pendingChain);
  assert.equal(state.pendingChain.respondingPlayer, 'player');
  assert.deepEqual(state.pendingChain.eligibleTrapSlots, [2]);

  // Branch A: Decline Chain -> Player takes 2000 direct damage
  const declined = resolveChainResponse(state, null);
  assert.equal(declined.pendingChain, null);
  assert.equal(declined.players.player.lp, 6000);

  // Branch B: Activate Mirror Force in CL2 -> Destroys opponent attacker & Player takes 0 damage
  const chained = resolveChainResponse(state, 2);
  assert.equal(chained.pendingChain, null);
  assert.equal(chained.players.player.lp, 8000);
  assert.equal(chained.players.opponent.monsters[2], null);
});

test('Egyptian God 3-tribute summon & Slifer dynamic hand-size ATK scaling', () => {
  let state = makeDeterministicDuel(
    ['slifer_dragon_ciel', 'kuriboh', 'bebe_dragon', 'elfe_mystique', 'pot_de_cupidite', 'sangan'],
    ['boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat']
  );

  // Pre-place 3 monsters on player field for 3-tribute summon
  state.players.player.monsters[0] = {
    instanceId: 't1',
    cardId: 'kuriboh',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.monsters[1] = {
    instanceId: 't2',
    cardId: 'bebe_dragon',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.monsters[3] = {
    instanceId: 't3',
    cardId: 'garde_celte',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };

  const slifer = state.players.player.hand.find((c) => c.cardId === 'slifer_dragon_ciel')!;
  state = summonMonster(state, 'player', slifer.instanceId, 'ATK', false, [0, 1, 3], 2);

  const slot = state.players.player.monsters[2]!;
  assert.equal(slot.cardId, 'slifer_dragon_ciel');
  // 4 cards remaining in hand -> 1000 + 4*1000 = 5000 ATK
  assert.equal(getEffectiveStats(slot, state, 'player').atk, 5000);
});

test('Ritual, Synchro, Xyz (+ Detach), Link Summons & Attribute Resonance (+300)', () => {
  let state = makeDeterministicDuel(
    ['rituel_dragon_blanc', 'paladin_dragon_blanc', 'gearfried', 'kuriboh', 'elfe_mystique'],
    ['boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat', 'boeuf_combat'],
    ['dragon_rose_noire', 'numero_39_utopie', 'lienkuriboh']
  );

  // 1. Ritual Summon Paladin of White Dragon (Lv4) using Gearfried (Lv4)
  const ritSpell = state.players.player.hand.find((c) => c.cardId === 'rituel_dragon_blanc')!;
  state = playSpellOrTrap(state, 'player', ritSpell.instanceId, false);
  const paladinSlot = state.players.player.monsters.find((m) => m?.cardId === 'paladin_dragon_blanc');
  assert.ok(paladinSlot);

  // 2. Xyz Summon Utopia (2x Lv4) + Detach Xyz Material (+600 ATK & +800 LP)
  state.players.player.monsters[0] = {
    instanceId: 'x1',
    cardId: 'dragon_alexandrite',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.monsters[1] = {
    instanceId: 'x2',
    cardId: 'elfe_mystique',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };

  // Check Attribute Resonance: 3 face-up LUMIÈRE monsters (Paladin, Alexandrite, Elfe Mystique)
  assert.equal(getActiveResonanceAttribute(state.players.player), 'LUMIÈRE');
  assert.equal(
    getEffectiveStats(state.players.player.monsters[0]!, state, 'player').atk,
    2300 // 2000 + 300 Resonance!
  );

  const extraOpts = getAvailableExtraSummons(state, 'player');
  const utopiaOpt = extraOpts.find((o) => o.card.id === 'numero_39_utopie');
  assert.ok(utopiaOpt);
  state = specialSummonFromExtraDeck(state, 'player', utopiaOpt.extraInstance.instanceId);
  const utopiaIdx = state.players.player.monsters.findIndex((m) => m?.cardId === 'numero_39_utopie');
  assert.notEqual(utopiaIdx, -1);
  assert.equal(state.players.player.monsters[utopiaIdx]?.xyzMaterials?.length, 2);

  state = detachXyzMaterial(state, 'player', utopiaIdx);
  assert.equal(state.players.player.monsters[utopiaIdx]?.xyzMaterials?.length, 1);
  assert.equal(state.players.player.lp, 8800);

  // 3. Synchro Summon Black Rose Dragon (Tuner Lv3 + Non-Tuner Lv4 = Lv7)
  state.players.player.monsters[3] = {
    instanceId: 's1',
    cardId: 'robot_synchronique',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.monsters[4] = {
    instanceId: 's2',
    cardId: 'boeuf_combat',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  const synchroOpt = getAvailableExtraSummons(state, 'player').find(
    (o) => o.card.id === 'dragon_rose_noire'
  );
  assert.ok(synchroOpt);
  state = specialSummonFromExtraDeck(state, 'player', synchroOpt.extraInstance.instanceId);
  assert.ok(state.players.player.monsters.some((m) => m?.cardId === 'dragon_rose_noire'));

  // 4. Link-1 Summon Linkuriboh from Lv1 Kuriboh
  state.players.player.monsters[3] = {
    instanceId: 'l1',
    cardId: 'kuriboh',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  const linkOpt = getAvailableExtraSummons(state, 'player').find(
    (o) => o.card.id === 'lienkuriboh'
  );
  assert.ok(linkOpt);
  state = specialSummonFromExtraDeck(state, 'player', linkOpt.extraInstance.instanceId);
  assert.ok(state.players.player.monsters.some((m) => m?.cardId === 'lienkuriboh'));
});

test('Deck Code encode/decode round-trip preserves Main and Extra Deck', () => {
  const code = encodeDeckCode(STARTER_MAIN_DECK, STARTER_EXTRA_DECK);
  assert.ok(code.startsWith('YGOHN-'));
  const decoded = decodeDeckCode(code);
  assert.ok(decoded);
  assert.deepEqual(decoded.mainDeck, STARTER_MAIN_DECK);
  assert.deepEqual(decoded.extraDeck, STARTER_EXTRA_DECK);
  assert.equal(decodeDeckCode('INVALID-CODE'), null);
});

test('Dev Mode profile initializes with 99,999 Gems & Holo Dust and migrates legacy profiles safely', () => {
  const fresh = createInitialProfile();
  assert.equal(fresh.gems, DEV_INITIAL_GEMS);
  assert.equal(fresh.holoDust, DEV_INITIAL_HOLO_DUST);
  assert.equal(fresh.gems, 99999);
  assert.equal(fresh.holoDust, 99999);
  assert.equal(fresh.devGrantApplied, true);

  // Legacy saved profile without devGrantApplied gets upgraded without losing progress
  const legacy = {
    ...fresh,
    gems: 850,
    holoDust: 220,
    wins: 12,
    devGrantApplied: undefined,
  };
  const migrated = applyDevResourcesMigration(legacy);
  assert.equal(migrated.gems, 99999);
  assert.equal(migrated.holoDust, 99999);
  assert.equal(migrated.wins, 12);
  assert.equal(migrated.devGrantApplied, true);

  // Already-migrated profile retains post-purchase balances
  const afterSpend = { ...migrated, gems: 98500, holoDust: 95000 };
  const unchanged = applyDevResourcesMigration(afterSpend);
  assert.equal(unchanged.gems, 98500);
  assert.equal(unchanged.holoDust, 95000);
});

test('Playability & Actionability helpers accurately highlight usable cards and dim unusable ones', () => {
  let state = makeDeterministicDuel(
    [
      'dragon_alexandrite', // Lv4 monster -> playable Turn 1 MP1
      'dragon_blanc_yeux_bleus', // Lv8 monster -> requires 2 tributes -> NOT playable
      'monster_reborn', // GY empty -> NOT playable
      'pot_de_cupidite', // Always playable Spell
      'force_de_miroir', // Trap -> playable (POSER) when S/T slot free
      'garde_celte',
    ],
    ['boeuf_combat', 'elfe_mystique', 'genie_lampe', 'kuriboh', 'garde_celte', 'bebe_dragon']
  );

  const alex = state.players.player.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  const bewd = state.players.player.hand.find((c) => c.cardId === 'dragon_blanc_yeux_bleus')!;
  const reborn = state.players.player.hand.find((c) => c.cardId === 'monster_reborn')!;
  const pot = state.players.player.hand.find((c) => c.cardId === 'pot_de_cupidite')!;
  const mirror = state.players.player.hand.find((c) => c.cardId === 'force_de_miroir')!;

  const pAlex = getHandCardPlayability(state, 'player', alex.instanceId);
  assert.equal(pAlex.playable, true);
  assert.equal(pAlex.actionLabel, 'INVOQUER');

  const pBewd = getHandCardPlayability(state, 'player', bewd.instanceId);
  assert.equal(pBewd.playable, false);
  assert.equal(pBewd.requiredTributes, 2);

  const pReborn = getHandCardPlayability(state, 'player', reborn.instanceId);
  assert.equal(pReborn.playable, false);

  const pPot = getHandCardPlayability(state, 'player', pot.instanceId);
  assert.equal(pPot.playable, true);
  assert.equal(pPot.actionLabel, 'ACTIVER');

  const pMirror = getHandCardPlayability(state, 'player', mirror.instanceId);
  assert.equal(pMirror.playable, true);
  assert.equal(pMirror.actionLabel, 'POSER');

  // Summon Dragon Alexandrite on Turn 1 -> cannot attack Turn 1, cannot toggle position same turn
  state = summonMonster(state, 'player', alex.instanceId, 'ATK', false, [], 2);
  const actT1 = getFieldMonsterActionability(state, 'player', 2);
  assert.equal(actT1.canAttack, false);
  assert.equal(actT1.canTogglePosition, false);

  // Advance to Player Turn 3
  state = endTurn(state); // Opponent Turn 2
  // During opponent turn, player's Pot of Greed must NOT be playable
  assert.equal(getHandCardPlayability(state, 'player', pot.instanceId).playable, false);

  state = endTurn(state); // Player Turn 3 MP1
  const actT3Mp1 = getFieldMonsterActionability(state, 'player', 2);
  assert.equal(actT3Mp1.canTogglePosition, true);
  assert.equal(actT3Mp1.canAttack, false);

  state = advancePhase(state); // Player Turn 3 BP
  const actT3Bp = getFieldMonsterActionability(state, 'player', 2);
  assert.equal(actT3Bp.canAttack, true);
  assert.equal(actT3Bp.isActionable, true);
  // Hand cards are NOT playable during Battle Phase
  assert.equal(getHandCardPlayability(state, 'player', pot.instanceId).playable, false);
});

test('Pre-combat Battle Preview calculator and Phase Objective Guide compute exact ATK/DEF deltas and lethal blows', async () => {
  const { computeBattlePreview, getPhaseObjectiveGuide } = await import('./duelEngine');

  let state = makeDeterministicDuel(
    ['dragon_alexandrite', 'dragon_blanc_yeux_bleus', 'kuriboh', 'garde_celte', 'sangan', 'boeuf_combat'],
    ['boeuf_combat', 'elfe_mystique', 'genie_lampe', 'kuriboh', 'garde_celte', 'bebe_dragon']
  );

  // Turn 1 MP1 guide recommends summoning a monster from hand
  const guideT1 = getPhaseObjectiveGuide(state);
  assert.equal(guideT1.phaseBadge, 'MAIN PHASE 1');
  assert.ok(guideT1.headline.includes('Invoquez un monstre'));

  // Summon Dragon Alexandrite (2000 ATK) in zone 2
  const alex = state.players.player.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  state = summonMonster(state, 'player', alex.instanceId, 'ATK', false, [], 2);

  // Direct attack preview when opponent field is empty
  const directPreview = computeBattlePreview(state, 'player', 2, 'DIRECT');
  assert.ok(directPreview);
  assert.equal(directPreview.outcome, 'WIN');
  assert.equal(directPreview.opponentLpDamage, 2000);
  assert.equal(directPreview.isLethalToOpponent, false);

  // Place opponent monster in ATK (Boeuf 1700 ATK) in zone 1 and DEF (Elfe Mystique 2000 DEF) in zone 3
  state.players.opponent.monsters[1] = {
    instanceId: 'opp_atk',
    cardId: 'boeuf_combat',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.opponent.monsters[3] = {
    instanceId: 'opp_def',
    cardId: 'elfe_mystique',
    position: 'DEF',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };

  // 2000 ATK vs 1700 ATK -> WIN with 300 LP damage
  const vsBoeuf = computeBattlePreview(state, 'player', 2, 1);
  assert.ok(vsBoeuf);
  assert.equal(vsBoeuf.outcome, 'WIN');
  assert.equal(vsBoeuf.opponentLpDamage, 300);
  assert.equal(vsBoeuf.attackerLpRecoil, 0);

  // 2000 ATK vs 2000 DEF -> DEF_STALEMATE (0 damage)
  const vsElfe = computeBattlePreview(state, 'player', 2, 3);
  assert.ok(vsElfe);
  assert.equal(vsElfe.outcome, 'DEF_STALEMATE');
  assert.equal(vsElfe.opponentLpDamage, 0);

  // If opponent LP is 250, attacking Boeuf (300 dmg) is flagged as LETHAL!
  state.players.opponent.lp = 250;
  const lethalPreview = computeBattlePreview(state, 'player', 2, 1);
  assert.ok(lethalPreview);
  assert.equal(lethalPreview.isLethalToOpponent, true);
  assert.ok(lethalPreview.verdictLabel.includes('LÉTAL'));
});

test('3D Hologram Sculpture Blueprints & Battle City Quests/Cosmetics map lore, signature attacks, roars, and titles accurately', async () => {
  const { getHoloSculptBlueprint } = await import('./holoSculptures3D');
  const { getCard } = await import('./cardDatabase');
  const {
    COSMETIC_SHOP_ITEMS,
    buyOrEquipCosmetic,
    incrementQuestProgress,
  } = await import('./economy');

  const bewdBp = getHoloSculptBlueprint(getCard('dragon_blanc_yeux_bleus'));
  assert.equal(bewdBp.morphology, 'twin_wing_lightning_dragon');
  assert.equal(bewdBp.attackSignature, 'burst_stream_lightning');
  assert.equal(bewdBp.roarProfile, 'dragon_roar');
  assert.equal(bewdBp.runicTier, 3);

  const dmBp = getHoloSculptBlueprint(getCard('magicien_sombre'));
  assert.equal(dmBp.morphology, 'arcane_dark_magician');
  assert.equal(dmBp.attackSignature, 'dark_magic_spiral');
  assert.equal(dmBp.roarProfile, 'arcane_chant');

  const sliferBp = getHoloSculptBlueprint(getCard('slifer_dragon_ciel'));
  assert.equal(sliferBp.morphology, 'serpentine_sky_dragon');
  assert.equal(sliferBp.attackSignature, 'thunderforce_bolt');
  assert.equal(sliferBp.roarProfile, 'divine_thunder');
  assert.equal(sliferBp.runicTier, 4);

  const obeliskBp = getHoloSculptBlueprint(getCard('obelisk_tourmenteur'));
  assert.equal(obeliskBp.morphology, 'colossus_tormentor');
  assert.equal(obeliskBp.attackSignature, 'god_fist_meteor');

  const swordsBp = getHoloSculptBlueprint(getCard('epees_revelation'));
  assert.equal(swordsBp.morphology, 'spell_swords_of_light');

  const mirrorBp = getHoloSculptBlueprint(getCard('force_de_miroir'));
  assert.equal(mirrorBp.morphology, 'trap_mirror_force_dome');

  // Verify new 3D Arenas, Sleeves, Titles, and Battle City Quests
  let profile = createInitialProfile();
  assert.ok(profile.dailyQuests.some((q) => q.id === 'q_summon_boss'));
  assert.ok(profile.dailyQuests.some((q) => q.id === 'q_inspect_holo'));

  profile = incrementQuestProgress(profile, 'q_inspect_holo', 1);
  const inspectQuest = profile.dailyQuests.find((q) => q.id === 'q_inspect_holo')!;
  assert.equal(inspectQuest.progress, 1);

  const shadowArenaItem = COSMETIC_SHOP_ITEMS.find((i) => i.skinId === 'shadow_realm_void')!;
  assert.ok(shadowArenaItem);
  profile = buyOrEquipCosmetic(profile, shadowArenaItem)!;
  assert.ok(profile.unlockedArenas.includes('shadow_realm_void'));
  assert.equal(profile.equippedArena, 'shadow_realm_void');

  const kuribohBp = getHoloSculptBlueprint(getCard('kuriboh'));
  assert.equal(kuribohBp.morphology, 'fluffy_kuriboh');

  const ultimateBp = getHoloSculptBlueprint(getCard('dragon_ultime_yeux_bleus'));
  assert.equal(ultimateBp.morphology, 'three_headed_ultimate_dragon');
  assert.equal(ultimateBp.runicTier, 4);

  const timeWizardBp = getHoloSculptBlueprint(getCard('magicien_du_temps'));
  assert.equal(timeWizardBp.morphology, 'clockwork_time_wizard');

  const titleItem = COSMETIC_SHOP_ITEMS.find((i) => i.kind === 'TITLE' && i.skinId === 'roi_des_jeux')!;
  assert.ok(titleItem);
  profile = buyOrEquipCosmetic(profile, titleItem)!;
  assert.equal(profile.equippedTitle, 'roi_des_jeux');
});

test('Pack Opening Reveal Planner enforces dynamic pacing, Fake-Out aura upgrades, and 3D hologram bursts on UR/SHR monsters', async () => {
  const { planPackCardReveal } = await import('./packCeremonyLogic');
  const { getCard } = await import('./cardDatabase');

  // N/R cards should flip immediately with zero riser delay and no slow-mo
  const kuribohCard = getCard('kuriboh');
  const nPlan = planPackCardReveal({ ...kuribohCard, rarity: 'N' }, 0, 0.1);
  assert.equal(nPlan.riserDurationMs, 0);
  assert.equal(nPlan.isFakeOutUpgrade, false);
  assert.equal(nPlan.triggersSlowMo, false);
  assert.equal(nPlan.spawns3DHologram, false);

  const rPlan = planPackCardReveal({ ...kuribohCard, rarity: 'R' }, 1, 0.1);
  assert.equal(rPlan.riserDurationMs, 0);
  assert.equal(rPlan.isFakeOutUpgrade, false);
  assert.equal(rPlan.triggersSlowMo, false);

  // UR monster with low seedRoll triggers Fake-Out surprise upgrade, slow-mo, FOV warp, and 3D hologram
  const bewd = getCard('dragon_blanc_yeux_bleus');
  const urFakeOut = planPackCardReveal({ ...bewd, rarity: 'UR' }, 3, 0.2);
  assert.equal(urFakeOut.isFakeOutUpgrade, true);
  assert.equal(urFakeOut.initialAuraRarity, 'SR');
  assert.equal(urFakeOut.actualRarity, 'UR');
  assert.ok(urFakeOut.riserDurationMs >= 600);
  assert.equal(urFakeOut.triggersSlowMo, true);
  assert.equal(urFakeOut.spawns3DHologram, true);
  assert.ok(urFakeOut.fovWarpDegrees > 0);

  // SHR monster with high seedRoll skips Fake-Out (evolves from UR aura) and still triggers grand spectacle + 3D hologram
  const slifer = getCard('slifer_dragon_ciel');
  const shrDirect = planPackCardReveal({ ...slifer, rarity: 'SHR' }, 4, 0.9);
  assert.equal(shrDirect.isFakeOutUpgrade, false);
  assert.equal(shrDirect.actualRarity, 'SHR');
  assert.equal(shrDirect.triggersSlowMo, true);
  assert.equal(shrDirect.spawns3DHologram, true);
  assert.equal(shrDirect.cameraShakeStrength, 1.0);

  // Spells even at UR should not spawn monster 3D hologram sculptures
  const swords = getCard('epees_revelation');
  const spellUr = planPackCardReveal({ ...swords, rarity: 'UR' }, 2, 0.8);
  assert.equal(spellUr.spawns3DHologram, false);
});

test('Cinematic Combat Audio Choreography computes spatial stereo pan, Boss Clash overload, DEF shield clang, lethal slow-mo, direct alarm, and defeat cries', async () => {
  const { computeZoneStereoPan, planCombatAudioChoreography } = await import('./combatAudioLogic');
  const { getCard } = await import('./cardDatabase');

  // Spatial stadium left-to-right panning across zones 0..4
  assert.equal(computeZoneStereoPan(0), -0.82);
  assert.equal(computeZoneStereoPan(2), 0);
  assert.equal(computeZoneStereoPan(4), 0.82);

  const bewd = getCard('dragon_blanc_yeux_bleus');
  const dm = getCard('magicien_sombre');
  const elfe = getCard('elfe_mystique');

  // Boss Clash (Blue-Eyes vs Dark Magician, lethal finish, defender destroyed)
  const bossClash = planCombatAudioChoreography({
    attackerCard: bewd,
    defenderCard: dm,
    attackerZoneIndex: 0,
    targetZoneIndex: 4,
    defenderPosition: 'ATK',
    isDirectAttack: false,
    damageDealt: 500,
    attackerDestroyed: false,
    defenderDestroyed: true,
    causesLethal: true,
  });
  assert.equal(bossClash.isBossClash, true);
  assert.equal(bossClash.isLethalSlowMo, true);
  assert.equal(bossClash.elementStyle, 'lightning_plasma');
  assert.equal(bossClash.attackerPan, -0.82);
  assert.equal(bossClash.impactPan, 0.82);
  assert.equal(bossClash.defeatedCries.length, 1);
  assert.equal(bossClash.defeatedCries[0].roarProfile, 'arcane_chant');
  assert.ok(bossClash.subBassIntensity >= 0.7);

  // Defense Shield Recoil (low damage vs high DEF wall)
  const shieldHit = planCombatAudioChoreography({
    attackerCard: elfe,
    defenderCard: elfe,
    attackerZoneIndex: 1,
    targetZoneIndex: 3,
    defenderPosition: 'DEF',
    isDirectAttack: false,
    isDefenseBlock: true,
    damageDealt: 1200,
    attackerDestroyed: false,
    defenderDestroyed: false,
    causesLethal: false,
  });
  assert.equal(shieldHit.isDefenseShieldHit, true);
  assert.equal(shieldHit.isShieldRecoil, true);
  assert.equal(shieldHit.isBossClash, false);
  assert.equal(shieldHit.defeatedCries.length, 0);

  // Direct Attack triggers alarm + centered impact + proportional heavy sub-bass
  const directHit = planCombatAudioChoreography({
    attackerCard: bewd,
    attackerZoneIndex: 4,
    isDirectAttack: true,
    damageDealt: 3000,
    attackerDestroyed: false,
    defenderDestroyed: false,
    causesLethal: false,
  });
  assert.equal(directHit.triggersDirectAlarm, true);
  assert.equal(directHit.impactPan, 0);
  assert.ok(directHit.subBassIntensity > shieldHit.subBassIntensity);
});

test('Expanded Catalog has 150+ cards and 10 playable Community FanCards with creator handles', async () => {
  const { ALL_CARDS, BOOSTER_PACKS } = await import('./cardDatabase');

  assert.ok(ALL_CARDS.length >= 150, `Expected >= 150 cards, got ${ALL_CARDS.length}`);
  const fanCards = ALL_CARDS.filter((c) => c.isFanCard && c.rarity === 'FAN');
  assert.equal(fanCards.length, 10, 'Expected exactly 10 playable FanCards');

  for (const fc of fanCards) {
    assert.ok(fc.fanCreator && fc.fanCreator.startsWith('@'), `Missing @creator handle on ${fc.id}`);
    assert.ok((fc.effectText || fc.loreText || '').length >= 10, `Missing text on ${fc.id}`);
    if (fc.category !== 'SPELL' && fc.category !== 'TRAP') {
      assert.ok(typeof fc.atk === 'number' && fc.atk > 0, `Invalid ATK on FanCard monster ${fc.id}`);
      assert.ok(typeof fc.def === 'number' && fc.def >= 0, `Invalid DEF on FanCard monster ${fc.id}`);
    }
  }

  assert.equal(BOOSTER_PACKS.length, 4);
  for (const pack of BOOSTER_PACKS) {
    const sum =
      pack.dropRates.N +
      pack.dropRates.R +
      pack.dropRates.SR +
      pack.dropRates.UR +
      pack.dropRates.SHR +
      pack.dropRates.FAN;
    assert.equal(sum, 100, `Drop rates for ${pack.id} must sum to 100, got ${sum}`);
  }
  assert.ok(
    BOOSTER_PACKS[3].dropRates.FAN > BOOSTER_PACKS[0].dropRates.FAN,
    'Divine/FanCard booster must have higher FanCard drop rate than Classic booster'
  );
});

test('Global-pool booster pulls are ALWAYS strictly sorted ascending by rarity (N -> R -> SR -> UR -> SHR -> FAN)', async () => {
  const { BOOSTER_PACKS } = await import('./cardDatabase');
  const { openBoosterPack, RARITY_ORDER } = await import('./economy');

  let profile = createInitialProfile();
  profile.gems = 999999;

  for (let i = 0; i < 20; i++) {
    const pack = BOOSTER_PACKS[i % BOOSTER_PACKS.length];
    const res = openBoosterPack(profile, pack.id);
    assert.ok(res, `Failed to open pack ${pack.id}`);
    profile = res.profile;
    assert.equal(res.cards.length, pack.cardsPerPack);

    for (let j = 1; j < res.cards.length; j++) {
      const prevRank = RARITY_ORDER[res.cards[j - 1].card.rarity];
      const currRank = RARITY_ORDER[res.cards[j].card.rarity];
      assert.ok(
        prevRank <= currRank,
        `Pack pull order violated in ${pack.id}: ${res.cards[j - 1].card.rarity} before ${res.cards[j].card.rarity}`
      );
    }
  }
});

test('7-State 3D Hologram Animation Pose Calculator produces finite, distinct poses across all states & entrances', async () => {
  const { computeHoloAnimPose, getHoloSculptBlueprint, resolveSummonEntranceKind } = await import(
    './holoSculptures3D'
  );
  const { getCard } = await import('./cardDatabase');

  const bewdBp = getHoloSculptBlueprint(getCard('dragon_blanc_yeux_bleus'));
  const dmBp = getHoloSculptBlueprint(getCard('magicien_sombre'));
  const cyberBp = getHoloSculptBlueprint(getCard('fan_cyber_valkyrie'));

  assert.equal(resolveSummonEntranceKind(bewdBp.morphology), 'sky_descent');
  assert.equal(resolveSummonEntranceKind(dmBp.morphology), 'runic_portal');
  assert.equal(resolveSummonEntranceKind(cyberBp.morphology), 'cyber_materialize');

  const skyStart = computeHoloAnimPose(
    { elapsed: 0.2, zoneIndex: 2, state: 'ENTERING', stateProgress: 0.1 },
    bewdBp
  );
  const portalStart = computeHoloAnimPose(
    { elapsed: 0.2, zoneIndex: 2, state: 'ENTERING', stateProgress: 0.1 },
    dmBp
  );
  assert.ok(skyStart.entranceY > 2.0, 'Sky descent must start elevated');
  assert.ok(portalStart.entranceY < -0.5, 'Runic portal must rise from below');

  const idle = computeHoloAnimPose(
    { elapsed: 1.5, zoneIndex: 2, state: 'IDLE', targetYawOffset: 0.25 },
    bewdBp
  );
  const taunt = computeHoloAnimPose(
    { elapsed: 1.5, zoneIndex: 2, state: 'READY_TAUNT', isReadyToAttack: true },
    bewdBp
  );
  const hovered = computeHoloAnimPose(
    { elapsed: 1.5, zoneIndex: 2, state: 'HOVER_OR_INSPECT', isHoveredOrInspected: true },
    bewdBp
  );
  assert.ok(taunt.chargeGlow > idle.chargeGlow, 'READY_TAUNT must increase charge glow');
  assert.ok(hovered.rimIntensity > idle.rimIntensity, 'HOVER_OR_INSPECT must boost Fresnel rim');

  const atkCharge = computeHoloAnimPose(
    { elapsed: 2.0, zoneIndex: 2, state: 'ATTACK_CHOREOGRAPHY', stateProgress: 0.15 },
    bewdBp
  );
  const atkStrike = computeHoloAnimPose(
    { elapsed: 2.2, zoneIndex: 2, state: 'ATTACK_CHOREOGRAPHY', stateProgress: 0.65 },
    bewdBp
  );
  assert.ok(atkCharge.torsoLeanX < 0, 'Attack charge coils backward');
  assert.ok(atkStrike.torsoLeanX > 0.2, 'Attack discharge lunges forward');
  assert.ok(atkStrike.jawOpen >= 0.5, 'Attack discharge roars wide open');

  const guardImpact = computeHoloAnimPose(
    { elapsed: 2.5, zoneIndex: 1, state: 'GUARD_IMPACT', stateProgress: 0.2, isDefense: true },
    bewdBp
  );
  assert.equal(guardImpact.shieldVisible, true);
  assert.ok(guardImpact.shieldVibrate > 0.4, 'GUARD_IMPACT must vibrate 3D shield');

  const koMid = computeHoloAnimPose(
    { elapsed: 3.0, zoneIndex: 1, state: 'KO_FALL', stateProgress: 0.75 },
    bewdBp
  );
  assert.ok(koMid.koTiltX < -0.3, 'KO_FALL must tilt creature backward');
  assert.ok(koMid.koSinkY < -0.2, 'KO_FALL must sink creature downward');
  assert.ok(koMid.glitchSpike > 0.5, 'KO_FALL must spike hologram glitch');
  assert.ok(koMid.deathCrackIntensity > 0.6, 'KO_FALL must ignite incandescent body death cracks');
  assert.ok(Number.isFinite(koMid.eyeEmissive) && koMid.eyeEmissive < idle.eyeEmissive);
});

test('Adaptive Soundtrack Director resolves Egyptian menu ambience and all 4 turn-based combat moods with proper priority', async () => {
  const { resolveBackgroundMusicMood } = await import('./combatAudioLogic');
  const { getCard } = await import('./cardDatabase');

  assert.equal(resolveBackgroundMusicMood({ inDuel: false }), 'menu_egyptian');
  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      duelWinner: 'player',
      activePlayer: 'player',
      phase: 'BP',
    }),
    'menu_egyptian'
  );

  const kuriboh = getCard('kuriboh');
  const bewd = getCard('dragon_blanc_yeux_bleus');
  const slifer = getCard('slifer_dragon_ciel');

  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'player',
      phase: 'MP1',
      playerLp: 8000,
      opponentLp: 8000,
      fieldMonsterCards: [kuriboh],
    }),
    'player_turn'
  );

  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'opponent',
      phase: 'MP1',
      playerLp: 8000,
      opponentLp: 8000,
      fieldMonsterCards: [kuriboh],
    }),
    'opponent_turn'
  );

  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'opponent',
      phase: 'BP',
      playerLp: 6000,
      opponentLp: 7000,
      fieldMonsterCards: [kuriboh],
    }),
    'battle_phase'
  );

  // Critical LP <= 2000 overrides BP and turn owner
  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'player',
      phase: 'MP1',
      playerLp: 1800,
      opponentLp: 8000,
      fieldMonsterCards: [kuriboh],
    }),
    'critical_boss'
  );

  // Boss (3000+ ATK) or Egyptian God on field triggers critical_boss urgency even at full LP
  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'player',
      phase: 'MP1',
      playerLp: 8000,
      opponentLp: 8000,
      fieldMonsterCards: [bewd],
    }),
    'critical_boss'
  );
  assert.equal(
    resolveBackgroundMusicMood({
      inDuel: true,
      activePlayer: 'opponent',
      phase: 'MP1',
      playerLp: 8000,
      opponentLp: 8000,
      fieldMonsterCards: [slifer],
    }),
    'critical_boss'
  );
});

test('3D Hologram Pose Blender smoothly interpolates hover transitions over ~0.35s without single-frame snapping', async () => {
  const { computeHoloAnimPose, blendHoloPose, getHoloSculptBlueprint } = await import(
    './holoSculptures3D'
  );
  const { getCard } = await import('./cardDatabase');

  const bp = getHoloSculptBlueprint(getCard('dragon_blanc_yeux_bleus'));
  const idle = computeHoloAnimPose({ elapsed: 1.0, zoneIndex: 2, state: 'IDLE' }, bp);
  const hovered = computeHoloAnimPose(
    { elapsed: 1.0, zoneIndex: 2, state: 'HOVER_OR_INSPECT', isHoveredOrInspected: true },
    bp
  );

  assert.equal(idle.hoverGridIntensity, 0);
  assert.equal(hovered.hoverGridIntensity, 1);

  // After 1 single 60fps frame (16ms), pose must glide smoothly (~15%) instead of snapping 100%!
  const afterOneFrame = blendHoloPose(idle, hovered, 0.016, 0.35);
  assert.ok(
    afterOneFrame.hoverGridIntensity > 0.08 && afterOneFrame.hoverGridIntensity < 0.25,
    `Expected smooth 1-frame hoverGrid glide, got ${afterOneFrame.hoverGridIntensity}`
  );
  assert.ok(
    afterOneFrame.wingBaseY < idle.wingBaseY && afterOneFrame.wingBaseY > hovered.wingBaseY,
    'Wings must smoothly spread instead of snapping instantly'
  );

  // Simulate 24 frames (~0.38s) -> must converge cleanly to >96% of target hovered pose
  let cur = idle;
  for (let i = 0; i < 24; i++) {
    cur = blendHoloPose(cur, hovered, 0.016, 0.35);
  }
  assert.ok(cur.hoverGridIntensity > 0.96, `Expected >96% convergence after 0.38s, got ${cur.hoverGridIntensity}`);
  assert.ok(Math.abs(cur.wingBaseY - hovered.wingBaseY) < 0.01);
});

test('Egyptian Gods require 2 tributes normally and allow Turn 4+ Divine Calling (1 field monster + 1 banished GY card)', async () => {
  const { getRequiredTributes, canNormalSummonCard } = await import('./duelEngine');
  const { getCard } = await import('./cardDatabase');

  const obelisk = getCard('obelisk_tourmenteur');
  assert.equal(getRequiredTributes(obelisk), 2, 'Egyptian Gods now require 2 tributes instead of 3');

  let state = makeDeterministicDuel(
    ['obelisk_tourmenteur', 'kuriboh', 'garde_celte', 'sangan', 'boeuf_combat', 'dragon_alexandrite'],
    ['boeuf_combat', 'elfe_mystique', 'genie_lampe', 'kuriboh', 'garde_celte', 'bebe_dragon']
  );

  const obeliskHand = state.players.player.hand.find((c) => c.cardId === 'obelisk_tourmenteur')!;
  // With only 1 monster on field on Turn 1, Obelisk cannot be summoned
  state.players.player.monsters[0] = {
    instanceId: 'm1',
    cardId: 'kuriboh',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.graveyard.push({ instanceId: 'gy1', cardId: 'pot_de_cupidite' });
  assert.equal(canNormalSummonCard(state, 'player', obeliskHand.instanceId).allowed, false);

  // On Turn 4+, Divine Calling allows summoning Obelisk with 1 monster on field + 1 GY card banished!
  state.turn = 4;
  const checkDivine = canNormalSummonCard(state, 'player', obeliskHand.instanceId);
  assert.equal(checkDivine.allowed, true);
  assert.equal(checkDivine.requiredTributes, 1);

  state = summonMonster(state, 'player', obeliskHand.instanceId, 'ATK', false, [0]);
  assert.ok(
    state.players.player.monsters.some((m) => m?.cardId === 'obelisk_tourmenteur'),
    'Obelisk must be summoned onto the field via Appel Divin'
  );
  // The original GY card was banished, and the 1 field tribute went to GY -> total GY length is 1 (kuriboh)
  assert.equal(state.players.player.graveyard.length, 1);
  assert.equal(state.players.player.graveyard[0].cardId, 'kuriboh');
});

test('Multi-Universe 3D Arena selector rotates across all 6 universes in random mode and respects manual mode', async () => {
  const { ALL_UNIVERSE_ARENAS, resolveDuelArenaSkin, setArenaSelectionMode } = await import(
    './economy'
  );

  assert.equal(ALL_UNIVERSE_ARENAS.length, 6);
  assert.ok(ALL_UNIVERSE_ARENAS.includes('nordic_frost'));

  let profile = createInitialProfile();
  assert.equal(profile.arenaSelectionMode, 'random');

  const first = resolveDuelArenaSkin(profile, () => 0);
  profile = first.updatedProfile;
  const second = resolveDuelArenaSkin(profile, () => 0);
  assert.notEqual(
    first.arenaSkin,
    second.arenaSkin,
    'Random arena rotation must avoid immediate repeats'
  );

  profile = setArenaSelectionMode(profile, 'manual', 'nordic_frost');
  const manualPick = resolveDuelArenaSkin(profile, () => 0.5);
  assert.equal(manualPick.arenaSkin, 'nordic_frost');
});

test('Ultra-rare SHR (6.5s) and FAN (7.5s) pack ceremonies plan 4 distinct acts and corrected 3D sculpt blueprints', async () => {
  const { planPackCardReveal, SHR_CEREMONY_SPEC, FAN_CEREMONY_SPEC } = await import(
    './packCeremonyLogic'
  );
  const { getHoloSculptBlueprint } = await import('./holoSculptures3D');
  const { getCard } = await import('./cardDatabase');

  const shrPlan = planPackCardReveal(getCard('slifer_dragon_ciel'), 4, 0.2);
  assert.equal(shrPlan.riserDurationMs, 6500);
  assert.equal(shrPlan.ceremonySpec?.acts.length, 4);
  assert.equal(SHR_CEREMONY_SPEC.totalDurationMs, 6500);

  const fanPlan = planPackCardReveal(getCard('fan_chronos_dragon'), 4, 0.2);
  assert.equal(fanPlan.riserDurationMs, 7500);
  assert.equal(fanPlan.ceremonySpec?.acts.length, 4);
  assert.equal(FAN_CEREMONY_SPEC.totalDurationMs, 7500);

  // Corrected 3D monster morphologies (Man-Eater Bug, White Stone of Legend, Gemini Elf)
  assert.equal(
    getHoloSculptBlueprint(getCard('insecte_mangeur_hommes')).morphology,
    'armored_scarab_insect'
  );
  assert.equal(
    getHoloSculptBlueprint(getCard('pierre_blanche_legende')).morphology,
    'crystalline_dragon_egg'
  );
  assert.equal(
    getHoloSculptBlueprint(getCard('soldat_gemini')).morphology,
    'luminous_twin_elves'
  );
});

test('Mob Psycho 100 percentage counter audio curve & 6 Epic Combat Music tracks scale tension accurately', async () => {
  const { computeMobPsychoCounterTickParams, EPIC_COMBAT_MUSIC_TRACKS } = await import(
    './combatAudioLogic'
  );

  const startTick = computeMobPsychoCounterTickParams(0, false);
  const midTick = computeMobPsychoCounterTickParams(0.6, false);
  const climaxTick = computeMobPsychoCounterTickParams(0.95, true);

  assert.ok(climaxTick.tickRate > midTick.tickRate && midTick.tickRate > startTick.tickRate);
  assert.ok(
    climaxTick.filterFreqHz > midTick.filterFreqHz &&
      midTick.filterFreqHz > startTick.filterFreqHz
  );
  assert.equal(startTick.cadenceMs, 35);
  assert.equal(climaxTick.cadenceMs, 52);
  assert.ok(climaxTick.psychicOvertoneVolume > 0);
  assert.equal(Object.keys(EPIC_COMBAT_MUSIC_TRACKS).length, 6);
});

test('Semantic embedding math computes accurate cosine similarity, match percent, ranking, and card/deck descriptors', async () => {
  const {
    cosineSimilarity,
    similarityToMatchPercent,
    rankEmbeddingsBySimilarity,
    buildCardSemanticDescriptor,
    buildDeckSynergyQuery,
  } = await import('./semanticMath');
  const { getCard } = await import('./cardDatabase');

  // Exact identical, orthogonal, and opposite vectors
  assert.ok(Math.abs(cosineSimilarity([1, 0, 0], [1, 0, 0]) - 1) < 1e-6);
  assert.ok(Math.abs(cosineSimilarity([1, 0], [0, 1]) - 0) < 1e-6);
  assert.ok(Math.abs(cosineSimilarity([1, 2], [-1, -2]) - -1) < 1e-6);
  assert.equal(cosineSimilarity([], []), 0);

  // Match percentage normalization stays within 0..100 and is monotonic
  const pHigh = similarityToMatchPercent(0.88);
  const pMid = similarityToMatchPercent(0.62);
  const pLow = similarityToMatchPercent(0.2);
  assert.ok(pHigh > pMid && pMid > pLow);
  assert.ok(pHigh <= 100 && pLow >= 0);

  // Ranking sorts descending, respects topK and excludeIds
  const ranked = rankEmbeddingsBySimilarity(
    [1, 0],
    [
      { id: 'c_low', vector: [0.1, 0.99] },
      { id: 'c_excluded', vector: [1, 0] },
      { id: 'c_best', vector: [0.98, 0.2] },
      { id: 'c_mid', vector: [0.7, 0.7] },
    ],
    { topK: 2, excludeIds: new Set(['c_excluded']) }
  );
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].cardId, 'c_best');
  assert.equal(ranked[1].cardId, 'c_mid');

  // Card semantic descriptor and deck synergy query contain rich tactical text
  const bewd = getCard('dragon_blanc_yeux_bleus');
  const desc = buildCardSemanticDescriptor(bewd);
  assert.ok(desc.includes(bewd.name));
  assert.ok(desc.includes('3000'));

  const synergyText = buildDeckSynergyQuery([
    bewd,
    getCard('magicien_sombre'),
    getCard('force_de_miroir'),
  ]);
  assert.ok(synergyText.includes('Dragon Blanc'));
  assert.ok(synergyText.length > 40);
});

test('All 6 3D arena universes define completely distinct sky, terrain, playmat, monument, particle, platform, lighting, and HUD profiles', async () => {
  const { ALL_UNIVERSE_ARENAS } = await import('./economy');
  const { getArenaUniverseConfig } = await import('./arenaUniverses3D');

  const configs = ALL_UNIVERSE_ARENAS.map((id) => getArenaUniverseConfig(id));
  assert.equal(configs.length, 6);

  assert.equal(new Set(configs.map((c) => c.sky.style)).size, 6);
  assert.equal(new Set(configs.map((c) => c.sky.bgHex)).size, 6);
  assert.equal(new Set(configs.map((c) => c.terrain.style)).size, 6);
  assert.equal(new Set(configs.map((c) => c.playmat.style)).size, 6);
  assert.equal(new Set(configs.map((c) => c.monumentStyle)).size, 6);
  assert.equal(new Set(configs.map((c) => c.particles.style)).size, 6);
  assert.equal(new Set(configs.map((c) => c.platform.slabColor)).size, 6);
  assert.equal(new Set(configs.map((c) => c.lighting.rim1Color)).size, 6);
  assert.equal(new Set(configs.map((c) => c.hud.headerClass)).size, 6);
  assert.equal(new Set(configs.map((c) => c.hud.dockClass)).size, 6);

  // Alias millennium_gold safely resolves to a full Pharaoh Sanctuary config
  const aliasCfg = getArenaUniverseConfig('millennium_gold');
  assert.equal(aliasCfg.canonicalId, 'pharaoh_sanctuary');
  assert.equal(aliasCfg.monumentStyle, 'egyptian_obelisk');
});

test('Millennium Power System: Gauge charging, Cœur des Cartes (Destiny Draw +500 LP), and Solid-Vision Overdrive (+600 ATK/DEF & Piercing)', async () => {
  const {
    activateMillenniumPower,
    canActivateMillenniumPower,
    projectDuelStateForGuest,
  } = await import('./duelEngine');

  let state = makeDeterministicDuel(
    ['dragon_alexandrite', 'boeuf_combat', 'kuriboh', 'garde_celte', 'sangan', 'dragon_blanc_yeux_bleus'],
    ['elfe_mystique', 'kuriboh', 'boeuf_combat', 'garde_celte', 'sangan', 'bebe_dragon']
  );

  // Initial gauge starts at 25 and cannot activate yet
  assert.equal(state.players.player.millenniumGauge, 25);
  assert.equal(canActivateMillenniumPower(state, 'player').allowed, false);

  // Summoning a monster increases Millennium Gauge
  const alex = state.players.player.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  state = summonMonster(state, 'player', alex.instanceId, 'ATK', false, [], 2);
  assert.ok(state.players.player.millenniumGauge > 25);

  // Charge to 100% and activate DESTINY_DRAW targeting Blue-Eyes White Dragon
  state.players.player.millenniumGauge = 100;
  assert.equal(canActivateMillenniumPower(state, 'player').allowed, true);
  state = activateMillenniumPower(state, 'player', 'DESTINY_DRAW', 'dragon_blanc_yeux_bleus');
  assert.equal(state.players.player.millenniumGauge, 0);
  assert.equal(state.players.player.lp, 8500);
  assert.ok(state.players.player.hand.some((c) => c.cardId === 'dragon_blanc_yeux_bleus'));
  assert.equal(state.stats.millenniumPowersUsed, 1);
  assert.equal(state.lastHoloEvent?.type, 'MILLENNIUM_POWER');

  // Next turn: recharge to 100%, activate SOLID_VISION_OVERDRIVE (+600 ATK/DEF & Piercing)
  state.players.player.millenniumGauge = 100;
  state.players.player.millenniumUsedThisTurn = false;
  state.turn = 3;
  state = activateMillenniumPower(state, 'player', 'SOLID_VISION_OVERDRIVE');
  assert.equal(state.players.player.overdriveTurnsRemaining, 1);

  const alexSlot = state.players.player.monsters[2]!;
  // 2000 base + 600 Overdrive = 2600 ATK
  assert.equal(getEffectiveStats(alexSlot, state, 'player').atk, 2600);

  // Place opponent DEF wall (2000 DEF) and verify piercing damage (2600 - 2000 = 600 LP)!
  state.players.opponent.monsters[2] = {
    instanceId: 'opp_wall',
    cardId: 'elfe_mystique',
    position: 'DEF',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.phase = 'BP';
  state = declareAttack(state, 'player', 2, 2);
  assert.equal(state.players.opponent.monsters[2], null, 'DEF monster must be destroyed');
  assert.equal(state.players.opponent.lp, 7400, 'Overdrive must deal 600 piercing damage');

  // Verify projectDuelStateForGuest flips pendingChain owners accurately
  state.pendingChain = {
    id: 'test_chain_1',
    trigger: 'ON_ATTACK',
    respondingPlayer: 'opponent',
    eligibleTrapSlots: [0],
    attackerOwner: 'player',
    attackerSlotIndex: 2,
    targetSlotIndex: 'DIRECT',
    chainLinks: [{ linkNumber: 1, owner: 'player', cardId: 'dragon_alexandrite', label: 'Attaque' }],
  };
  const guestView = projectDuelStateForGuest(state);
  assert.equal(guestView.pendingChain?.respondingPlayer, 'player');
  assert.equal(guestView.pendingChain?.attackerOwner, 'opponent');
  assert.equal(guestView.pendingChain?.chainLinks[0].owner, 'opponent');
});

test('Tactical Lethal Analyzer & Master AI detect exact lethal, use Millennium Power, detach Xyz, and play defensively in MP2', async () => {
  const { analyzeDuelTactics } = await import('./duelEngine');
  const { runAiStep } = await import('./aiBot');

  let state = makeDeterministicDuel(
    ['dragon_alexandrite', 'boeuf_combat', 'kuriboh', 'garde_celte', 'sangan', 'bebe_dragon'],
    ['boeuf_combat', 'elfe_mystique', 'genie_lampe', 'kuriboh', 'garde_celte', 'bebe_dragon']
  );

  // Put 2 attackers on player board (2000 + 1700 = 3700) vs 1 opponent blocker (1400 ATK) and 2200 LP
  state.turn = 3;
  state.phase = 'MP1';
  state.players.opponent.lp = 2200;
  state.players.player.monsters[0] = {
    instanceId: 'p1',
    cardId: 'dragon_alexandrite',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.player.monsters[1] = {
    instanceId: 'p2',
    cardId: 'boeuf_combat',
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };
  state.players.opponent.monsters[0] = {
    instanceId: 'o1',
    cardId: 'garde_celte', // 1400 ATK
    position: 'ATK',
    faceDown: false,
    hasAttacked: false,
    attacksRemaining: 1,
    summonedThisTurn: false,
    changedPositionThisTurn: false,
    atkBonus: 0,
    defBonus: 0,
    equippedCardIds: [],
  };

  // Optimal order: Boeuf (1700) clears Garde Celte (1400) for 300 dmg + Alexandrite (2000) hits direct -> 2300 >= 2200 LP!
  const tactics = analyzeDuelTactics(state, 'player');
  assert.equal(tactics.canWinThisTurn, true);
  assert.equal(tactics.maxPotentialDamage, 2300);

  // Test AI Millennium Power activation when opponent has 100% gauge
  state.activePlayer = 'opponent';
  state.phase = 'MP1';
  state.players.opponent.millenniumGauge = 100;
  state.players.opponent.millenniumUsedThisTurn = false;
  const aiRes = runAiStep(state);
  assert.equal(aiRes.state.players.opponent.millenniumGauge, 0, 'AI must spend 100% Millennium Gauge');
});

test('Expanded Story Chapters 6-7, Puzzles 4-5 (solvable in 1 turn!), 5 Gauntlet Floors, and Achievements unlock & claim cleanly', async () => {
  const { STORY_NODES, DUEL_PUZZLES, GAUNTLET_FLOORS } = await import('./storyData');
  const { ACHIEVEMENT_DEFS, claimAchievement, recordDuelOutcome } = await import('./economy');
  const { activateMillenniumPower } = await import('./duelEngine');

  assert.equal(STORY_NODES.length, 7);
  assert.ok(STORY_NODES.some((n) => n.id === 'story_marik'));
  assert.ok(STORY_NODES.some((n) => n.id === 'story_bakura'));
  assert.equal(DUEL_PUZZLES.length, 5);
  assert.equal(GAUNTLET_FLOORS.length, 5);

  // Verify Puzzle 4 (Xyz Utopia + Detach x2 -> 3700 ATK vs 3000 ATK = 700 DMG >= 700 LP) is 100% solvable in 1 turn!
  const pz4 = DUEL_PUZZLES.find((p) => p.id === 'puzzle_xyz_utopia')!;
  let st4 = pz4.buildState('Testeur', 'kaibacorp_cyan');
  const alex4 = st4.players.player.hand.find((c) => c.cardId === 'dragon_alexandrite')!;
  st4 = summonMonster(st4, 'player', alex4.instanceId, 'ATK', false);
  const utopiaOpt4 = getAvailableExtraSummons(st4, 'player').find(
    (o) => o.card.id === 'numero_39_utopie'
  )!;
  assert.ok(utopiaOpt4);
  st4 = specialSummonFromExtraDeck(st4, 'player', utopiaOpt4.extraInstance.instanceId);
  const utopiaSlot4 = st4.players.player.monsters.findIndex((m) => m?.cardId === 'numero_39_utopie');
  st4 = detachXyzMaterial(st4, 'player', utopiaSlot4);
  st4 = detachXyzMaterial(st4, 'player', utopiaSlot4);
  st4 = advancePhase(st4); // BP
  st4 = declareAttack(st4, 'player', utopiaSlot4, 2);
  assert.equal(st4.winner, 'player', 'Puzzle 4 must be solvable in 1 turn');

  // Verify Puzzle 5 (Polymerization Blue-Eyes Ultimate + Solid-Vision Overdrive Piercing -> 3100 + 5100 >= 7500 LP)!
  const pz5 = DUEL_PUZZLES.find((p) => p.id === 'puzzle_millennium_fusion')!;
  let st5 = pz5.buildState('Testeur', 'pharaoh_sanctuary');
  const poly5 = st5.players.player.hand.find((c) => c.cardId === 'polymerisation')!;
  st5 = playSpellOrTrap(st5, 'player', poly5.instanceId, false);
  st5 = activateMillenniumPower(st5, 'player', 'SOLID_VISION_OVERDRIVE');
  const ultSlot5 = st5.players.player.monsters.findIndex(
    (m) => m?.cardId === 'dragon_ultime_yeux_bleus'
  );
  assert.notEqual(ultSlot5, -1);
  st5 = advancePhase(st5); // BP
  st5 = declareAttack(st5, 'player', ultSlot5, 2); // 5100 vs 2000 DEF -> 3100 piercing
  st5 = declareAttack(st5, 'player', ultSlot5, 'DIRECT'); // 5100 direct -> lethal!
  assert.equal(st5.winner, 'player', 'Puzzle 5 must be solvable in 1 turn via Millennium Overdrive Piercing');

  // Achievements & Win Streak tracking
  let profile = createInitialProfile();
  assert.ok(ACHIEVEMENT_DEFS.length >= 8);
  profile = recordDuelOutcome(profile, true, { rewardGems: 130, duelState: st5, gauntletFloorCleared: 5 });
  assert.equal(profile.winStreak, 1);
  assert.equal(profile.bestGauntletFloor, 5);
  assert.ok(profile.achievementsUnlocked?.includes('ach_first_victory'));
  assert.ok(profile.achievementsUnlocked?.includes('ach_gauntlet_climber'));
  assert.ok(profile.achievementsUnlocked?.includes('ach_millennium_power'));

  const gemsBeforeClaim = profile.gems;
  profile = claimAchievement(profile, 'ach_first_victory');
  assert.ok(profile.achievementsClaimed?.includes('ach_first_victory'));
  assert.ok(profile.gems > gemsBeforeClaim);
});

test('27. AAAAA Audio Studio: mastering presets, 6-arena acoustic IR profiles, dynamic impact ducking & Extra Deck summon plans', async () => {
  const {
    AUDIO_MASTERING_PRESETS,
    getAudioMasteringPreset,
    getArenaAcousticProfile,
    computeImpactDuckingEnvelope,
    computeExtraSummonAudioPlan,
  } = await import('./combatAudioLogic');

  // 1. Studio mastering presets cover all 3 profiles with distinct sonic signatures
  const presetIds = Object.keys(AUDIO_MASTERING_PRESETS);
  assert.deepEqual(presetIds.sort(), ['cinema_warm', 'headphone_3d', 'imax_stadium']);
  const imax = getAudioMasteringPreset('imax_stadium');
  const warm = getAudioMasteringPreset('cinema_warm');
  const h3d = getAudioMasteringPreset('headphone_3d');
  assert.ok(imax.subBassGainDb > h3d.subBassGainDb, 'IMAX should deliver deeper sub-bass punch than Headphone 3D');
  assert.ok(h3d.stereoWidthScale > imax.stereoWidthScale, 'Headphone 3D should widen stereo stage');
  assert.ok(warm.saturationDrive > imax.saturationDrive, 'Cinema Warm should apply richer analog warmth');

  // 2. All 6 arena skins map to unique acoustic convolution hall profiles
  const arenaSkins = [
    'pharaoh_sanctuary',
    'kaibacorp_cyan',
    'shadow_realm_void',
    'battle_city_crimson',
    'cyber_dome',
    'nordic_frost',
  ];
  const profiles = arenaSkins.map((id) => getArenaAcousticProfile(id));
  const labels = new Set(profiles.map((p) => p.label));
  assert.equal(labels.size, 6, 'Every arena universe must have its own distinct acoustic hall');
  const shadowProfile = getArenaAcousticProfile('shadow_realm_void');
  const kaibaProfile = getArenaAcousticProfile('kaibacorp_cyan');
  const frostProfile = getArenaAcousticProfile('nordic_frost');
  assert.ok(shadowProfile.decaySec > kaibaProfile.decaySec, 'Shadow Abyss must have longer decay than open KaibaCorp Stadium');
  assert.ok(frostProfile.highCutHz > shadowProfile.highCutHz, 'Frost Cathedral must preserve brighter crystalline highs than Shadow Abyss');

  // 3. Dynamic BGM sidechain impact ducking deepens monotonically from normal -> boss -> god -> lethal
  const dNormal = computeImpactDuckingEnvelope('normal');
  const dBoss = computeImpactDuckingEnvelope('boss');
  const dGod = computeImpactDuckingEnvelope('god');
  const dLethal = computeImpactDuckingEnvelope('lethal');
  assert.ok(
    dNormal.duckScale > dBoss.duckScale &&
      dBoss.duckScale > dGod.duckScale &&
      dGod.duckScale > dLethal.duckScale,
    'Impact ducking must duck BGM deeper as impact severity escalates'
  );
  assert.ok(dLethal.holdMs > dBoss.holdMs && dLethal.releaseMs > dBoss.releaseMs);

  // 4. All 5 Extra Deck summon categories produce distinct multi-layer choreographies
  const categories = ['FUSION', 'SYNCHRO', 'XYZ', 'LINK', 'RITUAL'] as const;
  const plans = categories.map((cat) => computeExtraSummonAudioPlan(cat));
  const sigLabels = new Set(plans.map((p) => p.signatureLabel));
  assert.equal(sigLabels.size, 5, 'Each Extra Deck mechanic needs a unique French audio signature');
  for (const plan of plans) {
    assert.ok(plan.layers.length >= 3, `${plan.category} summon must combine at least 3 acoustic layers`);
    assert.equal(plan.duckSeverity, 'boss');
  }
});

test('AAAAA 3D Sculptures & PBR Materials: tapered organic tubes, 6 PBR surface profiles, 2-stage wings, and zero duplicate tails/capes', async () => {
  const THREE = await import('three');
  const {
    createTaperedTubeGeometry,
    createSculptedFeatherGeometry,
    createBeveledPlateGeometry,
    getPbrSurfaceProfile,
    HOLO_RENDER_MODES,
  } = await import('./holoMaterials3D');
  const { buildBespoke3DHologramSculpture, getHoloSculptBlueprint } = await import(
    './holoSculptures3D'
  );
  const { getCard } = await import('./cardDatabase');

  // 1. Tapered organic tube geometry produces valid finite vertices & narrows from start to end
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 2, 0),
  ]);
  const tube = createTaperedTubeGeometry(curve, 12, 0.3, 0.04, 10, {
    dorsalRidge: 0.2,
    capEnds: true,
  });
  const pos = tube.getAttribute('position');
  const norm = tube.getAttribute('normal');
  assert.ok(pos.count > 120, 'Tapered tube should contain full tubular rings');
  assert.equal(pos.count, norm.count, 'Every vertex must have a computed normal');
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
  }
  const startR = Math.hypot(pos.getX(0), pos.getZ(0));
  const endRingIdx = 12 * 11;
  const endR = Math.hypot(pos.getX(endRingIdx), pos.getZ(endRingIdx));
  assert.ok(startR > endR * 3, `Tapered tube must narrow sharply from start (${startR}) to end (${endR})`);
  tube.dispose();

  const feather = createSculptedFeatherGeometry(0.6, 0.14);
  assert.ok(feather.getAttribute('position').count > 16);
  feather.dispose();

  const plate = createBeveledPlateGeometry(
    [
      [-0.2, 0],
      [0.2, 0],
      [0.15, 0.4],
      [-0.15, 0.4],
    ],
    0.05,
    0.012
  );
  assert.ok(plate.getAttribute('position').count > 24);
  plate.dispose();

  // 2. All 6 PBR surface profiles & 3 Studio render modes are distinct
  const kinds = ['scales', 'armor', 'fur', 'runeCloth', 'crystal', 'pharaohGold'] as const;
  const profiles = kinds.map((k) => getPbrSurfaceProfile(k));
  assert.ok(profiles[5].anisotropy > 0.3, 'Pharaoh Gold must have brushed metallic anisotropy');
  assert.ok(profiles[0].iridescence > 0.35, 'Dragon scales must have PBR iridescence');
  assert.ok(profiles[2].sheen > 0.5, 'Fur must have soft PBR sheen');
  assert.equal(Object.values(HOLO_RENDER_MODES).length, 3);

  // 3. Winged bosses & fiends populate true 2-stage articulated wings (inner + outer)
  const wingedIds = [
    'dragon_blanc_yeux_bleus',
    'slifer_dragon_ciel',
    'obelisk_tourmenteur',
    'dragon_aile_ra',
    'crane_invoque',
  ];
  for (const id of wingedIds) {
    const card = getCard(id);
    const bp = getHoloSculptBlueprint(card);
    const parts = buildBespoke3DHologramSculpture(card, bp, 1.0, false, 2, 0);
    assert.ok(parts.leftWing && parts.rightWing, `${id} must have inner wings`);
    assert.ok(
      parts.leftWingOuter && parts.rightWingOuter,
      `${id} must have true 2-stage outer wing groups`
    );
    assert.ok(parts.energyCoreMesh, `${id} must have an integrated energy core`);
  }

  // 4. Zero duplicate tails/capes on Blue-Eyes, Dark Magician, Paladin, and Slifer
  const dmCard = getCard('magicien_sombre');
  const dmParts = buildBespoke3DHologramSculpture(dmCard, getHoloSculptBlueprint(dmCard), 1.0, false, 2, 0);
  assert.ok(dmParts.capeSegments && dmParts.capeSegments.length === 4, 'Dark Magician must have 4-segment articulated cape');
  assert.equal(dmParts.tailOrCape, undefined, 'Dark Magician must NOT have a duplicate static cape');

  const bewdCard = getCard('dragon_blanc_yeux_bleus');
  const bewdParts = buildBespoke3DHologramSculpture(bewdCard, getHoloSculptBlueprint(bewdCard), 1.0, false, 2, 0);
  assert.ok(bewdParts.tailSegments && bewdParts.tailSegments.length === 5, 'Blue-Eyes must have a single 5-segment articulated tail');
  assert.equal(bewdParts.tailOrCape, undefined, 'Blue-Eyes must NOT have a duplicate tail');
});



