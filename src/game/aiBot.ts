import { getCard } from './cardDatabase';
import {
  advancePhase,
  canFusionSummon,
  canNormalSummonCard,
  canRitualSummon,
  declareAttack,
  endTurn,
  getAvailableExtraSummons,
  getEffectiveStats,
  playSpellOrTrap,
  specialSummonFromExtraDeck,
  summonMonster,
  toggleMonsterPosition,
} from './duelEngine';
import { DuelState } from './types';

export function runAiStep(state: DuelState): { state: DuelState; done: boolean } {
  // Pause AI completely while player responds to an Interactive Chain Link!
  if (state.winner || state.activePlayer !== 'opponent' || state.pendingChain) {
    return { state, done: true };
  }

  const ai = state.players.opponent;
  const player = state.players.player;

  if (state.phase === 'DP' || state.phase === 'SP') {
    return { state: advancePhase(state), done: false };
  }

  if (state.phase === 'MP1') {
    // 1. Play high-value Spells first (Pot of Greed, Field, Raigeki, Reborn, Fusion, Ritual, Swords)
    for (const inst of ai.hand) {
      const card = getCard(inst.cardId);
      if (card.category !== 'SPELL') continue;

      if (card.effectType === 'DRAW_TWO') {
        return { state: playSpellOrTrap(state, 'opponent', inst.instanceId, false), done: false };
      }
      if (card.spellSubType === 'TERRAIN' && !ai.fieldSpell) {
        return { state: playSpellOrTrap(state, 'opponent', inst.instanceId, false), done: false };
      }
      if (card.effectType === 'DESTROY_OPP_MONSTERS' && player.monsters.some((m) => m !== null)) {
        return { state: playSpellOrTrap(state, 'opponent', inst.instanceId, false), done: false };
      }
      if (card.effectType === 'SWORDS_REVEALING' && player.monsters.some((m) => m !== null) && player.swordsTurnsRemaining === 0) {
        return { state: playSpellOrTrap(state, 'opponent', inst.instanceId, false), done: false };
      }
      if (card.effectType === 'REVIVE_MONSTER') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'FUSION_SUMMON' && canFusionSummon(state, 'opponent')) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'RITUAL_SUMMON' && canRitualSummon(state, 'opponent', card.id).allowed) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'DESTROY_SPELL_TRAP') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
    }

    // 2. Normal / Tribute Summon strongest playable monster
    if (!ai.normalSummonUsed) {
      const summonable = ai.hand
        .filter((inst) => canNormalSummonCard(state, 'opponent', inst.instanceId).allowed)
        .map((inst) => ({ inst, card: getCard(inst.cardId) }))
        .sort((a, b) => (b.card.atk ?? 0) - (a.card.atk ?? 0));

      if (summonable.length > 0) {
        const pick = summonable[0];
        const preferDef =
          (pick.card.def ?? 0) > (pick.card.atk ?? 0) + 400 ||
          pick.card.effectType === 'FLIP_DESTROY' ||
          pick.card.effectType === 'FLIP_BOUNCE';
        const next = summonMonster(
          state,
          'opponent',
          pick.inst.instanceId,
          preferDef ? 'DEF' : 'ATK',
          preferDef
        );
        if (next !== state) return { state: next, done: false };
      }
    }

    // 3. Try Extra Deck Special Summon (Synchro / Xyz / Link) if stronger than materials
    const extraOptions = getAvailableExtraSummons(state, 'opponent');
    if (extraOptions.length > 0) {
      extraOptions.sort((a, b) => (b.card.atk ?? 0) - (a.card.atk ?? 0));
      const best = extraOptions[0];
      if ((best.card.atk ?? 0) >= 2000) {
        const next = specialSummonFromExtraDeck(state, 'opponent', best.extraInstance.instanceId);
        if (next !== state) return { state: next, done: false };
      }
    }

    // 4. Flip face-down monsters if safe
    for (let i = 0; i < 5; i++) {
      const m = ai.monsters[i];
      if (m && m.faceDown && !m.summonedThisTurn && !m.changedPositionThisTurn) {
        const card = getCard(m.cardId);
        if (
          (card.effectType === 'FLIP_DESTROY' || card.effectType === 'FLIP_BOUNCE') &&
          player.monsters.some((pm) => pm !== null)
        ) {
          return { state: toggleMonsterPosition(state, 'opponent', i), done: false };
        }
      }
    }

    // 5. Equip Spells & Set Traps
    for (const inst of ai.hand) {
      const card = getCard(inst.cardId);
      if (card.spellSubType === 'ÉQUIPEMENT') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.category === 'TRAP') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, true);
        if (next !== state) return { state: next, done: false };
      }
    }

    // Move to Battle Phase if AI has an attacker and isn't blocked by Swords
    const hasAttacker = ai.monsters.some(
      (m) => m && !m.faceDown && m.position === 'ATK' && m.attacksRemaining > 0
    );
    if (hasAttacker && state.turn > 1 && ai.swordsTurnsRemaining === 0) {
      return { state: advancePhase(state), done: false };
    }
    return { state: endTurn(state), done: true };
  }

  if (state.phase === 'BP') {
    const attackers = ai.monsters
      .map((m, idx) => ({ m, idx }))
      .filter(
        (x) =>
          x.m !== null &&
          !x.m.faceDown &&
          x.m.position === 'ATK' &&
          x.m.attacksRemaining > 0
      );

    if (attackers.length === 0) {
      return { state: endTurn(state), done: true };
    }

    const playerMonsters = player.monsters
      .map((m, idx) => ({ m, idx }))
      .filter((x) => x.m !== null);

    if (playerMonsters.length === 0) {
      const chosen = attackers[0];
      return {
        state: declareAttack(state, 'opponent', chosen.idx, 'DIRECT'),
        done: false,
      };
    }

    for (const att of attackers) {
      const attAtk = getEffectiveStats(att.m!, state, 'opponent').atk;
      let bestTargetIdx = -1;
      let bestScore = -1;
      for (const pm of playerMonsters) {
        const pmStats = getEffectiveStats(pm.m!, state, 'player');
        if (pm.m!.faceDown) {
          if (attAtk >= 1600 && 500 > bestScore) {
            bestScore = 500;
            bestTargetIdx = pm.idx;
          }
        } else if (pm.m!.position === 'ATK' && attAtk > pmStats.atk) {
          const score = 1000 + (attAtk - pmStats.atk);
          if (score > bestScore) {
            bestScore = score;
            bestTargetIdx = pm.idx;
          }
        } else if (pm.m!.position === 'DEF' && attAtk > pmStats.def) {
          const score = 750;
          if (score > bestScore) {
            bestScore = score;
            bestTargetIdx = pm.idx;
          }
        }
      }
      if (bestTargetIdx !== -1) {
        return {
          state: declareAttack(state, 'opponent', att.idx, bestTargetIdx),
          done: false,
        };
      }
    }

    return { state: endTurn(state), done: true };
  }

  return { state: endTurn(state), done: true };
}
