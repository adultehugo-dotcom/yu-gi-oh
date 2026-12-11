import { getCard } from './cardDatabase';
import {
  activateMillenniumPower,
  advancePhase,
  analyzeDuelTactics,
  canActivateMillenniumPower,
  canFusionSummon,
  canNormalSummonCard,
  canRitualSummon,
  declareAttack,
  detachXyzMaterial,
  endTurn,
  getAvailableExtraSummons,
  getEffectiveStats,
  playSpellOrTrap,
  specialSummonFromExtraDeck,
  summonMonster,
  toggleMonsterPosition,
} from './duelEngine';
import { DuelState } from './types';

function getStrongestOpponentThreat(state: DuelState): number {
  let maxAtk = 0;
  for (const m of state.players.player.monsters) {
    if (!m) continue;
    const stats = getEffectiveStats(m, state, 'player');
    maxAtk = Math.max(maxAtk, m.faceDown ? 1500 : stats.atk);
  }
  return maxAtk;
}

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
    const aiBoardCount = ai.monsters.filter((m) => m !== null).length;
    const playerBoardCount = player.monsters.filter((m) => m !== null).length;
    const playerBackrowCount =
      player.spellTraps.filter((s) => s !== null).length + (player.fieldSpell ? 1 : 0);
    const maxPlayerThreat = getStrongestOpponentThreat(state);

    // 0. Millennium Power activation when gauge reaches 100%!
    if ((ai.millenniumGauge ?? 0) >= 100 && !ai.millenniumUsedThisTurn) {
      const faceUpAllies = ai.monsters.filter((m) => m !== null && !m.faceDown).length;
      if (
        faceUpAllies >= 2 &&
        canActivateMillenniumPower(state, 'opponent', 'SOLID_VISION_OVERDRIVE').allowed
      ) {
        const next = activateMillenniumPower(state, 'opponent', 'SOLID_VISION_OVERDRIVE');
        if (next !== state) return { state: next, done: false };
      }
      if (canActivateMillenniumPower(state, 'opponent', 'DESTINY_DRAW').allowed) {
        const next = activateMillenniumPower(state, 'opponent', 'DESTINY_DRAW');
        if (next !== state) return { state: next, done: false };
      }
    }

    // 1. Play high-value Spells first (Draw, Burn lethal, Board wipe, Backrow clear, Field, Heal, Buff, Reborn, Fusion, Ritual, Swords)
    for (const inst of ai.hand) {
      const card = getCard(inst.cardId);
      if (card.category !== 'SPELL') continue;

      if (card.effectType === 'DRAW_TWO' || card.effectType === 'DRAW_CARDS') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'BURN_DAMAGE') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'HEAL_LP' && ai.lp <= 6800) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.spellSubType === 'TERRAIN' && !ai.fieldSpell) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'DESTROY_OPP_MONSTERS' && playerBoardCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'DESTROY_ONE_OPP_MONSTER' && playerBoardCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (
        card.effectType === 'DESTROY_ALL_MONSTERS' &&
        playerBoardCount > 0 &&
        (aiBoardCount === 0 || playerBoardCount > aiBoardCount)
      ) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.effectType === 'DESTROY_BACKROW' && playerBackrowCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (
        (card.effectType === 'SWORDS_REVEALING' || card.effectType === 'SWORDS_FREEZE') &&
        playerBoardCount > 0 &&
        player.swordsTurnsRemaining === 0
      ) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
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
      if (card.effectType === 'DESTROY_SPELL_TRAP' && playerBackrowCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
    }

    // 2. Normal / Tribute Summon strongest playable monster (with tactical ATK vs DEF awareness)
    if (!ai.normalSummonUsed) {
      const summonable = ai.hand
        .filter((inst) => canNormalSummonCard(state, 'opponent', inst.instanceId).allowed)
        .map((inst) => {
          const card = getCard(inst.cardId);
          const check = canNormalSummonCard(state, 'opponent', inst.instanceId);
          const value =
            (card.atk ?? 0) +
            (card.isEgyptianGod ? 1400 : 0) +
            (card.effectType === 'ON_SUMMON_DRAW' || card.effectType === 'ON_SUMMON_BUFF' ? 400 : 0) -
            check.requiredTributes * 250;
          return { inst, card, value };
        })
        .sort((a, b) => b.value - a.value);

      if (summonable.length > 0) {
        const pick = summonable[0];
        const cardAtk = pick.card.atk ?? 0;
        const cardDef = pick.card.def ?? 0;
        const preferDef =
          cardDef > cardAtk + 400 ||
          pick.card.effectType === 'FLIP_DESTROY' ||
          pick.card.effectType === 'FLIP_BOUNCE' ||
          (maxPlayerThreat > cardAtk && cardDef >= maxPlayerThreat && cardDef > cardAtk);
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

    // 3. Try Extra Deck Special Summon (Synchro / Xyz / Link) if it upgrades board power or clears field
    const extraOptions = getAvailableExtraSummons(state, 'opponent');
    if (extraOptions.length > 0) {
      extraOptions.sort((a, b) => {
        const aScore =
          (a.card.atk ?? 0) +
          (a.card.effectType === 'ON_SUMMON_DESTROY_ALL' && playerBoardCount >= 2 ? 1500 : 0);
        const bScore =
          (b.card.atk ?? 0) +
          (b.card.effectType === 'ON_SUMMON_DESTROY_ALL' && playerBoardCount >= 2 ? 1500 : 0);
        return bScore - aScore;
      });
      const best = extraOptions[0];
      if (
        (best.card.atk ?? 0) >= 2000 ||
        (best.card.effectType === 'ON_SUMMON_DESTROY_ALL' && playerBoardCount >= 2)
      ) {
        const next = specialSummonFromExtraDeck(state, 'opponent', best.extraInstance.instanceId);
        if (next !== state) return { state: next, done: false };
      }
    }

    // 4. Detach Xyz material when it unlocks a combat win, heals low LP, or pushes lethal!
    for (let i = 0; i < 5; i++) {
      const m = ai.monsters[i];
      if (!m || m.faceDown || !m.xyzMaterials || m.xyzMaterials.length === 0) continue;
      const stats = getEffectiveStats(m, state, 'opponent');
      const needsBoost =
        ai.lp <= 5500 ||
        (maxPlayerThreat > 0 && stats.atk <= maxPlayerThreat && stats.atk + 600 > maxPlayerThreat) ||
        (playerBoardCount === 0 && stats.atk + 600 >= player.lp);
      if (needsBoost) {
        const next = detachXyzMaterial(state, 'opponent', i);
        if (next !== state) return { state: next, done: false };
      }
    }

    // 5. Flip face-down FLIP monsters when opponent has targets, or switch high-ATK DEF monsters to ATK when safe
    for (let i = 0; i < 5; i++) {
      const m = ai.monsters[i];
      if (!m || m.summonedThisTurn || m.changedPositionThisTurn) continue;
      const card = getCard(m.cardId);
      if (m.faceDown) {
        if (
          (card.effectType === 'FLIP_DESTROY' || card.effectType === 'FLIP_BOUNCE') &&
          playerBoardCount > 0
        ) {
          return { state: toggleMonsterPosition(state, 'opponent', i), done: false };
        }
      } else if (m.position === 'DEF') {
        const stats = getEffectiveStats(m, state, 'opponent');
        if (stats.atk >= 1800 && stats.atk > maxPlayerThreat) {
          return { state: toggleMonsterPosition(state, 'opponent', i), done: false };
        }
      }
    }

    // 6. Buff Spells, Equip Spells & Set Traps
    for (const inst of ai.hand) {
      const card = getCard(inst.cardId);
      if (card.effectType === 'BUFF_ALL_OWN' && aiBoardCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.spellSubType === 'ÉQUIPEMENT' && aiBoardCount > 0) {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, false);
        if (next !== state) return { state: next, done: false };
      }
      if (card.category === 'TRAP') {
        const next = playSpellOrTrap(state, 'opponent', inst.instanceId, true);
        if (next !== state) return { state: next, done: false };
      }
    }

    // Move to Battle Phase if AI has an attacker that can deal damage or clear a monster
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
      )
      .map((x) => ({
        ...x,
        atk: getEffectiveStats(x.m!, state, 'opponent').atk,
        piercing:
          getCard(x.m!.cardId).effectType === 'PIERCING' ||
          getCard(x.m!.cardId).effectType === 'GOD_RA' ||
          (ai.overdriveTurnsRemaining ?? 0) > 0,
      }));

    if (attackers.length === 0) {
      return { state: advancePhase(state), done: false }; // Move to MP2 to switch vulnerable monsters to DEF
    }

    const playerMonsters = player.monsters
      .map((m, idx) => ({ m, idx }))
      .filter((x) => x.m !== null);

    // No blockers -> attack directly starting with strongest attacker for maximum impact / lethal finish!
    if (playerMonsters.length === 0) {
      const sorted = [...attackers].sort((a, b) => b.atk - a.atk);
      return {
        state: declareAttack(state, 'opponent', sorted[0].idx, 'DIRECT'),
        done: false,
      };
    }

    // Optimal combat ordering: use the SMALLEST attacker capable of cleanly destroying a blocker first
    // so the BIGGEST monsters remain free for direct LP attacks!
    const tactics = analyzeDuelTactics(state, 'opponent');
    const orderedAttackers = [...attackers].sort((a, b) => a.atk - b.atk);

    for (const att of orderedAttackers) {
      let bestTargetIdx = -1;
      let bestScore = -1;

      for (const pm of playerMonsters) {
        const pmStats = getEffectiveStats(pm.m!, state, 'player');
        if (pm.m!.faceDown) {
          // Attack face-down monsters if reasonably strong (or lethal push)
          if ((att.atk >= 1500 || tactics.canWinThisTurn) && 520 > bestScore) {
            bestScore = 520;
            bestTargetIdx = pm.idx;
          }
        } else if (pm.m!.position === 'ATK' && att.atk > pmStats.atk) {
          // Prefer eliminating the highest-ATK threat this attacker can defeat
          const dmg = att.atk - pmStats.atk;
          const score = 1200 + pmStats.atk + dmg * 0.5 + (dmg >= player.lp ? 10000 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestTargetIdx = pm.idx;
          }
        } else if (pm.m!.position === 'DEF' && att.atk > pmStats.def) {
          const pierceBonus = att.piercing ? (att.atk - pmStats.def) * 1.2 : 0;
          const score = 820 + pmStats.def * 0.25 + pierceBonus;
          if (score > bestScore) {
            bestScore = score;
            bestTargetIdx = pm.idx;
          }
        } else if (
          pm.m!.position === 'ATK' &&
          att.atk === pmStats.atk &&
          pmStats.atk >= 2400 &&
          attackers.length > 1
        ) {
          // Tactical crash trade into a huge boss if AI has follow-up attackers!
          const score = 400 + pmStats.atk * 0.2;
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

    // Move to MP2 to defensively reposition vulnerable ATK monsters
    return { state: advancePhase(state), done: false };
  }

  if (state.phase === 'MP2') {
    const maxPlayerThreat = getStrongestOpponentThreat(state);
    // Switch vulnerable ATK monsters that didn't attack into DEF if their DEF is meaningfully better
    for (let i = 0; i < 5; i++) {
      const m = ai.monsters[i];
      if (!m || m.faceDown || m.position !== 'ATK' || m.summonedThisTurn || m.changedPositionThisTurn) {
        continue;
      }
      const stats = getEffectiveStats(m, state, 'opponent');
      if (maxPlayerThreat > stats.atk && stats.def > stats.atk) {
        return { state: toggleMonsterPosition(state, 'opponent', i), done: false };
      }
    }
    return { state: endTurn(state), done: true };
  }

  return { state: endTurn(state), done: true };
}
