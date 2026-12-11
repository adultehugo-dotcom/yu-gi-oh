import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  Flame,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ALL_CARDS, getCard } from '../game/cardDatabase';
import { runAiStep } from '../game/aiBot';
import {
  activateMillenniumPower,
  advancePhase,
  analyzeDuelTactics,
  canActivateMillenniumPower,
  canNormalSummonCard,
  computeBattlePreview,
  declareAttack,
  detachXyzMaterial,
  endTurn,
  getActiveResonanceAttribute,
  getAvailableExtraSummons,
  getEffectiveStats,
  getFieldMonsterActionability,
  getHandCardPlayability,
  getPhaseObjectiveGuide,
  playSpellOrTrap,
  resolveChainResponse,
  specialSummonFromExtraDeck,
  summonMonster,
  toggleMonsterPosition,
} from '../game/duelEngine';
import {
  computeMobPsychoCounterTickParams,
  EPIC_COMBAT_MUSIC_TRACKS,
  resolveBackgroundMusicMood,
  type EpicCombatTrackId,
} from '../game/combatAudioLogic';
import { ALL_UNIVERSE_ARENAS, ARENA_UNIVERSE_LABELS } from '../game/economy';
import { getArenaUniverseConfig } from '../game/arenaUniverses3D';
import { soundEngine } from '../game/soundEngine';
import {
  ArenaSkinId,
  CardDefinition,
  CompanionId,
  DuelPhase,
  DuelState,
  MillenniumPowerId,
  SleeveSkinId,
  UserSettings,
} from '../game/types';
import {
  ArenaCameraPreset,
  BoardDropKind,
  BoardDropZone,
  HoloArenaScene,
} from '../game/HoloArenaScene';
import {
  getHoloSculptBlueprint,
  HoloSculptBlueprint,
} from '../game/holoSculptures3D';
import {
  computeZoneStereoPan,
  planCombatAudioChoreography,
} from '../game/combatAudioLogic';
import { CardArtwork } from './CardArtwork';
import { CardHoverPreview } from './CardHoverPreview';
import { CardVisual } from './CardVisual';
import { HoloArenaCanvas } from './HoloArenaCanvas';
import vfxImpactHitsparksUrl from '../assets/images/vfx_impact_hitsparks_1796673700655.jpg';
import vfxEnergyWaveUrl from '../assets/images/vfx_energy_wave_1796673702928.jpg';

interface DuelArenaViewProps {
  initialState: DuelState;
  sleeve: SleeveSkinId;
  companion: CompanionId;
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  isFullscreenMode?: boolean;
  onToggleFullscreen?: () => void;
  puzzleHint?: string;
  isMultiplayer?: boolean;
  onMultiplayerAction?: (action: Record<string, unknown>) => void;
  externalState?: DuelState | null;
  onInspectHolo3D?: () => void;
  onSummonBoss?: () => void;
  onExit: (finalState: DuelState) => void;
}

const PHASE_LABELS: Record<DuelPhase, { short: string; full: string }> = {
  DP: { short: 'DP', full: 'DRAW PHASE' },
  SP: { short: 'SP', full: 'STANDBY PHASE' },
  MP1: { short: 'MP1', full: 'MAIN PHASE 1' },
  BP: { short: 'BP', full: 'BATTLE PHASE' },
  MP2: { short: 'MP2', full: 'MAIN PHASE 2' },
  EP: { short: 'EP', full: 'END PHASE' },
};

interface DragHandState {
  instanceId: string;
  cardId: string;
  x: number;
  y: number;
  startX: number;
  startY: number;
  isDragging: boolean;
}

interface DragAttackState {
  attackerSlotIdx: number;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
  hoverTarget: number | 'DIRECT' | null;
}

function useRollingNumber(target: number): number {
  const [displayed, setDisplayed] = useState(target);
  const displayedRef = useRef(target);

  useEffect(() => {
    if (displayedRef.current === target) return;
    const startVal = displayedRef.current;
    const diff = target - startVal;
    const steps = 12;
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      if (step >= steps) {
        displayedRef.current = target;
        setDisplayed(target);
        window.clearInterval(timer);
      } else {
        const nextVal = Math.round(startVal + (diff * step) / steps);
        displayedRef.current = nextVal;
        setDisplayed(nextVal);
        if (step % 3 === 0) soundEngine.playLpTick();
      }
    }, 34);
    return () => window.clearInterval(timer);
  }, [target]);

  return displayed;
}

/**
 * Fighting-game trailing damage drain bar: holds previous LP briefly (320ms)
 * before sliding down smoothly to reveal the exact chunk of damage taken.
 */
function useDelayedGhostLp(target: number): number {
  const [ghost, setGhost] = useState(target);
  useEffect(() => {
    if (target >= ghost) {
      setGhost(target);
      return;
    }
    const timer = window.setTimeout(() => setGhost(target), 340);
    return () => window.clearTimeout(timer);
  }, [target, ghost]);
  return ghost;
}

export function DuelArenaView({
  initialState,
  sleeve,
  companion,
  settings,
  onUpdateSettings,
  isFullscreenMode = false,
  onToggleFullscreen,
  puzzleHint,
  isMultiplayer = false,
  onMultiplayerAction,
  externalState,
  onInspectHolo3D,
  onSummonBoss,
  onExit,
}: DuelArenaViewProps) {
  const [duel, setDuel] = useState<DuelState>(initialState);
  const [selectedHandId, setSelectedHandId] = useState<string | null>(null);
  const [selectedAttackerIdx, setSelectedAttackerIdx] = useState<number | null>(null);
  const [inspectedCard, setInspectedCard] = useState<CardDefinition | null>(null);
  const [hoveredCard, setHoveredCard] = useState<CardDefinition | null>(null);
  const [showPhaseHelper, setShowPhaseHelper] = useState(true);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [showExtraModal, setShowExtraModal] = useState(false);
  const [graveyardModalSide, setGraveyardModalSide] = useState<'player' | 'opponent' | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  // Free 3D Orbit Camera & Double-Click 3D Hologram Inspection State
  const [inspectedHolo3D, setInspectedHolo3D] = useState<{
    owner: 'player' | 'opponent';
    zoneIndex: number;
    card: CardDefinition;
    blueprint: HoloSculptBlueprint;
  } | null>(null);
  const [isOrbitModified, setIsOrbitModified] = useState(false);
  const orbitDragRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({ active: false, lastX: 0, lastY: 0, moved: false });

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isMobile = Boolean(settings.mobileMode) || viewportWidth < 768;

  // Drop confirmation for Monster Drag & Drop onto a specific zone
  const [pendingDropSummon, setPendingDropSummon] = useState<{
    instanceId: string;
    cardId: string;
    zoneIndex: number;
  } | null>(null);

  // Camera Presets, Destiny Draw Picker, and Interactive Tribute Selector
  const [cameraPreset, setCameraPreset] = useState<ArenaCameraPreset>('TACTICAL');
  const [showDestinyDrawModal, setShowDestinyDrawModal] = useState(false);
  const [pendingTributeSummon, setPendingTributeSummon] = useState<{
    instanceId: string;
    cardId: string;
    position: 'ATK' | 'DEF';
    faceDown: boolean;
    requiredTributes: number;
    preferredZoneIndex?: number;
    selectedSlots: number[];
  } | null>(null);

  // Drag & Drop states
  const [dragHand, setDragHand] = useState<DragHandState | null>(null);
  const [dragAttack, setDragAttack] = useState<DragAttackState | null>(null);
  const [hoverDropZone, setHoverDropZone] = useState<BoardDropZone | null>(null);

  // Master Duel Full-Screen Turn Pop-Up (1.2s), Phase Banner, Ace Cut-In & Floating Damage Pop-Ups
  const [turnBanner, setTurnBanner] = useState<{
    key: number;
    turn: number;
    isPlayer: boolean;
    duelistName: string;
  } | null>(null);
  const [phaseBanner, setPhaseBanner] = useState<{ key: number; text: string; sub: string } | null>(
    null
  );
  const [aceCutIn, setAceCutIn] = useState<{ key: number; card: CardDefinition; label: string } | null>(
    null
  );
  const [floatingNumbers, setFloatingNumbers] = useState<
    Array<{ id: number; side: 'player' | 'opponent'; delta: number; label: string }>
  >([]);
  const [lpLossPopup, setLpLossPopup] = useState<{
    key: number;
    side: 'player' | 'opponent';
    duelistName: string;
    fromLp: number;
    toLp: number;
    delta: number;
    displayLp: number;
    progress01: number;
    isCritical: boolean;
    isLethal: boolean;
  } | null>(null);
  const lpLossRafRef = useRef<number | null>(null);
  const lpLossDismissTimerRef = useRef<number | null>(null);
  const [epicTrackId, setEpicTrackId] = useState<EpicCombatTrackId>(() =>
    soundEngine.getEpicCombatTrack()
  );
  const [impactFlash, setImpactFlash] = useState<{
    key: number;
    tone: 'gold' | 'crimson' | 'cyan';
    heavy: boolean;
  } | null>(null);
  const [hitCallout, setHitCallout] = useState<{
    key: number;
    title: string;
    sub: string;
    tone: 'gold' | 'crimson' | 'cyan';
  } | null>(null);

  // Diagonal Lightning Slash Transition (turn & phase changes) + Lethal Slow-Motion Finish Banner
  const [lightningSlash, setLightningSlash] = useState<{
    key: number;
    tone: 'gold' | 'cyan' | 'crimson';
  } | null>(null);
  const [lethalSlowMo, setLethalSlowMo] = useState<{
    key: number;
    winner: 'player' | 'opponent';
    sub: string;
  } | null>(null);

  // Hovered attack target slot for Pre-Combat Battle Preview & Luminous Targeting Arrow
  const [hoveredTargetSlot, setHoveredTargetSlot] = useState<number | 'DIRECT' | null>(null);

  // Mobile Touch Drag Posture ('ATK' = summon face-up ATK on drop, 'DEF' = set face-down DEF on drop)
  const [mobileDragPosture, setMobileDragPosture] = useState<'ATK' | 'DEF'>('ATK');

  // Multiplayer 90s chess-style turn clock
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(90);

  // Post-match replay step viewer
  const [replayStepIdx, setReplayStepIdx] = useState<number | null>(null);

  // Refs for 3D scene physical drag & attack targeting
  const arenaSceneRef = useRef<HoloArenaScene | null>(null);
  const lastHoverZoneKeyRef = useRef<string | null>(null);
  const playerMonsterRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null, null]);
  const playerStRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null, null]);
  const playerFieldRef = useRef<HTMLDivElement | null>(null);
  const oppMonsterRefs = useRef<(HTMLDivElement | null)[]>([null, null, null, null, null]);
  const directAttackRef = useRef<HTMLButtonElement | null>(null);

  const lastSoundEventRef = useRef<string | null>(null);
  const prevTurnKeyRef = useRef<string>('');
  const prevPhaseRef = useRef<string>('');
  const prevLpRef = useRef<{ player: number; opponent: number }>({
    player: initialState.players.player.lp,
    opponent: initialState.players.opponent.lp,
  });
  const prevMonsterCountRef = useRef<{ player: number; opponent: number }>({
    player: initialState.players.player.monsters.filter(Boolean).length,
    opponent: initialState.players.opponent.monsters.filter(Boolean).length,
  });
  const resultPlayedRef = useRef(false);

  // 3D Hologram Inspection Zoom & Free Camera Orbit helpers
  const triggerInspectHologram3D = (
    owner: 'player' | 'opponent',
    zoneIndex: number,
    cardId: string
  ) => {
    const card = getCard(cardId);
    const blueprint = getHoloSculptBlueprint(card);
    arenaSceneRef.current?.inspectHologramZone(owner, zoneIndex, cardId);
    soundEngine.playHoloHumZoom(zoneIndex);
    setInspectedHolo3D({ owner, zoneIndex, card, blueprint });
    setInspectedCard(card);
    setIsOrbitModified(true);
    onInspectHolo3D?.();
  };

  const clearInspectHologram3D = () => {
    arenaSceneRef.current?.clearInspectedHologram();
    soundEngine.playMechanicalClick(0.95);
    setInspectedHolo3D(null);
  };

  const resetCameraView3D = () => {
    arenaSceneRef.current?.resetCameraOrbit();
    soundEngine.playHoloHumZoom(2);
    setInspectedHolo3D(null);
    setIsOrbitModified(false);
  };

  // Sync multiplayer state
  useEffect(() => {
    if (isMultiplayer && externalState) {
      setDuel(externalState);
    }
  }, [isMultiplayer, externalState]);

  // Adaptive Duel Music lifecycle (100% web audio assets, zero AI speech)
  useEffect(() => {
    soundEngine.setMuted(!settings.sfxEnabled);
    soundEngine.setMusicEnabled(settings.musicEnabled);
  }, [settings.sfxEnabled, settings.musicEnabled]);

  useEffect(() => {
    soundEngine.startDuelMusic('player_turn');
    return () => {
      soundEngine.setCriticalLowLpState(false);
      soundEngine.startMenuMusic();
    };
  }, []);

  // Sync live 6-arena stereo convolution reverb acoustics with active 3D arena universe
  useEffect(() => {
    soundEngine.setArenaAcoustics(duel.arenaSkin);
  }, [duel.arenaSkin]);

  useEffect(() => {
    if (duel.winner) {
      soundEngine.setCriticalLowLpState(false);
      soundEngine.startMenuMusic();
      return;
    }
    const minLp = Math.min(duel.players.player.lp, duel.players.opponent.lp);
    soundEngine.setCriticalLowLpState(minLp > 0 && minLp < 1500);

    const fieldMonsterCards = [
      ...duel.players.player.monsters,
      ...duel.players.opponent.monsters,
    ].map((slot) => (slot ? getCard(slot.cardId) : undefined));

    const mood = resolveBackgroundMusicMood({
      inDuel: true,
      duelWinner: duel.winner,
      activePlayer: duel.activePlayer,
      phase: duel.phase,
      playerLp: duel.players.player.lp,
      opponentLp: duel.players.opponent.lp,
      fieldMonsterCards,
    });
    soundEngine.setMusicMood(mood);
  }, [
    duel.activePlayer,
    duel.phase,
    duel.players.player.lp,
    duel.players.opponent.lp,
    duel.players.player.monsters,
    duel.players.opponent.monsters,
    duel.winner,
  ]);

  // Master Duel Full-Screen Turn Pop-Up Banner (~1.2s visible)
  useEffect(() => {
    if (duel.winner) return;
    const turnKey = `${duel.turn}_${duel.activePlayer}`;
    if (prevTurnKeyRef.current === turnKey) return;
    prevTurnKeyRef.current = turnKey;

    const isPlayer = duel.activePlayer === 'player';
    setTurnBanner({
      key: Date.now(),
      turn: duel.turn,
      isPlayer,
      duelistName: isPlayer ? duel.players.player.name : duel.players.opponent.name,
    });
    setLightningSlash({
      key: Date.now(),
      tone: isPlayer ? 'cyan' : 'crimson',
    });
    soundEngine.playTurnBanner(isPlayer);
    soundEngine.playPhaseLightningSlash();
  }, [duel.turn, duel.activePlayer, duel.winner, duel.players.player.name, duel.players.opponent.name]);

  // StrictMode-safe auto-dismiss for Turn Pop-Up Banner
  useEffect(() => {
    if (!turnBanner) return;
    const t = window.setTimeout(() => setTurnBanner(null), 1350);
    return () => window.clearTimeout(t);
  }, [turnBanner?.key]);

  // StrictMode-safe auto-dismiss for Lightning Slash & Lethal Slow-Mo
  useEffect(() => {
    if (!lightningSlash) return;
    const t = window.setTimeout(() => setLightningSlash(null), 640);
    return () => window.clearTimeout(t);
  }, [lightningSlash?.key]);

  useEffect(() => {
    if (!lethalSlowMo) return;
    const t = window.setTimeout(() => setLethalSlowMo(null), 1280);
    return () => window.clearTimeout(t);
  }, [lethalSlowMo?.key]);

  // StrictMode-safe auto-dismiss for Fighting-Game Impact Flash & Hit Callout
  useEffect(() => {
    if (!impactFlash) return;
    const t = window.setTimeout(() => setImpactFlash(null), 540);
    return () => window.clearTimeout(t);
  }, [impactFlash?.key]);

  useEffect(() => {
    if (!hitCallout) return;
    const t = window.setTimeout(() => setHitCallout(null), 940);
    return () => window.clearTimeout(t);
  }, [hitCallout?.key]);

  // Phase banner trigger (for phase transitions within the same turn)
  useEffect(() => {
    const keyStr = `${duel.turn}_${duel.activePlayer}_${duel.phase}`;
    if (prevPhaseRef.current === keyStr) return;
    const prevTurnPart = prevPhaseRef.current.split('_').slice(0, 2).join('_');
    const currTurnPart = `${duel.turn}_${duel.activePlayer}`;
    prevPhaseRef.current = keyStr;

    // Avoid overlapping with the 1.2s full-screen Turn Pop-Up on fresh turn start
    if (prevTurnPart !== currTurnPart) return;

    const info = PHASE_LABELS[duel.phase];
    const ownerName = duel.activePlayer === 'player' ? 'VOTRE TOUR' : duel.players.opponent.name.toUpperCase();
    setPhaseBanner({
      key: Date.now(),
      text: info.full,
      sub: `TOUR ${duel.turn} · ${ownerName}`,
    });
    setLightningSlash({
      key: Date.now(),
      tone: duel.phase === 'BP' ? 'crimson' : 'gold',
    });
    soundEngine.playPhaseLightningSlash();
    if (duel.phase === 'BP') {
      soundEngine.playTurnBanner(duel.activePlayer === 'player');
    }
  }, [duel.turn, duel.activePlayer, duel.phase, duel.players.opponent.name]);

  // StrictMode-safe auto-dismiss for Phase Banner
  useEffect(() => {
    if (!phaseBanner) return;
    const t = window.setTimeout(() => setPhaseBanner(null), 1050);
    return () => window.clearTimeout(t);
  }, [phaseBanner?.key]);

  // Floating LP Damage / Heal Numbers + Centered Animated LP Loss Pop-Up (1.85s–2.65s) with Descending Audio Beep
  useEffect(() => {
    const prevPlayerLp = prevLpRef.current.player;
    const prevOppLp = prevLpRef.current.opponent;
    const pDelta = duel.players.player.lp - prevPlayerLp;
    const oDelta = duel.players.opponent.lp - prevOppLp;
    prevLpRef.current = {
      player: duel.players.player.lp,
      opponent: duel.players.opponent.lp,
    };

    const nextItems: Array<{ id: number; side: 'player' | 'opponent'; delta: number; label: string }> = [];
    if (pDelta !== 0) {
      nextItems.push({
        id: Date.now() + Math.random(),
        side: 'player',
        delta: pDelta,
        label: pDelta > 0 ? `+${pDelta} LP` : `${pDelta} LP`,
      });
    }
    if (oDelta !== 0) {
      nextItems.push({
        id: Date.now() + Math.random() + 1,
        side: 'opponent',
        delta: oDelta,
        label: oDelta > 0 ? `+${oDelta} LP` : `${oDelta} LP`,
      });
    }
    if (nextItems.length === 0) return;

    if (pDelta < 0 || oDelta < 0) {
      const lossSide: 'player' | 'opponent' = pDelta < 0 ? 'player' : 'opponent';
      const fromLp = lossSide === 'player' ? prevPlayerLp : prevOppLp;
      const toLp = lossSide === 'player' ? duel.players.player.lp : duel.players.opponent.lp;
      const lossDelta = toLp - fromLp;
      const lossAmount = Math.abs(lossDelta);
      const isCrit = toLp > 0 && toLp <= 2000;
      const isLethal = toLp <= 0;
      const duelistName =
        lossSide === 'player' ? duel.players.player.name : duel.players.opponent.name;

      const delayOffset = soundEngine.wasRecentCombatChoreography() ? 240 : 0;
      soundEngine.playLpDecompress(isCrit, delayOffset);

      if (lpLossRafRef.current !== null) {
        window.cancelAnimationFrame(lpLossRafRef.current);
        lpLossRafRef.current = null;
      }
      if (lpLossDismissTimerRef.current !== null) {
        window.clearTimeout(lpLossDismissTimerRef.current);
        lpLossDismissTimerRef.current = null;
      }

      const durationMs = Math.min(2650, Math.max(1850, 1650 + Math.sqrt(lossAmount) * 18));
      const popupKey = Date.now();
      setLpLossPopup({
        key: popupKey,
        side: lossSide,
        duelistName,
        fromLp,
        toLp,
        delta: lossDelta,
        displayLp: fromLp,
        progress01: 0,
        isCritical: isCrit,
        isLethal,
      });

      const startAt = performance.now();
      let lastTickLp = fromLp;
      let lastTickTime = startAt;

      const stepLpCountdown = (now: number) => {
        const rawT = Math.min(1, Math.max(0, (now - startAt) / durationMs));
        const eased = 1 - Math.pow(1 - rawT, 3);
        const currentLp = Math.round(fromLp + (toLp - fromLp) * eased);
        const tickParams = computeMobPsychoCounterTickParams(rawT, isCrit || currentLp <= 2000);

        if (
          Math.abs(lastTickLp - currentLp) >= 8 &&
          now - lastTickTime >= tickParams.cadenceMs
        ) {
          lastTickLp = currentLp;
          lastTickTime = now;
          soundEngine.playLpTick(rawT, isCrit || currentLp <= 2000);
        }

        setLpLossPopup((prev) =>
          prev && prev.key === popupKey
            ? {
                ...prev,
                displayLp: currentLp,
                progress01: rawT,
                isCritical: isCrit || currentLp <= 2000,
              }
            : prev
        );

        if (rawT < 1) {
          lpLossRafRef.current = window.requestAnimationFrame(stepLpCountdown);
        } else {
          lpLossRafRef.current = null;
          soundEngine.playLpCountdownFinish(isLethal, isCrit);
          lpLossDismissTimerRef.current = window.setTimeout(() => {
            setLpLossPopup((prev) => (prev && prev.key === popupKey ? null : prev));
          }, 520);
        }
      };

      lpLossRafRef.current = window.requestAnimationFrame(stepLpCountdown);
    }

    setFloatingNumbers((prev) => [...prev, ...nextItems]);
    const ids = new Set(nextItems.map((n) => n.id));
    const timer = window.setTimeout(() => {
      setFloatingNumbers((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [duel.players.player.lp, duel.players.opponent.lp, duel.players.player.name, duel.players.opponent.name]);

  useEffect(() => {
    return () => {
      if (lpLossRafRef.current !== null) window.cancelAnimationFrame(lpLossRafRef.current);
      if (lpLossDismissTimerRef.current !== null) window.clearTimeout(lpLossDismissTimerRef.current);
    };
  }, []);

  // Trigger Battle Phase Tactical Laser Target Lock + Electric Arc on valid target hover/drag
  const activeLockTarget = dragAttack ? dragAttack.hoverTarget : hoveredTargetSlot;
  useEffect(() => {
    if (
      duel.activePlayer !== 'player' ||
      duel.phase !== 'BP' ||
      (selectedAttackerIdx === null && !dragAttack) ||
      activeLockTarget === null
    ) {
      return;
    }
    if (activeLockTarget === 'DIRECT') {
      soundEngine.playTargetLockHover(undefined, true);
    } else if (typeof activeLockTarget === 'number' && duel.players.opponent.monsters[activeLockTarget]) {
      soundEngine.playTargetLockHover(activeLockTarget, false);
    }
  }, [activeLockTarget, duel.activePlayer, duel.phase, selectedAttackerIdx, dragAttack, duel.players.opponent.monsters]);

  // Trigger Holographic Glass Shatter SFX whenever a monster leaves the field via non-battle effects
  useEffect(() => {
    const pCount = duel.players.player.monsters.filter(Boolean).length;
    const oCount = duel.players.opponent.monsters.filter(Boolean).length;
    if (
      (pCount < prevMonsterCountRef.current.player || oCount < prevMonsterCountRef.current.opponent) &&
      !soundEngine.wasRecentCombatChoreography()
    ) {
      soundEngine.playHoloGlassShatter(0, 0.72, 0);
    }
    prevMonsterCountRef.current = { player: pCount, opponent: oCount };
  }, [duel.players.player.monsters, duel.players.opponent.monsters]);

  // Sound + Fighting-Game Impact VFX + Ace Cut-In reactions to HoloEvents
  useEffect(() => {
    const ev = duel.lastHoloEvent;
    if (!ev || ev.id === lastSoundEventRef.current) return;
    lastSoundEventRef.current = ev.id;

    if (ev.type === 'GOD_SUMMON' || ev.type === 'EXODIA') {
      const card = ev.cardId ? getCard(ev.cardId) : undefined;
      soundEngine.playDivineSummon(ev.zoneIndex);
      soundEngine.playTributeSubBassImpact(ev.zoneIndex);
      if (card) {
        const bp = getHoloSculptBlueprint(card);
        soundEngine.playMonsterRoar(bp.roarProfile, ev.zoneIndex);
      }
      if (ev.owner === 'player') {
        onSummonBoss?.();
      }
      setImpactFlash({ key: Date.now(), tone: 'gold', heavy: true });
      if (card) {
        setAceCutIn({ key: Date.now(), card, label: ev.label });
        window.setTimeout(() => setAceCutIn(null), 1750);
      }
    } else if (
      ev.type === 'SUMMON' ||
      ev.type === 'FUSION' ||
      ev.type === 'RITUAL' ||
      ev.type === 'SYNCHRO' ||
      ev.type === 'XYZ' ||
      ev.type === 'LINK'
    ) {
      const card = ev.cardId ? getCard(ev.cardId) : undefined;
      const lvl = card?.level ?? card?.rank ?? 4;
      if (ev.type === 'SUMMON') {
        soundEngine.playHoloSummon(lvl, false, ev.zoneIndex);
      } else {
        soundEngine.playExtraDeckSummon(ev.type, ev.zoneIndex);
      }
      if (card) {
        const bp = getHoloSculptBlueprint(card);
        soundEngine.playMonsterRoar(bp.roarProfile, ev.zoneIndex);
      }
      if (lvl >= 5 || ev.type !== 'SUMMON') {
        soundEngine.playTributeSubBassImpact(ev.zoneIndex);
      }
      if (
        ev.owner === 'player' &&
        (lvl >= 7 || (card?.atk ?? 0) >= 2400 || ev.type !== 'SUMMON')
      ) {
        onSummonBoss?.();
      }
      if ((ev.isAceCutIn || lvl >= 7 || (card?.atk ?? 0) >= 2500) && card) {
        setImpactFlash({ key: Date.now(), tone: 'cyan', heavy: true });
        setAceCutIn({ key: Date.now(), card, label: ev.label });
        window.setTimeout(() => setAceCutIn(null), 1550);
      }
    } else if (ev.type === 'MILLENNIUM_POWER') {
      const isOverdrive = /surcharge|overdrive/i.test(ev.label);
      soundEngine.playMillenniumPower(isOverdrive ? 'solid_vision_overdrive' : 'destiny_draw');
      setImpactFlash({ key: Date.now(), tone: 'gold', heavy: true });
      setHitCallout({
        key: Date.now(),
        title: 'POUVOIR DU MILLÉNAIRE !',
        sub: ev.label,
        tone: 'gold',
      });
    } else if (ev.type === 'SPELL') {
      soundEngine.playSpellActivate(ev.zoneIndex);
    } else if (ev.type === 'TRAP' || ev.type === 'CHAIN') {
      soundEngine.playTrapActivate(ev.zoneIndex);
      setHitCallout({
        key: Date.now(),
        title: 'CONTRE-PIÈGE !',
        sub: ev.label,
        tone: 'crimson',
      });
    } else if (ev.type === 'DESTROY' && !ev.targetCardId) {
      // Non-battle spell/trap destruction (Dark Hole, Mirror Force, etc.)
      soundEngine.playHoloGlassShatter(
        computeZoneStereoPan(ev.targetZoneIndex ?? ev.zoneIndex),
        0.85,
        0
      );
      setImpactFlash({ key: Date.now(), tone: 'crimson', heavy: true });
      setHitCallout({
        key: Date.now(),
        title: 'DESTRUCTION !',
        sub: ev.label,
        tone: 'crimson',
      });
    } else if (
      ev.type === 'ATTACK' ||
      ev.type === 'DIRECT_ATTACK' ||
      ev.type === 'DAMAGE' ||
      (ev.type === 'DESTROY' && Boolean(ev.targetCardId))
    ) {
      const attackerCard = ev.cardId ? getCard(ev.cardId) : undefined;
      const defenderCard = ev.targetCardId ? getCard(ev.targetCardId) : undefined;
      const dmg = ev.amount ?? 0;

      if (attackerCard) {
        const plan = planCombatAudioChoreography({
          attackerCard,
          defenderCard,
          attackerZoneIndex: ev.zoneIndex,
          targetZoneIndex: ev.targetZoneIndex,
          defenderPosition: ev.defenderPosition,
          isDirectAttack: ev.type === 'DIRECT_ATTACK',
          isDefenseBlock: ev.isDefenseBlock,
          damageDealt: dmg,
          attackerDestroyed: Boolean(ev.attackerDestroyed),
          defenderDestroyed: Boolean(ev.defenderDestroyed),
          causesLethal: Boolean(duel.winner),
        });
        soundEngine.playCombatChoreography(plan);

        const isHeavy = plan.isCriticalHit || plan.isBossClash || plan.isLethalSlowMo;
        if (duel.winner) {
          setLethalSlowMo({
            key: Date.now(),
            winner: duel.winner,
            sub: ev.label,
          });
        }
        setImpactFlash({
          key: Date.now(),
          tone:
            ev.type === 'DIRECT_ATTACK' || plan.isBossClash
              ? 'gold'
              : ev.owner === 'player'
                ? 'cyan'
                : 'crimson',
          heavy: isHeavy,
        });
        setHitCallout({
          key: Date.now(),
          title: plan.isLethalSlowMo
            ? 'COUP LÉTAL !'
            : plan.isBossClash
              ? 'CHOC DE BOSS !'
              : ev.type === 'DIRECT_ATTACK'
                ? 'ATTAQUE DIRECTE !'
                : plan.isDefenseShieldHit && plan.isShieldRecoil
                  ? 'BOUCLIER MÉTALLIQUE !'
                  : ev.type === 'DESTROY'
                    ? 'DOUBLE DESTRUCTION !'
                    : dmg >= 1800
                      ? 'COUP CRITIQUE !'
                      : ev.type === 'DAMAGE'
                        ? 'CONTRE-CHOC !'
                        : 'IMPACT !',
          sub: dmg > 0 ? `-${dmg} LP · ${attackerCard.name}` : ev.label,
          tone:
            ev.type === 'DIRECT_ATTACK' || plan.isBossClash
              ? 'gold'
              : ev.owner === 'player'
                ? 'cyan'
                : 'crimson',
        });
      } else {
        // Non-combat effect burn damage fallback
        soundEngine.playAttackImpact(dmg >= 1500, ev.targetZoneIndex ?? ev.zoneIndex, 'laser');
        setImpactFlash({ key: Date.now(), tone: 'crimson', heavy: dmg >= 1500 });
        setHitCallout({
          key: Date.now(),
          title: 'DÉGÂTS D’EFFET !',
          sub: dmg > 0 ? `-${dmg} LP` : ev.label,
          tone: 'crimson',
        });
      }
    }
  }, [duel.lastHoloEvent, duel.winner, onSummonBoss]);

  // Match result audio (non-trumpet web assets only)
  useEffect(() => {
    if (duel.winner && !resultPlayedRef.current) {
      resultPlayedRef.current = true;
      soundEngine.playMatchResult(duel.winner === 'player');
    }
  }, [duel.winner]);

  // Multiplayer 90-second turn clock
  useEffect(() => {
    if (!isMultiplayer || duel.winner) return;
    setTurnSecondsLeft(90);
    const interval = window.setInterval(() => {
      setTurnSecondsLeft((prev) => {
        if (prev <= 1) {
          if (duel.activePlayer === 'player') {
            onMultiplayerAction?.({ type: 'END_TURN' });
          }
          return 90;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isMultiplayer, duel.turn, duel.activePlayer, duel.winner, onMultiplayerAction]);

  // AI Bot turn driver (pauses automatically when pendingChain awaits player response!)
  useEffect(() => {
    if (isMultiplayer || duel.winner || showPauseModal) return;
    if (duel.activePlayer !== 'opponent' || duel.pendingChain) return;

    const timer = window.setTimeout(() => {
      setDuel((prev) => runAiStep(prev).state);
    }, 760);

    return () => window.clearTimeout(timer);
  }, [duel, isMultiplayer, showPauseModal]);

  const CAMERA_PRESET_CYCLE: Array<{ id: ArenaCameraPreset; label: string }> = [
    { id: 'TACTICAL', label: 'Tactique' },
    { id: 'DUELIST_POV', label: 'Duelliste' },
    { id: 'CINEMATIC_LOW', label: 'Cinématique' },
    { id: 'AERIAL', label: 'Aérienne' },
  ];

  const cycleCameraPreset = () => {
    const idx = CAMERA_PRESET_CYCLE.findIndex((p) => p.id === cameraPreset);
    const next = CAMERA_PRESET_CYCLE[(idx + 1) % CAMERA_PRESET_CYCLE.length];
    soundEngine.playMechanicalClick(1.18);
    setCameraPreset(next.id);
    setIsOrbitModified(false);
    arenaSceneRef.current?.setCameraPreset(next.id);
  };

  // Keyboard shortcuts (Escape / Space / B / E / C / P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (pendingTributeSummon) setPendingTributeSummon(null);
        else if (showDestinyDrawModal) setShowDestinyDrawModal(false);
        else if (pendingDropSummon) setPendingDropSummon(null);
        else if (showExtraModal) setShowExtraModal(false);
        else if (graveyardModalSide) setGraveyardModalSide(null);
        else if (selectedHandId || selectedAttackerIdx !== null) {
          setSelectedHandId(null);
          setSelectedAttackerIdx(null);
        } else {
          setShowPauseModal((v) => !v);
        }
      } else if (e.key === ' ' && duel.activePlayer === 'player' && !duel.winner && !duel.pendingChain) {
        if (document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleAdvancePhase();
        }
      } else if ((e.key === 'b' || e.key === 'B') && duel.activePlayer === 'player' && duel.phase === 'MP1' && !duel.winner && !duel.pendingChain) {
        if (duel.turn > 1 || Boolean(duel.puzzleId)) {
          e.preventDefault();
          handleAdvancePhase();
        }
      } else if ((e.key === 'e' || e.key === 'E') && duel.activePlayer === 'player' && !duel.winner && !duel.pendingChain) {
        e.preventDefault();
        handleEndTurn();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        cycleCameraPreset();
      } else if ((e.key === 'p' || e.key === 'P') && !duel.winner) {
        e.preventDefault();
        setShowPauseModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isPlayerTurn = duel.activePlayer === 'player' && !duel.winner && !duel.pendingChain;
  const player = duel.players.player;
  const opponent = duel.players.opponent;
  const oppHasMonsters = opponent.monsters.some((m) => m !== null);
  const activeArenaTheme = getArenaUniverseConfig(duel.arenaSkin);

  const playerTactics = useMemo(() => analyzeDuelTactics(duel, 'player'), [duel]);
  const millenniumReady = useMemo(
    () => isPlayerTurn && canActivateMillenniumPower(duel, 'player').allowed,
    [duel, isPlayerTurn]
  );
  const uniqueDeckCardsForDestiny = useMemo(() => {
    const seen = new Set<string>();
    const list: CardDefinition[] = [];
    for (const inst of player.deck) {
      if (seen.has(inst.cardId)) continue;
      seen.add(inst.cardId);
      list.push(getCard(inst.cardId));
    }
    return list.sort((a, b) => (b.atk ?? 1800) - (a.atk ?? 1800));
  }, [player.deck]);

  const displayPlayerLp = useRollingNumber(player.lp);
  const displayOppLp = useRollingNumber(opponent.lp);
  const ghostPlayerLp = useDelayedGhostLp(player.lp);
  const ghostOppLp = useDelayedGhostLp(opponent.lp);

  const playerResonance = getActiveResonanceAttribute(player);
  const availableExtraSummons = useMemo(
    () => (isPlayerTurn ? getAvailableExtraSummons(duel, 'player') : []),
    [duel, isPlayerTurn]
  );

  const handPlayabilityMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getHandCardPlayability>>();
    for (const inst of player.hand) {
      map.set(inst.instanceId, getHandCardPlayability(duel, 'player', inst.instanceId));
    }
    return map;
  }, [duel, player.hand]);

  const playableHandCount = useMemo(() => {
    let count = 0;
    handPlayabilityMap.forEach((p) => {
      if (p.playable) count += 1;
    });
    return count;
  }, [handPlayabilityMap]);

  const potentialAttackersCount = useMemo(() => {
    if (player.swordsTurnsRemaining > 0) return 0;
    return player.monsters.filter(
      (m) => m !== null && !m.faceDown && m.position === 'ATK' && m.attacksRemaining > 0
    ).length;
  }, [player.monsters, player.swordsTurnsRemaining]);

  const selectedHandInst = useMemo(
    () => player.hand.find((c) => c.instanceId === selectedHandId) ?? null,
    [player.hand, selectedHandId]
  );
  const selectedHandDef = selectedHandInst ? getCard(selectedHandInst.cardId) : null;
  const selectedHandPlayability = selectedHandInst
    ? (handPlayabilityMap.get(selectedHandInst.instanceId) ?? null)
    : null;

  // Dispatchers
  const dispatchSummon = (
    instanceId: string,
    position: 'ATK' | 'DEF',
    faceDown: boolean,
    preferredZoneIndex?: number,
    explicitTributeSlots?: number[]
  ) => {
    if (!explicitTributeSlots) {
      const check = canNormalSummonCard(duel, 'player', instanceId);
      const occupiedCount = player.monsters.filter((m) => m !== null).length;
      if (check.allowed && check.requiredTributes > 0 && occupiedCount > check.requiredTributes) {
        const inst = player.hand.find((c) => c.instanceId === instanceId);
        if (inst) {
          soundEngine.playMechanicalClick(1.1);
          setPendingDropSummon(null);
          setPendingTributeSummon({
            instanceId,
            cardId: inst.cardId,
            position,
            faceDown,
            requiredTributes: check.requiredTributes,
            preferredZoneIndex,
            selectedSlots: [],
          });
          return;
        }
      }
    }

    soundEngine.playMechanicalClick(1.1);
    setSelectedHandId(null);
    setPendingDropSummon(null);
    setPendingTributeSummon(null);
    if (isMultiplayer) {
      onMultiplayerAction?.({
        type: 'SUMMON',
        handInstanceId: instanceId,
        position,
        faceDown,
        tributeSlots: explicitTributeSlots ?? [],
        preferredZoneIndex,
      });
    } else {
      setDuel((prev) =>
        summonMonster(
          prev,
          'player',
          instanceId,
          position,
          faceDown,
          explicitTributeSlots ?? [],
          preferredZoneIndex
        )
      );
    }
  };

  const dispatchMillenniumPower = (powerId: MillenniumPowerId, preferredCardId?: string) => {
    soundEngine.playDivineSummon();
    setShowDestinyDrawModal(false);
    if (isMultiplayer) {
      onMultiplayerAction?.({
        type: 'MILLENNIUM_POWER',
        powerId,
        preferredCardId,
      });
    } else {
      setDuel((prev) => activateMillenniumPower(prev, 'player', powerId, preferredCardId));
    }
  };

  const dispatchSpellTrap = (
    instanceId: string,
    setFaceDown: boolean,
    preferredZoneIndex?: number
  ) => {
    soundEngine.playMechanicalClick(1.0);
    setSelectedHandId(null);
    if (isMultiplayer) {
      onMultiplayerAction?.({
        type: 'PLAY_SPELL_TRAP',
        handInstanceId: instanceId,
        setFaceDown,
        preferredZoneIndex,
      });
    } else {
      setDuel((prev) =>
        playSpellOrTrap(prev, 'player', instanceId, setFaceDown, preferredZoneIndex)
      );
    }
  };

  const dispatchExtraSummon = (extraInstanceId: string) => {
    soundEngine.playMechanicalClick(1.25);
    setShowExtraModal(false);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'EXTRA_SUMMON', extraInstanceId });
    } else {
      setDuel((prev) => specialSummonFromExtraDeck(prev, 'player', extraInstanceId));
    }
  };

  const dispatchDetachXyz = (slotIdx: number) => {
    soundEngine.playMechanicalClick(1.2);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'DETACH_XYZ', slotIndex: slotIdx });
    } else {
      setDuel((prev) => detachXyzMaterial(prev, 'player', slotIdx));
    }
  };

  const dispatchTogglePosition = (slotIdx: number) => {
    soundEngine.playMechanicalClick(0.95);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'TOGGLE_POSITION', slotIndex: slotIdx });
    } else {
      setDuel((prev) => toggleMonsterPosition(prev, 'player', slotIdx));
    }
  };

  const dispatchAttack = (attackerIdx: number, targetIdx: number | 'DIRECT') => {
    soundEngine.playMechanicalClick(1.2);
    setSelectedAttackerIdx(null);
    if (isMultiplayer) {
      onMultiplayerAction?.({
        type: 'ATTACK',
        attackerSlotIdx: attackerIdx,
        targetSlotIdx: targetIdx,
      });
    } else {
      setDuel((prev) => declareAttack(prev, 'player', attackerIdx, targetIdx));
    }
  };

  const dispatchChainChoice = (trapSlotIndex: number | null) => {
    soundEngine.playMechanicalClick(1.1);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'RESOLVE_CHAIN', trapSlotIndex });
    } else {
      setDuel((prev) => resolveChainResponse(prev, trapSlotIndex));
    }
  };

  const handleAdvancePhase = () => {
    if (!isPlayerTurn) return;
    soundEngine.playMechanicalClick(1.05);
    setSelectedHandId(null);
    setSelectedAttackerIdx(null);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'ADVANCE_PHASE' });
    } else {
      setDuel((prev) => advancePhase(prev));
    }
  };

  const handleEndTurn = () => {
    if (!isPlayerTurn) return;
    soundEngine.playMechanicalClick(0.88);
    setSelectedHandId(null);
    setSelectedAttackerIdx(null);
    if (isMultiplayer) {
      onMultiplayerAction?.({ type: 'END_TURN' });
    } else {
      setDuel((prev) => endTurn(prev));
    }
  };

  // =========================================================================
  // PHYSICAL 3D POINTER DRAG & DROP: HAND CARD -> 3D BOARD ZONE
  // =========================================================================
  const getAllowed3dDropKinds = (cardDef: CardDefinition, instanceId: string): BoardDropKind[] => {
    const playInfo = getHandCardPlayability(duel, 'player', instanceId);
    if (!playInfo.playable) return [];
    if (cardDef.category === 'MONSTER') {
      return ['MONSTER'];
    }
    if (cardDef.category === 'SPELL' && cardDef.spellSubType === 'TERRAIN') {
      return ['FIELD'];
    }
    if (cardDef.category === 'SPELL' || cardDef.category === 'TRAP') {
      return ['ST'];
    }
    return [];
  };

  const onHandPointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    instId: string,
    cardId: string
  ) => {
    if (!isPlayerTurn || (duel.phase !== 'MP1' && duel.phase !== 'MP2')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    setDragHand({
      instanceId: instId,
      cardId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      isDragging: false,
    });
  };

  useEffect(() => {
    if (!dragHand) return;
    const cardDef = getCard(dragHand.cardId);
    const allowedKinds = getAllowed3dDropKinds(cardDef, dragHand.instanceId);
    const occupiedMonsters = player.monsters.map((m) => m !== null);
    const occupiedSt = player.spellTraps.map((s) => s !== null);

    const resolveBoardDropZone = (
      clientX: number,
      clientY: number,
      isTouch: boolean,
      wantDef: boolean
    ): BoardDropZone | null => {
      const raycastY = isTouch || isMobile ? clientY - 32 : clientY;
      const faceDown = cardDef.category === 'TRAP' || (cardDef.category === 'MONSTER' && wantDef);

      const hit3d =
        arenaSceneRef.current?.updateDragPreview({
          cardId: dragHand.cardId,
          clientX,
          clientY: raycastY,
          allowedKinds,
          occupiedMonsters,
          occupiedSt,
          faceDown,
        }) ?? null;

      if (hit3d) return hit3d;

      // Hybrid magnetic snap: if dragged upward out of the hand onto the field area, snap to nearest legal slot!
      const draggedUp = dragHand.startY - clientY >= 44 && clientY < window.innerHeight * 0.81;
      if (!draggedUp || allowedKinds.length === 0) return null;

      if (allowedKinds.includes('FIELD')) {
        return { kind: 'FIELD', index: 0 };
      }

      if (allowedKinds.includes('MONSTER')) {
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < 5; i++) {
          if (occupiedMonsters[i]) continue;
          const rect = playerMonsterRefs.current[i]?.getBoundingClientRect();
          const cx = rect ? rect.left + rect.width / 2 : (window.innerWidth * (i + 1)) / 6;
          const dist = Math.abs(clientX - cx);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) return { kind: 'MONSTER', index: bestIdx };
      }

      if (allowedKinds.includes('ST')) {
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < 5; i++) {
          if (occupiedSt[i]) continue;
          const rect = playerStRefs.current[i]?.getBoundingClientRect();
          const cx = rect ? rect.left + rect.width / 2 : (window.innerWidth * (i + 1)) / 6;
          const dist = Math.abs(clientX - cx);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) return { kind: 'ST', index: bestIdx };
      }

      return null;
    };

    const onMove = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - dragHand.startX, e.clientY - dragHand.startY);
      const dragging = dragHand.isDragging || dist > 7;
      if (dragging && !dragHand.isDragging) {
        soundEngine.playCardDraw();
      }
      setDragHand((prev) =>
        prev ? { ...prev, x: e.clientX, y: e.clientY, isDragging: dragging } : null
      );
      if (dragging) {
        const wantDef = e.shiftKey || (isMobile && mobileDragPosture === 'DEF');
        const hitZone = resolveBoardDropZone(
          e.clientX,
          e.clientY,
          e.pointerType === 'touch',
          wantDef
        );
        const zoneKey = hitZone ? `${hitZone.kind}_${hitZone.index}` : null;
        if (zoneKey && zoneKey !== lastHoverZoneKeyRef.current) {
          soundEngine.playMechanicalClick(1.42);
        }
        lastHoverZoneKeyRef.current = zoneKey;
        setHoverDropZone(hitZone);
      }
    };

    const onUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - dragHand.startX, e.clientY - dragHand.startY);
      const wasDragging = dragHand.isDragging || dist > 7;
      if (wasDragging) {
        const wantDef = e.shiftKey || (isMobile && mobileDragPosture === 'DEF');
        const drop =
          resolveBoardDropZone(e.clientX, e.clientY, e.pointerType === 'touch', wantDef) ??
          hoverDropZone;

        if (drop) {
          if (drop.kind === 'MONSTER') {
            const check = canNormalSummonCard(duel, 'player', dragHand.instanceId);
            if (check.allowed) {
              arenaSceneRef.current?.triggerDragDropSlam(drop, dragHand.cardId, wantDef);
              dispatchSummon(dragHand.instanceId, wantDef ? 'DEF' : 'ATK', wantDef, drop.index);
            } else {
              arenaSceneRef.current?.clearDragPreview();
            }
          } else if (drop.kind === 'FIELD') {
            arenaSceneRef.current?.triggerDragDropSlam(drop, dragHand.cardId, false);
            dispatchSpellTrap(dragHand.instanceId, false, 0);
          } else if (drop.kind === 'ST') {
            const faceDown = cardDef.category === 'TRAP';
            arenaSceneRef.current?.triggerDragDropSlam(drop, dragHand.cardId, faceDown);
            dispatchSpellTrap(dragHand.instanceId, faceDown, drop.index);
          }
        } else {
          arenaSceneRef.current?.clearDragPreview();
        }
      } else {
        arenaSceneRef.current?.clearDragPreview();
      }
      lastHoverZoneKeyRef.current = null;
      setDragHand(null);
      setHoverDropZone(null);
    };

    const onCancel = () => {
      arenaSceneRef.current?.clearDragPreview();
      lastHoverZoneKeyRef.current = null;
      setDragHand(null);
      setHoverDropZone(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  });

  // =========================================================================
  // POINTER DRAG & DROP: BATTLE PHASE ATTACK TARGETING ARROW
  // =========================================================================
  const onMonsterPointerDown = (e: ReactPointerEvent, slotIdx: number) => {
    if (!isPlayerTurn || duel.phase !== 'BP' || (duel.turn === 1 && !duel.puzzleId)) return;
    const slot = player.monsters[slotIdx];
    if (!slot || slot.faceDown || slot.position !== 'ATK' || slot.attacksRemaining <= 0) return;
    if (e.button !== 0) return;

    const el = playerMonsterRefs.current[slotIdx];
    const rect = el?.getBoundingClientRect();
    const startX = rect ? rect.left + rect.width / 2 : e.clientX;
    const startY = rect ? rect.top + rect.height / 2 : e.clientY;
    setDragAttack({
      attackerSlotIdx: slotIdx,
      startX,
      startY,
      currX: e.clientX,
      currY: e.clientY,
      hoverTarget: null,
    });
  };

  useEffect(() => {
    if (!dragAttack) return;

    const findAttackTarget = (x: number, y: number): number | 'DIRECT' | null => {
      for (let i = 0; i < 5; i++) {
        if (!opponent.monsters[i]) continue;
        const r = oppMonsterRefs.current[i]?.getBoundingClientRect();
        if (r && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12) {
          return i;
        }
      }
      if (!oppHasMonsters) {
        const dr = directAttackRef.current?.getBoundingClientRect();
        if (dr && x >= dr.left - 24 && x <= dr.right + 24 && y >= dr.top - 24 && y <= dr.bottom + 24) {
          return 'DIRECT';
        }
        // Also allow dragging anywhere into upper opponent half for Direct Attack
        if (y < window.innerHeight * 0.36) return 'DIRECT';
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      setDragAttack((prev) =>
        prev
          ? {
              ...prev,
              currX: e.clientX,
              currY: e.clientY,
              hoverTarget: findAttackTarget(e.clientX, e.clientY),
            }
          : null
      );
    };

    const onUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - dragAttack.startX, e.clientY - dragAttack.startY);
      const target = findAttackTarget(e.clientX, e.clientY);
      if (dist > 20 && target !== null) {
        dispatchAttack(dragAttack.attackerSlotIdx, target);
      }
      setDragAttack(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  // Action bar eligibility for selected hand card (sourced from pure getHandCardPlayability)
  const summonCheck =
    selectedHandInst && selectedHandDef?.category === 'MONSTER'
      ? canNormalSummonCard(duel, 'player', selectedHandInst.instanceId)
      : null;

  const canActivateSelectedSpell = {
    ok: Boolean(selectedHandDef?.category === 'SPELL' && selectedHandPlayability?.playable),
    reason: selectedHandPlayability?.reason ?? '',
  };

  // Tactical Coach Post-Match Analysis (Pilier 07)
  const coachTips = useMemo(() => {
    if (!duel.winner) return [];
    const tips: string[] = [];
    const s = duel.stats;
    if (s.extraDeckSummons > 0) {
      tips.push(`Excellent rythme Extra Deck (${s.extraDeckSummons} invocation(s) Fusion/Synchro/Xyz/Lien).`);
    } else {
      tips.push('Astuce Coach : exploitez vos Syntoniseurs ou paires Niveau 4 pour invoquer depuis l’Extra Deck !');
    }
    if (s.maxSingleHit >= 2500) {
      tips.push(`Impact critique remarquable : ${s.maxSingleHit} dommages en une seule frappe !`);
    } else if (duel.winner === 'opponent') {
      tips.push('Conseil : protégez vos LP avec Force de Miroir ou Épées de Révélation avant de sacrifier pour un monstre Boss.');
    }
    if (s.resonanceTriggered) {
      tips.push('Synergie maîtrisée : vous avez déclenché la Résonance d’Attribut (+300 ATK/DEF) !');
    } else {
      tips.push('Synergie : aligner 3 monstres du même Attribut active une Surcharge Holographique (+300 ATK/DEF).');
    }
    return tips;
  }, [duel.winner, duel.stats]);

  // Live Phase Objective Ribbon Guide (pure duelEngine helper)
  const phaseObjectiveGuide = useMemo(() => getPhaseObjectiveGuide(duel), [duel]);

  // Active Attacker & Default/Hovered Target for Pre-Combat Battle Preview Calculator + Luminous Targeting Arrow
  const activeAttackerIdx = dragAttack?.attackerSlotIdx ?? selectedAttackerIdx;
  const activeTargetSlot = useMemo<number | 'DIRECT' | null>(() => {
    if (activeAttackerIdx === null || duel.phase !== 'BP') return null;
    if (dragAttack?.hoverTarget !== undefined && dragAttack.hoverTarget !== null) {
      return dragAttack.hoverTarget;
    }
    if (hoveredTargetSlot !== null) {
      return hoveredTargetSlot;
    }
    // Automatically preview against the first opponent monster or DIRECT attack as soon as an attacker is selected!
    const firstOppIdx = opponent.monsters.findIndex((m) => m !== null);
    return firstOppIdx >= 0 ? firstOppIdx : 'DIRECT';
  }, [activeAttackerIdx, duel.phase, dragAttack?.hoverTarget, hoveredTargetSlot, opponent.monsters]);

  const activeBattlePreview = useMemo(() => {
    if (activeAttackerIdx === null || activeTargetSlot === null) return null;
    return computeBattlePreview(duel, 'player', activeAttackerIdx, activeTargetSlot);
  }, [duel, activeAttackerIdx, activeTargetSlot]);

  // Live 3D Solid-Vision Battle Phase Targeting Laser Arc in Three.js Scene
  useEffect(() => {
    if (
      duel.activePlayer === 'player' &&
      duel.phase === 'BP' &&
      activeAttackerIdx !== null &&
      activeTargetSlot !== null &&
      !duel.winner
    ) {
      arenaSceneRef.current?.setAttackTargetLine(activeAttackerIdx, activeTargetSlot);
    } else {
      arenaSceneRef.current?.setAttackTargetLine(null, null);
    }
  }, [duel.activePlayer, duel.phase, duel.winner, activeAttackerIdx, activeTargetSlot]);

  // Curved SVG arrow geometry for Battle Phase (both drag-attack AND click-selected attacker targeting!)
  const targetingArrowCoords = useMemo(() => {
    if (dragAttack) {
      const dx = dragAttack.currX - dragAttack.startX;
      const dy = dragAttack.currY - dragAttack.startY;
      if (Math.hypot(dx, dy) < 16) return null;
      const midX = (dragAttack.startX + dragAttack.currX) / 2;
      const midY = Math.min(dragAttack.startY, dragAttack.currY) - 65;
      return {
        path: `M ${dragAttack.startX} ${dragAttack.startY} Q ${midX} ${midY} ${dragAttack.currX} ${dragAttack.currY}`,
        endX: dragAttack.currX,
        endY: dragAttack.currY,
        locked: dragAttack.hoverTarget !== null,
      };
    }
    if (selectedAttackerIdx !== null && activeTargetSlot !== null && duel.phase === 'BP') {
      const fromEl = playerMonsterRefs.current[selectedAttackerIdx];
      const toEl =
        activeTargetSlot === 'DIRECT'
          ? directAttackRef.current
          : oppMonsterRefs.current[activeTargetSlot];
      const fromRect = fromEl?.getBoundingClientRect();
      const toRect = toEl?.getBoundingClientRect();
      if (!fromRect || !toRect) return null;
      const sx = fromRect.left + fromRect.width / 2;
      const sy = fromRect.top + fromRect.height * 0.35;
      const ex = toRect.left + toRect.width / 2;
      const ey = toRect.top + toRect.height * 0.55;
      const midX = (sx + ex) / 2;
      const midY = Math.min(sy, ey) - 55;
      return {
        path: `M ${sx} ${sy} Q ${midX} ${midY} ${ex} ${ey}`,
        endX: ex,
        endY: ey,
        locked: true,
      };
    }
    return null;
  }, [dragAttack, selectedAttackerIdx, activeTargetSlot, duel.phase]);

  // Simplified Step-by-Step Visual Action Feed (last 4 actions with card artwork thumbnails)
  const recentVisualActions = useMemo(() => {
    return duel.replayEvents.slice(-4).reverse();
  }, [duel.replayEvents]);

  const draggingCardDef = dragHand?.isDragging ? getCard(dragHand.cardId) : null;
  const activePreviewCard = dragHand?.isDragging ? null : (hoveredCard ?? inspectedCard);

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden bg-[#070a12] text-slate-100 select-none"
      data-state={duel.winner ? 'finished' : 'playing'}
      data-turn={duel.turn}
      data-phase={duel.phase}
      data-mobile-mode={isMobile ? 'true' : 'false'}
      onPointerDown={(e) => {
        if (dragHand || dragAttack || duel.winner) return;
        const target = e.target as HTMLElement | null;
        if (
          target?.closest(
            'button, [data-testid^="hand-card-slot-"], [data-testid="duel-bottom-dock"], header'
          )
        ) {
          return;
        }
        orbitDragRef.current = {
          active: true,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        if (!orbitDragRef.current.active || dragHand || dragAttack) return;
        const dx = e.clientX - orbitDragRef.current.lastX;
        const dy = e.clientY - orbitDragRef.current.lastY;
        if (Math.hypot(dx, dy) > 2) {
          orbitDragRef.current.moved = true;
          orbitDragRef.current.lastX = e.clientX;
          orbitDragRef.current.lastY = e.clientY;
          arenaSceneRef.current?.adjustCameraOrbit(dx * 0.0055, dy * 0.004, 0);
          if (!isOrbitModified) setIsOrbitModified(true);
        }
      }}
      onPointerUp={() => {
        orbitDragRef.current.active = false;
      }}
      onPointerCancel={() => {
        orbitDragRef.current.active = false;
      }}
      onWheel={(e) => {
        if (duel.winner || showExtraModal || graveyardModalSide || showLogDrawer) return;
        const zoomStep = e.deltaY > 0 ? 0.08 : -0.08;
        arenaSceneRef.current?.adjustCameraOrbit(0, 0, zoomStep);
        if (!isOrbitModified) setIsOrbitModified(true);
      }}
      onDoubleClick={(e) => {
        const picked = arenaSceneRef.current?.pickMonsterZoneAtClientPoint(e.clientX, e.clientY);
        if (!picked) return;
        const slot =
          picked.owner === 'player'
            ? player.monsters[picked.zoneIndex]
            : opponent.monsters[picked.zoneIndex];
        if (slot && !slot.faceDown) {
          triggerInspectHologram3D(picked.owner, picked.zoneIndex, slot.cardId);
        }
      }}
    >
      {/* 1. Master Duel 3D Solid-Vision Canvas */}
      <HoloArenaCanvas
        duelState={duel}
        cinematicCam={settings.cinematicCam}
        reducedMotion={settings.reducedMotion}
        companion={companion}
        sceneHandleRef={arenaSceneRef}
      />

      {/* 1b. Low-LP Peripheral Crimson Danger Vignette (<= 2000 LP, zero backdrop-blur) */}
      {!duel.winner && player.lp > 0 && player.lp <= 2000 && (
        <div
          aria-hidden="true"
          data-testid="low-lp-vignette"
          className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(225,29,72,0.34)_100%)]"
        />
      )}

      {/* 2. Luminous Animated SVG Targeting Arrow & Lock-On Reticle */}
      {targetingArrowCoords && (
        <svg
          data-testid="targeting-arrow-svg"
          className="fixed inset-0 z-50 pointer-events-none w-full h-full"
        >
          <defs>
            <marker
              id="attack-arrowhead"
              markerWidth="11"
              markerHeight="8"
              refX="9"
              refY="4"
              orient="auto"
            >
              <polygon
                points="0 0, 11 4, 0 8"
                fill={targetingArrowCoords.locked ? '#facc15' : '#f43f5e'}
              />
            </marker>
          </defs>
          {/* Outer glowing plasma sheath */}
          <path
            d={targetingArrowCoords.path}
            fill="none"
            stroke={targetingArrowCoords.locked ? 'rgba(250, 204, 21, 0.38)' : 'rgba(244, 63, 94, 0.35)'}
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Inner animated energy flow */}
          <path
            d={targetingArrowCoords.path}
            fill="none"
            stroke={targetingArrowCoords.locked ? '#facc15' : '#f43f5e'}
            strokeWidth="5"
            strokeDasharray="12 6"
            strokeLinecap="round"
            markerEnd="url(#attack-arrowhead)"
            className="animate-target-arrow"
          />
          {/* Lock-On Target Reticle */}
          {targetingArrowCoords.locked && (
            <g transform={`translate(${targetingArrowCoords.endX}, ${targetingArrowCoords.endY})`}>
              <circle
                r="22"
                fill="none"
                stroke="#facc15"
                strokeWidth="2.5"
                strokeDasharray="8 5"
              />
              <circle r="6" fill="#fef08a" />
            </g>
          )}
        </svg>
      )}

      {/* 2b. Diagonal Lightning Slash Screen Wipe on Turn & Phase Changes */}
      {lightningSlash && !duel.winner && (
        <div
          key={`slash_${lightningSlash.key}`}
          data-testid="lightning-slash-overlay"
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
        >
          <div
            className={`animate-lightning-slash w-[140vw] h-20 flex items-center justify-center ${
              lightningSlash.tone === 'cyan'
                ? 'bg-gradient-to-r from-transparent via-cyan-300/75 to-transparent shadow-[0_0_55px_rgba(34,211,238,0.9)]'
                : lightningSlash.tone === 'crimson'
                  ? 'bg-gradient-to-r from-transparent via-rose-400/75 to-transparent shadow-[0_0_55px_rgba(244,63,94,0.9)]'
                  : 'bg-gradient-to-r from-transparent via-amber-300/75 to-transparent shadow-[0_0_55px_rgba(250,204,21,0.9)]'
            }`}
          >
            <div className="w-full h-1.5 bg-white shadow-[0_0_24px_#ffffff]" />
          </div>
        </div>
      )}

      {/* 2c. Dramatic Slow-Motion Lethal Final Blow Overlay */}
      {lethalSlowMo && (
        <div
          key={`slowmo_${lethalSlowMo.key}`}
          data-testid="lethal-slowmo-banner"
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
        >
          <div className="animate-lethal-slowmo px-10 py-4 bg-gradient-to-r from-transparent via-[#1c0c02]/95 to-transparent border-y-2 border-amber-300 text-center shadow-[0_0_70px_rgba(250,204,21,0.75)]">
            <div className="font-mono-num text-xs font-bold tracking-[0.35em] text-cyan-300 uppercase mb-1">
              RALENTI DRAMATIQUE · IMPACT FATAL
            </div>
            <div className="font-display text-4xl sm:text-6xl font-black tracking-[0.2em] text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-300 to-amber-500">
              COUP FINAL !
            </div>
            <div className="text-xs font-display font-bold text-amber-100 mt-1">
              {lethalSlowMo.sub}
            </div>
          </div>
        </div>
      )}

      {/* 3. Live 3D Physical Placement Guidance Banner (No flat 2D card ghost — card lives in 3D!) */}
      {dragHand?.isDragging && draggingCardDef && (
        <div
          data-testid="drag-3d-banner"
          className="fixed inset-x-0 top-[68px] z-40 pointer-events-none flex justify-center px-3"
        >
          <div
            className={`px-3.5 sm:px-5 py-1.5 rounded-lg border font-display text-[11px] sm:text-xs font-bold tracking-wider shadow-xl transition-colors text-center ${
              hoverDropZone
                ? 'bg-[#1a1305]/95 border-amber-300 text-amber-200 shadow-[0_0_24px_rgba(250,204,21,0.45)]'
                : 'bg-[#081224]/92 border-cyan-400/70 text-cyan-200'
            }`}
          >
            {hoverDropZone
              ? `CASE 3D VERROUILLÉE (${
                  hoverDropZone.kind === 'MONSTER'
                    ? `ZONE MONSTRE ${hoverDropZone.index + 1}`
                    : hoverDropZone.kind === 'FIELD'
                      ? 'ZONE TERRAIN'
                      : `ZONE MAGIE/PIÈGE ${hoverDropZone.index + 1}`
                }) — Relâchez pour ${
                  draggingCardDef.category === 'MONSTER'
                    ? isMobile && mobileDragPosture === 'DEF'
                      ? 'poser en DÉF'
                      : 'invoquer en ATK'
                    : 'poser'
                } ${draggingCardDef.name} !`
              : isMobile
                ? `GLISSER 3D : ${draggingCardDef.name} — Glissez vers le plateau (${
                    mobileDragPosture === 'DEF' ? 'Mode Poser DÉF' : 'Mode Invoquer ATK'
                  })`
                : `CARTE 3D EN MAIN : ${draggingCardDef.name} — Posez-la sur une case illuminée du plateau (Shift = Poser DÉF)`}
          </div>
        </div>
      )}

      {/* 3b. Fighting-Game 2D Screen Impact Flash & Hit-Sparks Overlay */}
      {impactFlash && !duel.winner && (
        <div
          key={`flash_${impactFlash.key}`}
          className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center overflow-hidden"
        >
          <div
            className={`animate-impact-flash absolute inset-0 ${
              impactFlash.tone === 'gold'
                ? 'bg-[radial-gradient(circle_at_center,rgba(254,240,138,0.42)_0%,rgba(234,179,8,0.16)_45%,transparent_75%)]'
                : impactFlash.tone === 'crimson'
                  ? 'bg-[radial-gradient(circle_at_center,rgba(251,113,133,0.42)_0%,rgba(225,29,72,0.18)_45%,transparent_75%)]'
                  : 'bg-[radial-gradient(circle_at_center,rgba(103,232,249,0.4)_0%,rgba(14,165,233,0.16)_45%,transparent_75%)]'
            }`}
          />
          <img
            src={impactFlash.heavy ? vfxImpactHitsparksUrl : vfxEnergyWaveUrl}
            alt=""
            aria-hidden="true"
            style={{
              WebkitMaskImage: 'radial-gradient(circle, black 42%, transparent 74%)',
              maskImage: 'radial-gradient(circle, black 42%, transparent 74%)',
            }}
            className="animate-impact-flash w-[560px] h-[560px] object-contain mix-blend-screen"
          />
        </div>
      )}

      {/* 3c. Fighting-Game Kinetic Hit Callout Banner */}
      {hitCallout && !duel.winner && !turnBanner && (
        <div
          key={`callout_${hitCallout.key}`}
          data-testid="hit-callout"
          className="fixed inset-x-0 top-[20%] z-50 pointer-events-none flex justify-center px-4"
        >
          <div
            className={`animate-hit-callout px-8 py-2 border-y-2 text-center shadow-[0_0_40px_rgba(0,0,0,0.9)] ${
              hitCallout.tone === 'gold'
                ? 'bg-gradient-to-r from-transparent via-[#2b1b04]/95 to-transparent border-amber-300'
                : hitCallout.tone === 'crimson'
                  ? 'bg-gradient-to-r from-transparent via-[#340713]/95 to-transparent border-rose-400'
                  : 'bg-gradient-to-r from-transparent via-[#061d34]/95 to-transparent border-cyan-300'
            }`}
          >
            <div
              className={`font-display text-2xl sm:text-4xl font-black tracking-[0.16em] ${
                hitCallout.tone === 'gold'
                  ? 'text-amber-300 drop-shadow-[0_0_16px_rgba(250,204,21,0.8)]'
                  : hitCallout.tone === 'crimson'
                    ? 'text-rose-300 drop-shadow-[0_0_16px_rgba(244,63,94,0.85)]'
                    : 'text-cyan-200 drop-shadow-[0_0_16px_rgba(34,211,238,0.8)]'
              }`}
            >
              {hitCallout.title}
            </div>
            <div className="font-mono-num text-xs font-bold text-white/95 tracking-wider">
              {hitCallout.sub}
            </div>
          </div>
        </div>
      )}

      {/* 4. Master Duel Full-Screen Turn Pop-Up Banner (~1.2s, zero backdrop-blur over WebGL) */}
      {turnBanner && !duel.winner && (
        <div
          key={`turn_${turnBanner.key}`}
          data-testid="turn-banner"
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden"
        >
          <div
            className={`animate-turn-backdrop absolute inset-0 ${
              turnBanner.isPlayer
                ? 'bg-gradient-to-b from-[#050914]/75 via-[#0a1733]/65 to-[#050914]/75'
                : 'bg-gradient-to-b from-[#12040a]/75 via-[#2e0a18]/65 to-[#12040a]/75'
            }`}
          />
          <div
            className={`animate-turn-ribbon relative w-full py-6 sm:py-8 border-y-2 shadow-[0_0_75px_rgba(0,0,0,0.92)] flex flex-col items-center justify-center ${
              turnBanner.isPlayer
                ? 'bg-gradient-to-r from-[#060c1a]/85 via-[#0c1d42]/95 to-[#060c1a]/85 border-amber-300 shadow-[0_0_42px_rgba(250,204,21,0.32)]'
                : 'bg-gradient-to-r from-[#16050c]/85 via-[#3d0c1e]/95 to-[#16050c]/85 border-rose-400 shadow-[0_0_42px_rgba(244,63,94,0.38)]'
            }`}
          >
            <div className="flex flex-col items-center text-center px-6">
              <div
                className={`font-mono-num text-xs sm:text-sm font-bold tracking-[0.34em] uppercase mb-1.5 ${
                  turnBanner.isPlayer ? 'text-cyan-300' : 'text-amber-300'
                }`}
              >
                TOUR {turnBanner.turn} · {turnBanner.duelistName.toUpperCase()}
              </div>
              <div
                className={`font-display text-4xl sm:text-6xl font-black tracking-[0.2em] ${
                  turnBanner.isPlayer
                    ? 'text-transparent bg-clip-text bg-gradient-to-b from-[#fef9c3] via-[#facc15] to-[#d97706] drop-shadow-[0_4px_24px_rgba(250,204,21,0.55)]'
                    : 'text-transparent bg-clip-text bg-gradient-to-b from-[#ffe4e6] via-[#fb7185] to-[#e11d48] drop-shadow-[0_4px_24px_rgba(244,63,94,0.55)]'
                }`}
              >
                {turnBanner.isPlayer ? 'VOTRE TOUR' : 'TOUR ADVERSE'}
              </div>
              <div
                className={`mt-2 h-[2px] w-64 bg-gradient-to-r from-transparent ${
                  turnBanner.isPlayer ? 'via-amber-300' : 'via-rose-400'
                } to-transparent`}
              />
            </div>
          </div>
        </div>
      )}

      {/* 4b. Animated Phase Banner Overlay (intra-turn transitions) */}
      {phaseBanner && !turnBanner && !duel.winner && (
        <div
          key={`phase_${phaseBanner.key}`}
          className="fixed inset-x-0 top-[24%] z-40 pointer-events-none flex justify-center"
        >
          <div className="animate-phase-banner px-10 py-2.5 bg-gradient-to-r from-transparent via-[#0b1326]/95 to-transparent border-y-2 border-amber-400/80 text-center">
            <div className="font-display text-2xl sm:text-3xl font-black tracking-[0.22em] text-amber-300">
              {phaseBanner.text}
            </div>
            <div className="text-[11px] font-mono-num tracking-[0.18em] text-cyan-300">
              {phaseBanner.sub}
            </div>
          </div>
        </div>
      )}

      {/* 4c. Tactile Floating LP Damage & Heal Pop-Up Numbers */}
      {floatingNumbers.map((num) => (
        <div
          key={`float_${num.id}`}
          data-testid="floating-damage"
          className={`fixed z-50 pointer-events-none animate-floating-damage font-mono-num text-2xl sm:text-4xl font-black tracking-tight drop-shadow-[0_4px_14px_rgba(0,0,0,0.9)] ${
            num.side === 'opponent'
              ? 'top-[13%] left-1/2 -translate-x-1/2'
              : 'bottom-[24%] left-1/2 -translate-x-1/2'
          } ${num.delta < 0 ? 'text-rose-400' : 'text-emerald-300'}`}
        >
          {num.label}
        </div>
      ))}

      {/* 4d. Centered Animated Digital LP Loss Pop-Up (1.85s–2.65s smooth drain + Mob Psycho 100 psychic tension & telekinetic aura) */}
      {lpLossPopup && (() => {
        const psychoPct = Math.min(100, Math.round(lpLossPopup.progress01 * 100));
        const tremorPx =
          settings.reducedMotion || lpLossPopup.progress01 >= 1
            ? 0
            : Math.sin(lpLossPopup.progress01 * 55) * (1.2 + lpLossPopup.progress01 * 3.5);
        return (
          <div
            key={`lploss_${lpLossPopup.key}`}
            data-testid="lp-loss-popup"
            className="fixed inset-x-0 top-[33%] z-50 pointer-events-none flex justify-center px-4"
          >
            <div
              style={{
                transform: tremorPx ? `translate3d(${tremorPx.toFixed(1)}px, ${(-tremorPx * 0.5).toFixed(1)}px, 0)` : undefined,
              }}
              className={`animate-lp-popup duel-disk-lp-chassis relative overflow-hidden px-6 sm:px-9 py-4 rounded-2xl border-2 text-center min-w-[295px] sm:min-w-[395px] ${
                lpLossPopup.isLethal
                  ? 'border-rose-500 shadow-[0_0_70px_rgba(244,63,94,0.9)]'
                  : lpLossPopup.isCritical
                    ? 'border-amber-400 shadow-[0_0_60px_rgba(245,158,11,0.8)]'
                    : lpLossPopup.side === 'player'
                      ? 'border-rose-400/90 shadow-[0_0_55px_rgba(244,63,94,0.7)]'
                      : 'border-cyan-300/90 shadow-[0_0_55px_rgba(34,211,238,0.7)]'
              }`}
            >
              {/* Telekinetic Neon Halo Backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 opacity-35 bg-[radial-gradient(circle_at_center,rgba(217,70,239,0.55)_0%,rgba(34,211,238,0.25)_45%,transparent_72%)]"
              />
              <div className="relative z-10 flex items-center justify-between gap-3 text-[11px] font-display font-bold uppercase tracking-widest mb-1">
                <span
                  className={
                    lpLossPopup.side === 'player' ? 'text-rose-300' : 'text-cyan-300'
                  }
                >
                  {lpLossPopup.side === 'player' ? 'IMPACT SUR VOS LP' : `IMPACT SUR ${lpLossPopup.duelistName}`}
                </span>
                <span
                  data-testid="lp-loss-delta"
                  className="px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/70 font-mono-num text-rose-200 font-black"
                >
                  {lpLossPopup.delta} LP
                </span>
              </div>

              <div
                data-testid="lp-loss-counter"
                className={`relative z-10 font-mono-num text-4xl sm:text-6xl font-black tracking-tight my-1 ${
                  lpLossPopup.isLethal
                    ? 'text-rose-400 drop-shadow-[0_0_26px_rgba(244,63,94,0.98)]'
                    : lpLossPopup.isCritical
                      ? 'text-amber-300 drop-shadow-[0_0_22px_rgba(250,204,21,0.92)]'
                      : 'text-white drop-shadow-[0_0_20px_rgba(217,70,239,0.85)]'
                }`}
              >
                LP {lpLossPopup.displayLp}
              </div>

              {/* Progressive Digital Gauge Drain Bar */}
              <div className="relative z-10 w-full h-3 rounded-full bg-slate-950 border border-amber-400/40 overflow-hidden mt-2">
                <div
                  className="absolute inset-y-0 left-0 bg-rose-400/40 transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (lpLossPopup.fromLp / 8000) * 100))}%`,
                  }}
                />
                <div
                  className={`relative h-full transition-all duration-75 ${
                    lpLossPopup.isCritical || lpLossPopup.isLethal
                      ? 'bg-gradient-to-r from-rose-600 via-fuchsia-500 to-amber-300'
                      : 'bg-gradient-to-r from-cyan-500 via-fuchsia-400 to-yellow-200'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (lpLossPopup.displayLp / 8000) * 100))}%`,
                  }}
                />
              </div>

              <div className="relative z-10 mt-1.5 flex items-center justify-between text-[10px] font-mono-num text-slate-300">
                <span>AVANT : {lpLossPopup.fromLp} LP</span>
                <span
                  data-testid="lp-loss-psycho-percent"
                  className="px-2 py-0.5 rounded bg-fuchsia-500/25 border border-fuchsia-400/75 text-fuchsia-200 font-black shadow-[0_0_12px_rgba(217,70,239,0.5)]"
                >
                  ⚡ TENSION {psychoPct}%
                </span>
                <span className="text-amber-300 font-bold">
                  {lpLossPopup.isLethal
                    ? 'ZÉRO LP — DÉFAITE !'
                    : lpLossPopup.isCritical
                      ? 'SEUIL CRITIQUE < 2000 LP'
                      : `CIBLE : ${lpLossPopup.toLp} LP`}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. Enhanced Boss Monster / Egyptian God / Exodia 3D Hologram Cut-In */}
      {aceCutIn && (() => {
        const cutInBp = getHoloSculptBlueprint(aceCutIn.card);
        const isGod = aceCutIn.card.attribute === 'DIVIN' || aceCutIn.card.holoForm === 'god';
        return (
          <div
            key={`ace_${aceCutIn.key}`}
            data-testid="boss-cutin-3d"
            className="fixed inset-x-0 top-[28%] z-50 pointer-events-none flex justify-center px-3"
          >
            <div
              className={`animate-ace-cutin relative max-w-2xl w-full flex items-center gap-4 px-5 sm:px-8 py-3.5 rounded-xl border-y-2 shadow-[0_0_65px_rgba(234,179,8,0.55)] overflow-hidden ${
                isGod
                  ? 'bg-gradient-to-r from-[#1c1102]/95 via-[#2e1c04]/98 to-[#1c1102]/95 border-amber-300'
                  : 'bg-gradient-to-r from-[#060f22]/95 via-[#0b1b3b]/98 to-[#060f22]/95 border-cyan-300'
              }`}
            >
              <div className="shrink-0 relative">
                <CardVisual card={aceCutIn.card} size="xs" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                  <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-display text-[9px] font-black tracking-widest uppercase">
                    {isGod ? 'INVOCATION DIVINE 3D' : 'SOLID-VISION BOSS 3D'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 font-mono-num text-[9.5px] font-bold text-cyan-200 truncate">
                    {cutInBp.sculptTitle}
                  </span>
                </div>
                <div className="font-display text-xl sm:text-3xl font-black text-white tracking-wide truncate">
                  {aceCutIn.card.name}
                </div>
                <div className="text-[11px] sm:text-xs text-amber-200/95 italic line-clamp-1 mt-0.5">
                  « {cutInBp.loreHighlight} »
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-mono-num">
                  {aceCutIn.card.atk !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-black">
                      ATK {aceCutIn.card.atk} / DEF {aceCutIn.card.def ?? 0}
                    </span>
                  )}
                  <span className="text-cyan-300 font-display font-bold">
                    Attaque 3D : {cutInBp.attackName}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 6. Main Tactical HUD Overlay (NO backdrop-blur over WebGL) */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between pointer-events-none">
        {/* TOP BAR — Opponent Fighting-Game LP Bar, Phase Stepper & Compact Controls */}
        <header
          data-arena-universe={activeArenaTheme.canonicalId}
          className={`pointer-events-auto flex items-center justify-between gap-2 px-2.5 sm:px-5 py-1.5 sm:py-2 transition-colors duration-300 ${activeArenaTheme.hud.headerClass}`}
        >
          {/* Opponent Fighting-Game LP Bar with Symmetrical Duel Disk Chassis & Avatar Medallion */}
          <div
            data-testid="opponent-duel-disk-chassis"
            className="duel-disk-lp-chassis px-3 py-1.5 rounded-xl border border-rose-500/45 flex items-center gap-2 sm:gap-2.5 min-w-[155px] sm:min-w-[295px]"
          >
            <div
              aria-hidden="true"
              className="hidden sm:flex w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 via-red-700 to-slate-950 border border-amber-300/80 items-center justify-center font-display text-xs font-black text-amber-200 shadow-[0_0_12px_rgba(244,63,94,0.45)] shrink-0"
            >
              {opponent.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-xs sm:text-sm font-bold text-rose-200 truncate">
                  {opponent.name}
                </span>
                <span
                  data-testid="opponent-lp"
                  className="font-mono-num text-base sm:text-xl font-black text-amber-300 tracking-tight"
                >
                  LP {displayOppLp}
                </span>
              </div>
              <div className="relative w-full h-2.5 rounded-sm bg-slate-950 border border-rose-500/50 overflow-hidden mt-0.5 shadow-inner">
                {/* Delayed trailing white/rose damage drain bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-rose-200/85 transition-all duration-500 ease-out"
                  style={{ width: `${Math.max(0, Math.min(100, (ghostOppLp / opponent.maxLp) * 100))}%` }}
                />
                {/* Live current LP bar */}
                <div
                  className="relative h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (opponent.lp / opponent.maxLp) * 100))}%` }}
                />
              </div>
              <div className="flex items-center gap-2.5 mt-0.5 text-[10px] text-slate-300 font-mono-num">
                <span>Main {opponent.hand.length}</span>
                <span>Deck {opponent.deck.length}</span>
                <button
                  type="button"
                  onClick={() => setGraveyardModalSide('opponent')}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  Cim. {opponent.graveyard.length}
                </button>
                {(opponent.banished?.length ?? 0) > 0 && (
                  <span className="text-fuchsia-300">Banni {opponent.banished.length}</span>
                )}
                {opponent.swordsTurnsRemaining > 0 && (
                  <span className="text-yellow-300 font-bold">
                    Épées ({opponent.swordsTurnsRemaining}t)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center Phase Stepper, Active 3D Universe Arena Switcher & Special Rules */}
          <div className="hidden md:flex flex-col items-center gap-1 min-w-0">
            <div className="flex items-center gap-1">
              <span className={`font-display text-[10.5px] font-bold mr-1 whitespace-nowrap ${activeArenaTheme.hud.turnTextClass}`}>
                TOUR {duel.turn} · {duel.activePlayer === 'player' ? 'VOTRE TOUR' : 'TOUR ADVERSE'}
              </span>
              {(['DP', 'SP', 'MP1', 'BP', 'MP2', 'EP'] as DuelPhase[]).map((ph) => {
                const active = duel.phase === ph;
                return (
                  <span
                    key={ph}
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-display font-bold border transition-colors ${
                      active
                        ? activeArenaTheme.hud.phaseActiveClass
                        : 'bg-[#0e1628] text-slate-400 border-slate-700'
                    }`}
                  >
                    {PHASE_LABELS[ph].short}
                  </span>
                );
              })}
              {isMultiplayer && (
                <span
                  className={`ml-1.5 px-2 py-0.5 rounded text-[10.5px] font-mono-num font-bold flex items-center gap-1 border ${
                    turnSecondsLeft <= 15
                      ? 'bg-rose-950 text-rose-300 border-rose-500'
                      : 'bg-slate-900 text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {turnSecondsLeft}s
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div
                data-testid="duel-arena-universe-badge"
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-display transition-colors ${activeArenaTheme.hud.badgeClass}`}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <select
                  data-testid="duel-arena-switcher"
                  aria-label="Changer d'univers d'arène 3D"
                  value={duel.arenaSkin}
                  onChange={(e) => {
                    const nextSkin = e.target.value as ArenaSkinId;
                    soundEngine.playHoloHumZoom(2);
                    setDuel((prev) => ({ ...prev, arenaSkin: nextSkin }));
                  }}
                  className={`bg-transparent font-display font-bold text-[9.5px] max-w-[130px] xl:max-w-[155px] truncate focus:outline-none cursor-pointer ${activeArenaTheme.hud.selectTextClass}`}
                >
                  {ALL_UNIVERSE_ARENAS.map((skinId) => (
                    <option key={skinId} value={skinId} className="bg-[#091224] text-amber-200">
                      {ARENA_UNIVERSE_LABELS[skinId].title}
                    </option>
                  ))}
                </select>
              </div>
              <div
                data-testid="duel-epic-music-badge"
                className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[#180d2c] border border-amber-400/55 text-[9.5px] font-display text-amber-200"
              >
                {settings.musicEnabled ? (
                  <span
                    data-testid="duel-epic-music-eq"
                    aria-hidden="true"
                    className="flex items-end gap-[1.5px] h-2.5"
                  >
                    <span className="w-[2px] h-1.5 bg-amber-400 animate-pulse" />
                    <span className="w-[2px] h-2.5 bg-cyan-300 animate-bounce" />
                    <span className="w-[2px] h-1 bg-fuchsia-400 animate-pulse" />
                  </span>
                ) : (
                  <Music className="w-3 h-3 text-slate-500 shrink-0" />
                )}
                <select
                  data-testid="duel-epic-music-switcher"
                  aria-label="Choisir l'hymne musical épique du combat"
                  value={epicTrackId}
                  onChange={(e) => {
                    const nextTrack = e.target.value as EpicCombatTrackId;
                    setEpicTrackId(nextTrack);
                    soundEngine.setEpicCombatTrack(nextTrack);
                  }}
                  className="bg-transparent text-amber-200 font-display font-bold text-[9.5px] max-w-[130px] xl:max-w-[155px] truncate focus:outline-none cursor-pointer"
                >
                  <option value="auto_epic" className="bg-[#091224] text-cyan-200">
                    ⚡ OST Épique Dynamique (Auto)
                  </option>
                  {(
                    Object.keys(EPIC_COMBAT_MUSIC_TRACKS) as Array<
                      Exclude<EpicCombatTrackId, 'auto_epic'>
                    >
                  ).map((trackKey) => (
                    <option key={trackKey} value={trackKey} className="bg-[#091224] text-amber-200">
                      🎵 {EPIC_COMBAT_MUSIC_TRACKS[trackKey].title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Raid Rule / Magnetic Field / Puzzle subtitle */}
            {duel.specialRule !== 'NONE' && (
              <div className="text-[10px] font-display text-amber-300">
                {duel.specialRule === 'DOUBLE_DRAW'
                  ? 'Règle Raid : Double Pioche (2 cartes / tour)'
                  : `Champ Magnétique : Attribut ${duel.magneticAttribute} (+500 ATK/DEF)`}
              </div>
            )}
            {duel.puzzleTitle && (
              <div className="flex items-center gap-2 text-[11px] font-display text-amber-200">
                <span>{duel.puzzleTitle}</span>
                {puzzleHint && (
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 text-[10px] cursor-pointer"
                  >
                    {showHint ? 'Masquer Indice' : 'Indice Puzzle'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Quick Audio / Cam / Free 3D Orbit Reset / Mobile Mode / Fullscreen / Log / Pause Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="duel-camera-preset-btn"
              onClick={cycleCameraPreset}
              aria-label="Changer d'angle de caméra 3D"
              title="Changer d'angle de caméra 3D (Raccourci : C)"
              className="px-1.5 py-1.5 rounded border bg-[#0f182c] hover:border-amber-300 border-amber-400/50 text-amber-200 cursor-pointer flex items-center gap-1 text-[10px] font-display font-bold transition-all whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="hidden lg:inline">
                {CAMERA_PRESET_CYCLE.find((p) => p.id === cameraPreset)?.label ?? 'Tactique'}
              </span>
            </button>
            <button
              type="button"
              data-testid="duel-reset-camera-3d"
              onClick={resetCameraView3D}
              aria-label="Réinitialiser la caméra 3D libre"
              title="Orbite libre : glissez le fond de l'arène ou double-cliquez sur un monstre pour zoomer son hologramme 3D (Cliquez ici pour réinitialiser la vue)"
              className={`px-1.5 py-1.5 rounded border cursor-pointer flex items-center gap-1 text-[10px] font-display font-bold transition-all whitespace-nowrap ${
                inspectedHolo3D || isOrbitModified
                  ? 'bg-amber-400/25 border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                  : 'bg-[#0f182c] border-cyan-500/40 text-cyan-200 hover:border-cyan-300'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className={inspectedHolo3D || isOrbitModified ? 'inline' : 'hidden 2xl:inline'}>
                {inspectedHolo3D ? 'Quitter Zoom 3D' : isOrbitModified ? 'Réinit. 3D' : 'Caméra 3D'}
              </span>
            </button>
            <button
              type="button"
              data-testid="duel-toggle-mobile"
              onClick={() => {
                soundEngine.playMechanicalClick(1.06);
                onUpdateSettings({ mobileMode: !settings.mobileMode });
              }}
              aria-label={isMobile ? 'Mode Mobile actif' : 'Activer le Mode Mobile'}
              title="Basculer le Mode Mobile (Interface Téléphone)"
              className={`px-1.5 py-1.5 rounded border cursor-pointer flex items-center gap-1 text-[10px] font-display font-bold whitespace-nowrap ${
                isMobile
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                  : 'bg-[#0f182c] border-slate-700 text-slate-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="hidden 2xl:inline">Mobile</span>
            </button>
            {onToggleFullscreen && (
              <button
                type="button"
                data-testid="duel-toggle-fullscreen"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.12);
                  onToggleFullscreen();
                }}
                aria-label={isFullscreenMode ? 'Quitter le Mode Plein Écran' : 'Activer le Mode Plein Écran'}
                title="Basculer le Mode Plein Écran (Raccourci : F)"
                className={`px-1.5 py-1.5 rounded border cursor-pointer flex items-center gap-1 text-[10px] font-display font-bold whitespace-nowrap ${
                  isFullscreenMode
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                    : 'bg-[#0f182c] border-slate-700 text-slate-300'
                }`}
              >
                {isFullscreenMode ? (
                  <Minimize2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="hidden 2xl:inline">
                  {isFullscreenMode ? 'Quitter' : 'Plein Écran'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
              aria-label={settings.sfxEnabled ? 'Couper les effets sonores' : 'Activer les effets sonores'}
              title="Effets sonores"
              className={`p-1.5 rounded border cursor-pointer ${
                settings.sfxEnabled
                  ? 'bg-[#0f182c] border-cyan-500/45 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              {settings.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
              aria-label={settings.musicEnabled ? 'Couper la musique' : 'Activer la musique'}
              title="Musique adaptative"
              className={`p-1.5 rounded border cursor-pointer ${
                settings.musicEnabled
                  ? 'bg-[#0f182c] border-amber-500/45 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ cinematicCam: !settings.cinematicCam })}
              aria-label="Basculer la caméra cinématique Boss"
              title="Caméra cinématique Boss"
              className={`hidden sm:inline-flex p-1.5 rounded border cursor-pointer ${
                settings.cinematicCam
                  ? 'bg-[#0f182c] border-amber-500/45 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-500'
              }`}
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick(1.0);
                setShowPhaseHelper((v) => !v);
              }}
              aria-label={showPhaseHelper ? 'Masquer le guide de phase' : 'Afficher le guide de phase'}
              title="Guide tactique de phase"
              className={`p-1.5 rounded border cursor-pointer flex items-center gap-1 text-[11px] font-display font-bold ${
                showPhaseHelper
                  ? 'bg-[#0f1c33] border-cyan-400/70 text-cyan-200'
                  : 'bg-[#0f182c] border-slate-700 text-slate-400'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden lg:inline">Guide</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogDrawer((v) => !v)}
              aria-label="Journal du duel"
              className="p-1.5 rounded bg-[#0f182c] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <ScrollText className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowPauseModal(true)}
              aria-label="Menu Pause"
              className="p-1.5 rounded bg-[#0f182c] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 3D Hologram Close-Up Inspector HUD Banner (triggered on Double-Click / "3D" button) */}
        {inspectedHolo3D && !duel.winner && (
          <div
            data-testid="holo-3d-inspector-banner"
            className="pointer-events-auto mx-auto mt-1.5 px-3.5 sm:px-5 py-2 rounded-xl bg-[#071124]/96 border-2 border-amber-300 shadow-[0_0_36px_rgba(250,204,21,0.4)] max-w-3xl w-[94%] flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-10 h-14 rounded overflow-hidden border border-amber-300 shrink-0">
                <CardArtwork card={inspectedHolo3D.card} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-display text-[9px] font-black uppercase">
                    INSPECTION HOLOGRAMME 3D · RELIEF 2.5D
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-cyan-300 truncate">
                    {inspectedHolo3D.blueprint.sculptTitle}
                  </span>
                </div>
                <div className="font-display text-sm sm:text-base font-black text-white truncate">
                  {inspectedHolo3D.card.name}
                </div>
                <div className="text-[10.5px] text-amber-100/95 line-clamp-1">
                  {inspectedHolo3D.blueprint.loreHighlight}
                </div>
                <div className="text-[9.5px] font-mono-num text-cyan-200 mt-0.5">
                  Attaque 3D Signature : <strong className="text-amber-300">{inspectedHolo3D.blueprint.attackName}</strong> · Glissez pour orbiter à 360°
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.1);
                  arenaSceneRef.current?.adjustCameraOrbit(-0.28, 0, 0);
                }}
                className="px-2 py-1 rounded bg-[#0e1b36] hover:bg-cyan-950 border border-cyan-400/60 text-[10px] font-display font-bold text-cyan-200 cursor-pointer"
              >
                ◀ Orbite
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.1);
                  arenaSceneRef.current?.adjustCameraOrbit(0.28, 0, 0);
                }}
                className="px-2 py-1 rounded bg-[#0e1b36] hover:bg-cyan-950 border border-cyan-400/60 text-[10px] font-display font-bold text-cyan-200 cursor-pointer"
              >
                Orbite ▶
              </button>
              <button
                type="button"
                data-testid="close-holo-3d-inspector"
                onClick={clearInspectHologram3D}
                className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Quitter 3D
              </button>
            </div>
          </div>
        )}

        {/* Mobile Mode Tactical Quick Bar (Tour, Phase Stepper, Terrain, Extra Deck, Cimetière) */}
        {isMobile && (
          <div
            data-testid="mobile-tactical-bar"
            className="pointer-events-auto px-2.5 py-1 bg-[#081020]/95 border-b border-cyan-500/35 flex items-center justify-between gap-1.5 overflow-x-auto text-[10px]"
          >
            <div className="flex items-center gap-1 shrink-0">
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-display font-black">
                T{duel.turn} · {duel.phase}
              </span>
              <span className="font-display font-bold text-cyan-200">
                {duel.activePlayer === 'player' ? 'À VOUS' : 'IA'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="mobile-extra-btn"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.1);
                  setShowExtraModal(true);
                }}
                className={`px-2 py-0.5 rounded border font-display font-bold flex items-center gap-1 cursor-pointer ${
                  availableExtraSummons.length > 0
                    ? 'bg-amber-400 text-slate-950 border-white font-black'
                    : 'bg-[#130b24] border-purple-400/50 text-purple-200'
                }`}
              >
                <Layers className="w-3 h-3" />
                Extra ({player.extraDeck.length})
                {availableExtraSummons.length > 0 && ` · PRÊT`}
              </button>
              <button
                type="button"
                onClick={() => setGraveyardModalSide('player')}
                className="px-2 py-0.5 rounded bg-[#0d1629] border border-amber-400/45 font-mono-num text-amber-300 cursor-pointer"
              >
                Cim. ({player.graveyard.length})
              </button>
              {player.fieldSpell && (
                <button
                  type="button"
                  onClick={() => setInspectedCard(getCard(player.fieldSpell!.cardId))}
                  className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/55 font-display text-emerald-200 cursor-pointer truncate max-w-[100px]"
                >
                  Terrain: {getCard(player.fieldSpell.cardId).name}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Phase Objective Ribbon + One-Click Recommended Action CTA */}
        {showPhaseHelper && !inspectedHolo3D && !dragHand?.isDragging && !(isMobile && inspectedCard) && (
          <div
            data-testid="phase-objective-ribbon"
            className={`pointer-events-auto mx-auto ${
              isMobile ? 'mt-0.5 px-2.5 py-1 text-[10px]' : 'mt-1.5 px-3 py-1 text-xs'
            } rounded-lg bg-[#081224]/95 border border-cyan-400/60 text-cyan-100 max-w-4xl flex flex-nowrap items-center justify-between gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.65)]`}
          >
            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-display text-[9.5px] font-black tracking-wider shrink-0">
                {phaseObjectiveGuide.phaseBadge}
              </span>
              <span className="font-display font-bold text-amber-300 text-[11px] shrink-0 whitespace-nowrap">
                {phaseObjectiveGuide.headline}
              </span>
              <span className="hidden md:inline text-[11px] text-cyan-200/90 leading-snug truncate">
                · {phaseObjectiveGuide.subline}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {phaseObjectiveGuide.recommendedLabel && phaseObjectiveGuide.recommendedAction !== 'NONE' && (
                <button
                  type="button"
                  data-testid="phase-objective-cta"
                  onClick={() => {
                    if (phaseObjectiveGuide.recommendedAction === 'GO_BATTLE') handleAdvancePhase();
                    else if (phaseObjectiveGuide.recommendedAction === 'END_TURN') handleEndTurn();
                    else if (phaseObjectiveGuide.recommendedAction === 'OPEN_EXTRA') setShowExtraModal(true);
                  }}
                  className="btn-holo-sheen px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[9.5px] sm:text-[10px] font-black cursor-pointer whitespace-nowrap"
                >
                  {phaseObjectiveGuide.recommendedLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPhaseHelper(false)}
                aria-label="Fermer le bandeau d'objectif"
                className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Live Lethal Opportunity Alert Banner */}
        {isPlayerTurn && playerTactics.canWinThisTurn && !duel.winner && !inspectedHolo3D && (
          <div
            data-testid="lethal-indicator-badge"
            className="pointer-events-none mx-auto mt-1 px-3.5 py-1 rounded-lg bg-[#241604]/95 border-2 border-amber-300 text-amber-200 font-display text-[11px] font-black tracking-wide flex items-center gap-2 shadow-[0_0_24px_rgba(250,204,21,0.45)]"
          >
            <Flame className="w-3.5 h-3.5 text-amber-300" />
            <span>LÉTAL POSSIBLE CE TOUR !</span>
            <span className="font-mono-num text-cyan-200">
              ({playerTactics.maxPotentialDamage} DMG potentiels)
            </span>
          </div>
        )}

        {/* Pre-Combat Battle Preview Calculator Overlay (ATK vs ATK/DEF + Exact LP Damage + Outcome Verdict) */}
        {activeBattlePreview && activeBattlePreview.valid && isPlayerTurn && duel.phase === 'BP' && (
          <div
            data-testid="battle-preview-badge"
            className="pointer-events-none mx-auto mt-1 px-3 sm:px-4 py-1.5 rounded-xl bg-[#091022]/96 border-2 border-amber-300/90 shadow-[0_0_32px_rgba(250,204,21,0.35)] flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-2xl"
          >
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-display text-[11px] sm:text-xs font-black text-cyan-200">
                {activeBattlePreview.attackerName}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 font-mono-num text-[11px] font-black text-cyan-200">
                ATK {activeBattlePreview.attackerAtk}
              </span>
            </div>

            <span className="font-display text-xs font-black text-amber-300">VS</span>

            <div className="flex items-center gap-1.5">
              <span className="font-display text-[11px] sm:text-xs font-black text-rose-200">
                {activeBattlePreview.targetName}
              </span>
              {activeBattlePreview.targetMode !== 'DIRECT' && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/60 font-mono-num text-[11px] font-black text-rose-200">
                  {activeBattlePreview.targetMode} {activeBattlePreview.targetStat}
                </span>
              )}
            </div>

            <div
              className={`px-2 py-0.5 rounded font-display text-[10px] sm:text-[11px] font-black tracking-wider border ${
                activeBattlePreview.isLethalToOpponent
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : activeBattlePreview.verdictTone === 'emerald' || activeBattlePreview.verdictTone === 'gold'
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400'
                    : activeBattlePreview.verdictTone === 'rose'
                      ? 'bg-rose-600/30 text-rose-200 border-rose-400'
                      : 'bg-slate-800 text-amber-200 border-amber-400/50'
              }`}
            >
              {activeBattlePreview.verdictLabel}
            </div>

            {(activeBattlePreview.opponentLpDamage > 0 || activeBattlePreview.attackerLpRecoil > 0) && (
              <span
                className={`font-mono-num text-[11px] sm:text-xs font-black ${
                  activeBattlePreview.opponentLpDamage > 0 ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {activeBattlePreview.opponentLpDamage > 0
                  ? `-${activeBattlePreview.opponentLpDamage} LP ADVERSE`
                  : `-${activeBattlePreview.attackerLpRecoil} LP ALLIÉ`}
              </span>
            )}
          </div>
        )}

        {/* Simplified Step-by-Step Visual Opponent & Duel Action Feed (Right Edge) */}
        {recentVisualActions.length > 0 && !showLogDrawer && !duel.winner && (
          <aside
            data-testid="visual-action-feed"
            className="hidden xl:flex fixed right-3 top-28 z-20 w-[238px] flex-col gap-1.5 pointer-events-auto"
          >
            <div className="px-2.5 py-1 rounded bg-[#070d1c]/92 border border-amber-500/40 flex items-center justify-between">
              <span className="font-display text-[10px] font-black tracking-wider text-amber-300 uppercase">
                Journal Visuel Étape par Étape
              </span>
              <span className="font-mono-num text-[10px] text-cyan-300">
                {duel.replayEvents.length} act.
              </span>
            </div>
            {recentVisualActions.map((act, idx) => {
              const cardDef =
                ALL_CARDS.find((c) => act.detail.includes(c.name)) ?? null;
              const isOpp = act.actor === 'opponent';
              const actionBadge =
                act.action === 'SUMMON' || act.action === 'EXTRA_SUMMON' || act.action === 'SYNCHRO' || act.action === 'XYZ' || act.action === 'LINK'
                  ? { label: 'INVOCATION', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60' }
                  : act.action === 'SPELL'
                    ? { label: 'MAGIE', cls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60' }
                    : act.action === 'TRAP' || act.action === 'CHAIN'
                      ? { label: 'PIÈGE', cls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/60' }
                      : { label: 'ATTAQUE', cls: 'bg-rose-500/25 text-rose-200 border-rose-400/60' };
              return (
                <div
                  key={`${act.turn}_${act.phase}_${idx}`}
                  onMouseEnter={() => {
                    if (cardDef) setHoveredCard(cardDef);
                  }}
                  onMouseLeave={() => setHoveredCard(null)}
                  className={`p-2 rounded-lg bg-[#080f20]/94 border flex items-center gap-2 shadow-md ${
                    isOpp ? 'border-rose-500/45' : 'border-cyan-500/40'
                  }`}
                >
                  {cardDef ? (
                    <div className="w-9 h-9 rounded overflow-hidden border border-amber-400/50 shrink-0">
                      <CardArtwork card={cardDef} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0 font-mono-num text-[10px] font-bold text-amber-300">
                      T{act.turn}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 mb-0.5">
                      <span
                        className={`px-1.5 py-0.2 rounded text-[8px] font-display font-black border ${actionBadge.cls}`}
                      >
                        {actionBadge.label}
                      </span>
                      <span
                        className={`text-[9px] font-display font-bold ${
                          isOpp ? 'text-rose-300' : 'text-cyan-300'
                        }`}
                      >
                        {isOpp ? 'ADVERSE' : 'VOUS'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-200 truncate leading-tight">
                      {act.detail}
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>
        )}

        {/* Puzzle Hint Banner if toggled */}
        {showHint && puzzleHint && (
          <div className="pointer-events-auto mx-auto mt-1 px-4 py-1.5 rounded-lg bg-[#161107]/95 border border-amber-400/70 text-xs text-amber-100 max-w-2xl text-center">
            <strong className="text-amber-300">Indice tactique :</strong> {puzzleHint}
          </div>
        )}

        {/* MIDDLE — Interactive Master Duel Field Overlays (unobstructed so 3D Solid-Vision monster holograms shine!) */}
        <div
          className={`flex-1 min-h-0 flex flex-col justify-end transition-opacity duration-200 ${
            inspectedHolo3D ? 'opacity-0 pointer-events-none' : ''
          } ${
            isMobile ? 'pt-1 pb-1 px-1 gap-1' : 'pt-20 sm:pt-28 pb-1.5 px-3 sm:px-6 gap-3'
          } max-w-[1260px] w-full mx-auto`}
        >
          {/* OPPONENT FIELD (aligned over upper 3D Monster Row) */}
          <div className="flex flex-col items-center gap-1 pointer-events-auto">
            {/* Opponent Spell/Trap Compact Indicators */}
            <div className="flex items-center justify-center gap-1.5 min-h-[16px] flex-wrap">
              {opponent.fieldSpell && (
                <div className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/50 text-[9.5px] font-display text-emerald-200">
                  Terrain : {getCard(opponent.fieldSpell.cardId).name}
                </div>
              )}
              {opponent.spellTraps.some((s) => s !== null) && (
                <div className="flex items-center gap-1">
                  {opponent.spellTraps.map((st, idx) =>
                    st ? (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 rounded border border-rose-400/60 bg-rose-950/85 text-[8.5px] font-display font-bold text-rose-200"
                      >
                        M/P {idx + 1} · {st.faceDown ? 'POSÉ' : getCard(st.cardId).name}
                      </span>
                    ) : null
                  )}
                </div>
              )}
            </div>

            {/* Direct Attack Banner when Opponent Monster Zones are empty in BP */}
            {isPlayerTurn && duel.phase === 'BP' && !oppHasMonsters && (selectedAttackerIdx !== null || dragAttack) && (
              <button
                ref={directAttackRef}
                type="button"
                onMouseEnter={() => setHoveredTargetSlot('DIRECT')}
                onMouseLeave={() => setHoveredTargetSlot(null)}
                onClick={() => {
                  if (selectedAttackerIdx !== null) dispatchAttack(selectedAttackerIdx, 'DIRECT');
                }}
                className={`px-3.5 sm:px-6 py-1 sm:py-2 rounded-lg border-2 font-display text-[11px] sm:text-sm font-black tracking-wide flex items-center gap-1.5 cursor-pointer transition-all ${
                  dragAttack?.hoverTarget === 'DIRECT' || hoveredTargetSlot === 'DIRECT'
                    ? 'bg-amber-400 text-slate-950 border-white scale-105'
                    : 'bg-rose-600/95 hover:bg-rose-500 text-white border-amber-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ATTAQUE DIRECTE SUR {opponent.name.toUpperCase()} !
              </button>
            )}

            {/* Opponent 5 Monster Zones — unobstructed transparent hitboxes with bottom-anchored holographic ATK/DEF plates */}
            <div className={`grid grid-cols-5 ${isMobile ? 'gap-1' : 'gap-3 sm:gap-5'}`}>
              {opponent.monsters.map((slot, idx) => {
                const isTargetable =
                  Boolean(slot) &&
                  isPlayerTurn &&
                  duel.phase === 'BP' &&
                  (selectedAttackerIdx !== null || dragAttack !== null);
                const isDragHovered = dragAttack?.hoverTarget === idx || (isTargetable && hoveredTargetSlot === idx);
                const card = slot ? getCard(slot.cardId) : undefined;
                const stats = slot ? getEffectiveStats(slot, duel, 'opponent') : undefined;

                return (
                  <div
                    key={idx}
                    data-testid={`opponent-monster-zone-${idx}`}
                    ref={(el) => {
                      oppMonsterRefs.current[idx] = el;
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (slot && !slot.faceDown) {
                        triggerInspectHologram3D('opponent', idx, slot.cardId);
                      }
                    }}
                    onMouseEnter={() => {
                      if (slot) {
                        setHoveredTargetSlot(idx);
                        if (!slot.faceDown && card) {
                          setHoveredCard(card);
                          arenaSceneRef.current?.setHoveredMonsterZone({ owner: 'opponent', zoneIndex: idx });
                        }
                      }
                    }}
                    onMouseLeave={() => {
                      if (hoveredTargetSlot === idx) setHoveredTargetSlot(null);
                      setHoveredCard(null);
                      arenaSceneRef.current?.setHoveredMonsterZone(null);
                    }}
                    className={`relative ${
                      isMobile
                        ? 'w-[58px] h-[72px]'
                        : 'w-[96px] sm:w-[122px] h-[106px] sm:h-[118px]'
                    } rounded-md flex flex-col justify-end items-center transition-all ${
                      isDragHovered
                        ? 'border-2 border-amber-300 bg-amber-500/20 ring-2 ring-amber-300 scale-105'
                        : isTargetable
                          ? 'border-2 border-rose-400 bg-rose-500/15 ring-1 ring-rose-400'
                          : 'border border-transparent bg-transparent'
                    }`}
                  >
                    {slot && card ? (
                      <>
                        {/* Transparent full-zone click hitbox over the 3D hologram */}
                        <button
                          type="button"
                          aria-label={
                            slot.faceDown
                              ? `Monstre adverse posé zone ${idx + 1}`
                              : `${card.name} adverse (${stats?.atk}/${stats?.def})`
                          }
                          onClick={() => {
                            if (isTargetable && selectedAttackerIdx !== null) {
                              dispatchAttack(selectedAttackerIdx, idx);
                            } else if (!slot.faceDown) {
                              setInspectedCard(card);
                            }
                          }}
                          className="absolute inset-0 z-10 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-amber-300"
                        />
                        {/* Compact Holographic Stat Plate anchored at the monster's feet (zero obstruction of 3D sculpture!) */}
                        {slot.faceDown ? (
                          <div className="relative z-10 pointer-events-none mb-0.5 px-2 py-0.5 rounded bg-[#0c1428]/90 border border-rose-400/60 text-[8px] sm:text-[9px] font-display font-bold text-rose-200 shadow">
                            POSÉ · DÉF
                          </div>
                        ) : (
                          <div
                            className={`relative z-10 pointer-events-none w-full px-1.5 py-0.5 rounded-md bg-[#080d1a]/88 border shadow-lg ${
                              slot.isGlitched
                                ? 'border-fuchsia-400/80'
                                : isTargetable
                                  ? 'border-rose-400/90'
                                  : 'border-rose-400/55'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-display text-[8px] sm:text-[9.5px] font-bold text-white leading-tight">
                                {card.name}
                              </span>
                              <span
                                className={`shrink-0 px-1 rounded text-[7px] sm:text-[8px] font-display font-black ${
                                  slot.position === 'DEF'
                                    ? 'bg-sky-500/30 text-sky-200'
                                    : 'bg-rose-500/30 text-rose-200'
                                }`}
                              >
                                {slot.position}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 font-mono-num text-[8px] sm:text-[9px] font-black leading-tight mt-0.5 whitespace-nowrap">
                              <span className="text-amber-300">ATK {stats?.atk ?? card.atk ?? 0}</span>
                              <span className="text-sky-300">DEF {stats?.def ?? card.def ?? 0}</span>
                            </div>
                          </div>
                        )}
                        {!slot.faceDown && (
                          <button
                            type="button"
                            data-testid={`inspect-holo-3d-opponent-${idx}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerInspectHologram3D('opponent', idx, slot.cardId);
                            }}
                            title="Zoomer sur l'Hologramme 3D (ou double-clic)"
                            className="absolute -top-2 right-0.5 z-20 px-1.5 py-0.5 rounded bg-[#0c1428]/95 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/70 text-[7px] sm:text-[8.5px] font-display font-black text-amber-200 flex items-center gap-0.5 cursor-pointer shadow"
                          >
                            <Eye className="w-2.5 h-2.5" />
                            3D
                          </button>
                        )}
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Holo Event Ticker (centered over Arena Center Strip) */}
          <div className="flex justify-center pointer-events-none min-h-[18px]">
            {duel.lastHoloEvent && (
              <div className={`px-2.5 py-0.5 sm:px-4 sm:py-1 rounded border text-[10px] sm:text-xs font-display max-w-xl truncate shadow-lg transition-colors ${activeArenaTheme.hud.tickerClass}`}>
                {duel.lastHoloEvent.label}
              </div>
            )}
          </div>

          {/* PLAYER FIELD (aligned over lower 3D Monster Row with far-left Field & far-right Extra Deck) */}
          <div className="flex flex-col items-center gap-1 pointer-events-auto">
            <div className={`flex items-center justify-center ${isMobile ? 'gap-1' : 'gap-3 sm:gap-5'} w-full`}>
              {/* Field Spell Drop Zone (left flank on desktop) */}
              {!isMobile && (
                <div
                  ref={playerFieldRef}
                  className={`hidden md:flex w-[88px] h-[112px] rounded-md border flex-col items-center justify-center p-1 text-center transition-all ${
                    dragHand?.isDragging
                      ? 'border-transparent bg-transparent opacity-0 pointer-events-none'
                      : player.fieldSpell
                        ? 'border-emerald-400/55 bg-[#08101c]/70'
                        : 'border-emerald-400/25 bg-[#08101c]/35'
                  }`}
                >
                  {player.fieldSpell ? (
                    <CardVisual
                      card={getCard(player.fieldSpell.cardId)}
                      size="xs"
                      onMouseEnter={() => setHoveredCard(getCard(player.fieldSpell!.cardId))}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={() => setInspectedCard(getCard(player.fieldSpell!.cardId))}
                    />
                  ) : (
                    <span className="text-[9px] font-display font-bold text-emerald-300/80 uppercase">
                      Terrain
                    </span>
                  )}
                </div>
              )}

              {/* Player 5 Monster Zones — unobstructed transparent hitboxes with bottom-anchored holographic ATK/DEF plates */}
              <div className={`grid grid-cols-5 ${isMobile ? 'gap-1' : 'gap-3 sm:gap-5'}`}>
                {player.monsters.map((slot, idx) => {
                  const card = slot ? getCard(slot.cardId) : undefined;
                  const stats = slot ? getEffectiveStats(slot, duel, 'player') : undefined;
                  const act = getFieldMonsterActionability(duel, 'player', idx);
                  const { canAttack, canTogglePosition: canTogglePos, canDetachXyz: hasXyzMat } = act;
                  const isDropHovered =
                    dragHand?.isDragging &&
                    hoverDropZone?.kind === 'MONSTER' &&
                    hoverDropZone.index === idx;

                  return (
                    <div
                      key={idx}
                      data-testid={`player-monster-zone-${idx}`}
                      ref={(el) => {
                        playerMonsterRefs.current[idx] = el;
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (slot && !slot.faceDown) {
                          triggerInspectHologram3D('player', idx, slot.cardId);
                        }
                      }}
                      onMouseEnter={() => {
                        if (slot && card) {
                          setHoveredCard(card);
                          if (!slot.faceDown) {
                            arenaSceneRef.current?.setHoveredMonsterZone({ owner: 'player', zoneIndex: idx });
                          }
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredCard(null);
                        arenaSceneRef.current?.setHoveredMonsterZone(null);
                      }}
                      className={`relative ${
                        isMobile
                          ? 'w-[58px] h-[74px]'
                          : 'w-[96px] sm:w-[122px] h-[112px] sm:h-[120px]'
                      } rounded-md flex flex-col items-center justify-end transition-all ${
                        isDropHovered
                          ? 'border-2 border-amber-300 bg-amber-400/25 ring-2 ring-amber-300 scale-105 pointer-events-none'
                          : dragHand?.isDragging && !slot
                            ? 'border border-cyan-400/40 bg-cyan-500/10 pointer-events-none'
                            : selectedAttackerIdx === idx
                              ? 'border-2 border-amber-300 bg-amber-500/20 ring-2 ring-amber-300 scale-105'
                              : canAttack
                                ? 'border-2 border-rose-400/80 bg-rose-500/10 shadow-[0_0_20px_rgba(244,63,94,0.3)]'
                                : 'border border-transparent bg-transparent'
                      }`}
                    >
                      {slot && card ? (
                        <>
                          {/* Full-zone interactive pointer hitbox leaving the 3D hologram completely unobstructed */}
                          <button
                            type="button"
                            aria-label={`${card.name} allié zone ${idx + 1} (${stats?.atk}/${stats?.def})`}
                            onPointerDown={(e) => onMonsterPointerDown(e, idx)}
                            onClick={() => {
                              setInspectedCard(card);
                              if (canAttack) {
                                soundEngine.playMechanicalClick(1.15);
                                setSelectedAttackerIdx((prev) => (prev === idx ? null : idx));
                              }
                            }}
                            className="absolute inset-0 z-10 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-amber-300"
                          />
                          {canAttack && (
                            <span className="pointer-events-none absolute -top-2 left-0.5 z-20 px-1.5 py-0.5 rounded bg-rose-600 text-white border border-amber-300/80 text-[7px] sm:text-[8px] font-display font-black tracking-wide shadow">
                              ATTAQUER
                            </span>
                          )}
                          {/* Compact Holographic Stat Plate anchored cleanly at the bottom edge */}
                          {slot.faceDown ? (
                            <div className="relative z-10 pointer-events-none mb-2 px-2 py-0.5 rounded bg-[#080f1e]/90 border border-cyan-400/60 text-[8px] sm:text-[9px] font-display font-bold text-cyan-200 shadow">
                              POSÉ · DÉF
                            </div>
                          ) : (
                            <div
                              className={`relative z-10 pointer-events-none w-full mb-1.5 px-1.5 py-0.5 rounded-md bg-[#070e1d]/88 border shadow-lg ${
                                selectedAttackerIdx === idx
                                  ? 'border-amber-300'
                                  : slot.isGlitched
                                    ? 'border-fuchsia-400/80'
                                    : 'border-cyan-400/65'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate font-display text-[8px] sm:text-[9.5px] font-bold text-white leading-tight">
                                  {card.name}
                                </span>
                                <span
                                  className={`shrink-0 px-1 rounded text-[7px] sm:text-[8px] font-display font-black ${
                                    slot.position === 'DEF'
                                      ? 'bg-sky-500/30 text-sky-200'
                                      : 'bg-cyan-500/30 text-cyan-200'
                                  }`}
                                >
                                  {slot.position}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-1.5 font-mono-num text-[8px] sm:text-[9px] font-black leading-tight mt-0.5 whitespace-nowrap">
                                <span className="text-amber-300">ATK {stats?.atk ?? card.atk ?? 0}</span>
                                <span className="text-sky-300">DEF {stats?.def ?? card.def ?? 0}</span>
                              </div>
                              {(slot.xyzMaterials?.length ?? 0) > 0 && (
                                <div className="text-[7.5px] font-display font-bold text-amber-300 leading-none mt-0.5">
                                  XYZ ×{slot.xyzMaterials?.length}
                                </div>
                              )}
                            </div>
                          )}
                          {!slot.faceDown && (
                            <button
                              type="button"
                              data-testid={`inspect-holo-3d-player-${idx}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerInspectHologram3D('player', idx, slot.cardId);
                              }}
                              title="Zoomer sur l'Hologramme 3D (ou double-clic)"
                              className="absolute -top-2 right-0.5 z-20 px-1.5 py-0.5 rounded bg-[#0c1428]/95 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/70 text-[7px] sm:text-[8.5px] font-display font-black text-amber-200 flex items-center gap-0.5 cursor-pointer shadow"
                            >
                              <Eye className="w-2.5 h-2.5" />
                              3D
                            </button>
                          )}
                          {isPlayerTurn && (duel.phase === 'MP1' || duel.phase === 'MP2') && (
                            <div className="absolute -bottom-2.5 flex items-center gap-0.5 z-20">
                              {canTogglePos && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    dispatchTogglePosition(idx);
                                  }}
                                  className="px-1 py-0.5 rounded bg-[#0c1428] hover:bg-cyan-900 border border-cyan-400/60 text-[7.5px] sm:text-[9px] font-display text-cyan-200 cursor-pointer"
                                >
                                  {slot.faceDown ? 'FLIP' : slot.position === 'ATK' ? '→DEF' : '→ATK'}
                                </button>
                              )}
                              {hasXyzMat && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    dispatchDetachXyz(idx);
                                  }}
                                  className="px-1 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[7.5px] sm:text-[9px] font-display font-bold cursor-pointer"
                                >
                                  XYZ+600
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* Extra Deck Quick Trigger (right flank on desktop) */}
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMechanicalClick(1.1);
                    setShowExtraModal(true);
                  }}
                  aria-label={`Ouvrir l'Extra Deck (${player.extraDeck.length} cartes)`}
                  className={`hidden md:flex w-[88px] h-[112px] rounded-md border flex-col items-center justify-center p-1.5 text-center transition-all cursor-pointer ${
                    availableExtraSummons.length > 0
                      ? 'border-2 border-amber-300 bg-amber-500/25 text-amber-200 ring-2 ring-amber-400/70'
                      : 'border-purple-400/45 bg-[#120b24]/80 text-purple-200 hover:border-purple-300'
                  }`}
                >
                  <Layers className="w-5 h-5 mb-1" />
                  <span className="font-display text-[10px] font-bold leading-tight">EXTRA</span>
                  <span className="font-mono-num text-xs font-bold">{player.extraDeck.length}</span>
                  {availableExtraSummons.length > 0 && (
                    <span className="mt-1 px-1 py-0.5 rounded bg-amber-400 text-slate-950 text-[8px] font-display font-black">
                      PRÊT ({availableExtraSummons.length})
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Player 5 Spell / Trap Zones */}
            <div className={`grid grid-cols-5 ${isMobile ? 'gap-1' : 'gap-3 sm:gap-5'}`}>
              {player.spellTraps.map((st, idx) => {
                const isStDropHovered =
                  dragHand?.isDragging &&
                  hoverDropZone?.kind === 'ST' &&
                  hoverDropZone.index === idx;
                return (
                  <div
                    key={idx}
                    data-testid={`player-st-zone-${idx}`}
                    ref={(el) => {
                      playerStRefs.current[idx] = el;
                    }}
                    className={`${
                      isMobile ? 'w-[54px] h-[20px]' : 'w-[86px] sm:w-[114px] h-[30px]'
                    } rounded flex items-center justify-center px-1 text-center transition-all ${
                      isStDropHovered
                        ? 'border-2 border-amber-300 bg-amber-400/30 ring-2 ring-amber-300 pointer-events-none'
                        : dragHand?.isDragging && !st
                          ? 'border border-emerald-400/40 bg-emerald-500/10 pointer-events-none'
                          : st
                            ? 'border border-fuchsia-400/60 bg-[#1a0b24]/90'
                            : 'border border-transparent bg-transparent'
                    }`}
                  >
                    {st ? (
                      <button
                        type="button"
                        onMouseEnter={() => setHoveredCard(getCard(st.cardId))}
                        onMouseLeave={() => setHoveredCard(null)}
                        onClick={() => setInspectedCard(getCard(st.cardId))}
                        className="text-[8.5px] sm:text-[10px] font-display font-semibold text-fuchsia-200 truncate cursor-pointer"
                      >
                        {getCard(st.cardId).name}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM DOCK — Fighting-Game Player LP, Context Action Bar, Mobile Drag Posture Toggle & Ergonomic Hand Dock */}
        <footer
          data-testid="duel-bottom-dock"
          className={`pointer-events-auto transition-colors duration-300 ${activeArenaTheme.hud.dockClass} ${
            isMobile
              ? 'px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] gap-1.5'
              : 'px-3 sm:px-5 pt-2 pb-2.5 gap-2'
          } flex flex-col`}
        >
          {/* Context Action Bar (Player LP + Mobile Drag Posture Toggle + Click Actions + Phase Advance CTA) */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-h-[28px] sm:min-h-[34px]">
            {/* Player Symmetrical Duel Disk LP Chassis + Mobile Touch Drag Posture Toggle */}
            <div className="flex items-center gap-2 sm:gap-3">
              <div
                data-testid="player-duel-disk-chassis"
                className={`duel-disk-lp-chassis px-2.5 sm:px-3 py-1 rounded-xl border border-cyan-400/45 flex items-center gap-2 ${
                  isMobile ? 'min-w-[126px]' : 'min-w-[195px] sm:min-w-[260px]'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="hidden sm:flex w-7 h-7 rounded-lg bg-gradient-to-br from-amber-300 via-amber-500 to-cyan-700 border border-amber-200 items-center justify-center font-display text-xs font-black text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.45)] shrink-0"
                >
                  {player.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="font-display text-[11px] sm:text-xs font-bold text-cyan-200 truncate max-w-[72px] sm:max-w-none">
                      {player.name}
                    </span>
                    <span
                      data-testid="player-lp"
                      className="font-mono-num text-sm sm:text-xl font-black text-amber-300"
                    >
                      LP {displayPlayerLp}
                    </span>
                  </div>
                  <div className="relative w-full h-2 sm:h-2.5 rounded-sm bg-slate-950 border border-cyan-500/50 overflow-hidden shadow-inner">
                    {/* Delayed trailing white/amber damage drain bar */}
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-200/85 transition-all duration-500 ease-out"
                      style={{ width: `${Math.max(0, Math.min(100, (ghostPlayerLp / player.maxLp) * 100))}%` }}
                    />
                    {/* Live current LP bar */}
                    <div
                      className={`relative h-full bg-gradient-to-r transition-all duration-150 ${activeArenaTheme.hud.accentBarClass}`}
                      style={{ width: `${Math.max(0, Math.min(100, (player.lp / player.maxLp) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Mobile 1-Tap Drag Posture Switcher (Invoquer ATK vs Poser DEF en glissant) */}
              {isMobile && isPlayerTurn && (duel.phase === 'MP1' || duel.phase === 'MP2') && (
                <button
                  type="button"
                  data-testid="mobile-drag-posture-btn"
                  onClick={() => {
                    soundEngine.playMechanicalClick(1.12);
                    setMobileDragPosture((prev) => (prev === 'ATK' ? 'DEF' : 'ATK'));
                  }}
                  title="Choisir la posture lors du glisser-déposer 3D d'un monstre"
                  className={`px-2 py-1 rounded border font-display text-[9.5px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap transition-all ${
                    mobileDragPosture === 'ATK'
                      ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                      : 'bg-cyan-500/20 border-cyan-300 text-cyan-200'
                  }`}
                >
                  {mobileDragPosture === 'ATK' ? (
                    <>
                      <Swords className="w-3 h-3 text-amber-300" />
                      Glisser: ATK
                    </>
                  ) : (
                    <>
                      <Shield className="w-3 h-3 text-cyan-300" />
                      Glisser: DÉF
                    </>
                  )}
                </button>
              )}

              {/* Millennium Power Gauge & Instant Controls */}
              <div
                data-testid="millennium-gauge"
                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-all ${
                  millenniumReady
                    ? 'bg-[#221604]/95 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : (player.overdriveTurnsRemaining ?? 0) > 0
                      ? 'bg-[#1a1204]/95 border-amber-400/80'
                      : 'bg-[#091224]/95 border-amber-500/35'
                }`}
              >
                <div className="flex flex-col min-w-[90px] sm:min-w-[104px]">
                  <div className="flex items-center justify-between gap-2 text-[9px] font-display font-bold whitespace-nowrap">
                    <span className="text-amber-300">MILLÉNAIRE</span>
                    <span className="font-mono-num text-cyan-200">{player.millenniumGauge ?? 0}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-sm bg-slate-950 border border-amber-500/40 overflow-hidden mt-0.5">
                    <div
                      className={`h-full transition-all duration-300 ${
                        millenniumReady
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400'
                          : 'bg-gradient-to-r from-amber-600 to-yellow-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, player.millenniumGauge ?? 0))}%` }}
                    />
                  </div>
                </div>
                {millenniumReady && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="millennium-destiny-draw-btn"
                      onClick={() => {
                        soundEngine.playMechanicalClick(1.2);
                        setShowDestinyDrawModal(true);
                      }}
                      title="Cœur des Cartes : piochez la carte exacte de votre choix + 500 LP"
                      className="btn-holo-sheen px-1.5 sm:px-2 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[9.5px] font-black cursor-pointer whitespace-nowrap"
                    >
                      Cœur Cartes
                    </button>
                    <button
                      type="button"
                      data-testid="millennium-overdrive-btn"
                      onClick={() => dispatchMillenniumPower('SOLID_VISION_OVERDRIVE')}
                      title="Surcharge Solid-Vision : +600 ATK/DEF à tous vos monstres et dégâts perforants ce tour"
                      className="btn-holo-sheen px-1.5 sm:px-2 py-1 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-[9.5px] font-black cursor-pointer whitespace-nowrap"
                    >
                      +600 Perf.
                    </button>
                  </div>
                )}
                {!millenniumReady && (player.overdriveTurnsRemaining ?? 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300 text-[9px] font-display font-black text-amber-200 whitespace-nowrap">
                    OVERDRIVE +600
                  </span>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-2.5 text-[11px] font-mono-num text-slate-300">
                <span>Deck {player.deck.length}</span>
                <button
                  type="button"
                  onClick={() => setGraveyardModalSide('player')}
                  className="text-amber-300 hover:underline cursor-pointer"
                >
                  Cimetière {player.graveyard.length}
                </button>
                {(player.banished?.length ?? 0) > 0 && (
                  <span className="text-fuchsia-300">Banni {player.banished.length}</span>
                )}
                {isPlayerTurn && (duel.phase === 'MP1' || duel.phase === 'MP2') && (
                  <span
                    data-testid="playable-count-badge"
                    className={`px-2 py-0.5 rounded font-display text-[10px] font-bold border ${
                      playableHandCount > 0
                        ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {playableHandCount} jouable{playableHandCount > 1 ? 's' : ''}
                  </span>
                )}
                {playerResonance && (
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-display text-[10px]">
                    Résonance {playerResonance} (+300)
                  </span>
                )}
              </div>
            </div>

            {/* Center Contextual Actions */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {selectedHandInst && selectedHandDef && isPlayerTurn && (duel.phase === 'MP1' || duel.phase === 'MP2') ? (
                <>
                  {selectedHandDef.category === 'MONSTER' && summonCheck && (
                    summonCheck.allowed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => dispatchSummon(selectedHandInst.instanceId, 'ATK', false)}
                          className="btn-holo-sheen px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[11px] sm:text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(250,204,21,0.45)]"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          Invoquer ATK {summonCheck.requiredTributes > 0 ? `(${summonCheck.requiredTributes} Sacr.)` : ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => dispatchSummon(selectedHandInst.instanceId, 'DEF', true)}
                          className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded bg-[#14203b] hover:bg-slate-800 border border-cyan-400/50 text-cyan-200 font-display text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          Poser DEF
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] sm:text-xs text-rose-300 font-medium">{summonCheck.reason}</span>
                    )
                  )}

                  {selectedHandDef.category === 'RITUAL' && (
                    <span className="text-[11px] sm:text-xs text-sky-300">
                      Monstre Rituel : activez la Magie Rituelle correspondante.
                    </span>
                  )}

                  {selectedHandDef.category === 'SPELL' && (
                    canActivateSelectedSpell.ok ? (
                      <button
                        type="button"
                        onClick={() => dispatchSpellTrap(selectedHandInst.instanceId, false)}
                        className="btn-holo-sheen px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display text-[11px] sm:text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Activer {selectedHandDef.name}
                      </button>
                    ) : (
                      <span className="text-[11px] sm:text-xs text-amber-300">{canActivateSelectedSpell.reason}</span>
                    )
                  )}

                  {selectedHandDef.category === 'TRAP' && (
                    selectedHandPlayability?.playable ? (
                      <button
                        type="button"
                        onClick={() => dispatchSpellTrap(selectedHandInst.instanceId, true)}
                        className="btn-holo-sheen px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-display text-[11px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Poser Piège
                      </button>
                    ) : (
                      <span className="text-[11px] sm:text-xs text-rose-300">{selectedHandPlayability?.reason}</span>
                    )
                  )}
                </>
              ) : isPlayerTurn && duel.phase === 'BP' ? (
                <span className="text-[11px] sm:text-xs text-rose-200 font-display font-bold flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  {potentialAttackersCount > 0
                    ? isMobile
                      ? `${potentialAttackersCount} attaquant(s) — Touchez ou glissez vers une cible !`
                      : `${potentialAttackersCount} attaquant(s) prêt(s) — Cliquez ou glissez un monstre en rouge vers une cible !`
                    : 'Fin des attaques — Passez en MP2 ou Fin du Tour.'}
                </span>
              ) : isPlayerTurn ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300 hidden md:inline">
                    Les cartes lumineuses en main sont immédiatement jouables (cliquez ou glissez en 3D).
                  </span>
                  {availableExtraSummons.length > 0 && !isMobile && (
                    <button
                      type="button"
                      onClick={() => setShowExtraModal(true)}
                      className="btn-holo-sheen px-3 py-1 rounded bg-amber-500/25 hover:bg-amber-500/35 border border-amber-300 text-amber-200 font-display text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Extra Deck prêt ({availableExtraSummons.length})
                    </button>
                  )}
                </div>
              ) : (
                <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded bg-rose-950/75 border border-rose-500/50 text-[10.5px] sm:text-xs text-rose-200 font-display font-bold">
                  {duel.pendingChain
                    ? 'CHAÎNE EN COURS — Choisissez votre réponse !'
                    : `TOUR DE ${opponent.name.toUpperCase()} — ${duel.lastHoloEvent?.label ?? 'Préparation en cours…'}`}
                </span>
              )}
            </div>

            {/* Phase Advance & End Turn Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {(() => {
                const isReadyForBattle =
                  duel.phase === 'MP1' &&
                  (duel.turn > 1 || Boolean(duel.puzzleId)) &&
                  potentialAttackersCount > 0;
                return (
                  <button
                    type="button"
                    disabled={!isPlayerTurn}
                    onClick={handleAdvancePhase}
                    className={`btn-holo-sheen px-2.5 sm:px-4 py-1 sm:py-1.5 rounded disabled:opacity-40 font-display text-[11px] sm:text-sm font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-lg transition-all ${
                      isReadyForBattle
                        ? 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 text-white border border-amber-200 shadow-[0_0_24px_rgba(244,63,94,0.6)]'
                        : 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950'
                    }`}
                  >
                    {isReadyForBattle && <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                    {duel.phase === 'MP1'
                      ? duel.turn === 1 && !duel.puzzleId
                        ? 'Fin Tour 1'
                        : isReadyForBattle
                          ? `COMBAT (${potentialAttackersCount})`
                          : 'Battle Phase'
                      : duel.phase === 'BP'
                        ? isMobile
                          ? 'MP2'
                          : 'Main Phase 2'
                        : 'Fin Tour'}
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                );
              })()}
              {duel.phase !== 'MP2' && (
                <button
                  type="button"
                  disabled={!isPlayerTurn}
                  onClick={handleEndTurn}
                  className="px-2 sm:px-3 py-1 sm:py-1.5 rounded bg-[#10182b] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-[11px] sm:text-xs font-display font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {isMobile ? 'Fin' : 'Passer Tour'}
                </button>
              )}
            </div>
          </div>

          {/* Player Hand Dock (100% Accessible on Mobile with Zero Overflow Clipping & Full Touch 3D Drag & Drop) */}
          <div
            data-testid="player-hand-dock"
            className={`flex items-end justify-center touch-none ${
              isMobile
                ? 'pt-2 pb-1 min-h-[100px] w-full overflow-visible'
                : 'gap-2.5 pt-4 pb-0.5 min-h-[176px] overflow-x-auto'
            }`}
          >
            {player.hand.map((inst, idx) => {
              const card = getCard(inst.cardId);
              const isSelected = selectedHandId === inst.instanceId;
              const playInfo = handPlayabilityMap.get(inst.instanceId) ?? {
                playable: false,
                actionLabel: '',
                badgeTone: 'gold' as const,
                requiredTributes: 0,
              };

              // On mobile, fan 6+ cards with slight negative overlap so ALL cards stay 100% inside the 375px/390px screen!
              const mobileOverlapStyle =
                isMobile && idx > 0
                  ? {
                      marginLeft:
                        player.hand.length <= 5
                          ? '4px'
                          : player.hand.length === 6
                            ? '-10px'
                            : player.hand.length === 7
                              ? '-17px'
                              : '-23px',
                    }
                  : isMobile
                    ? { marginLeft: '0px' }
                    : undefined;

              return (
                <div
                  key={inst.instanceId}
                  data-testid={`hand-card-slot-${idx}`}
                  style={mobileOverlapStyle}
                  className={`shrink-0 touch-none transition-all duration-150 ${
                    isSelected ? 'z-30' : playInfo.playable ? 'z-20' : 'z-10'
                  } ${
                    dragHand?.isDragging && dragHand.instanceId === inst.instanceId
                      ? 'opacity-20 scale-90 translate-y-2'
                      : ''
                  }`}
                >
                  <CardVisual
                    card={card}
                    size={isMobile ? 'mobile-hand' : 'sm'}
                    selected={isSelected}
                    playable={playInfo.playable}
                    dimmed={!playInfo.playable}
                    actionBadge={playInfo.playable ? playInfo.actionLabel : undefined}
                    badgeTone={playInfo.badgeTone}
                    onMouseEnter={() => {
                      soundEngine.playCardSlide();
                      setHoveredCard(card);
                    }}
                    onMouseLeave={() => setHoveredCard(null)}
                    onPointerDown={(e) => onHandPointerDown(e, inst.instanceId, inst.cardId)}
                    onClick={() => {
                      soundEngine.playMechanicalClick(playInfo.playable ? 1.05 : 0.78);
                      setInspectedCard(card);
                      setSelectedHandId((prev) => (prev === inst.instanceId ? null : inst.instanceId));
                    }}
                  />
                </div>
              );
            })}
          </div>
        </footer>
      </div>

      {/* Mobile Touch Card Inspector Sheet (compact top bar that never blocks field zones or bottom hand) */}
      {isMobile && inspectedCard && !duel.winner && !dragHand?.isDragging && (
        <div
          data-testid="mobile-card-inspector"
          className="fixed left-2 right-2 top-[76px] z-30 p-2 rounded-xl bg-[#070e1f]/96 border border-amber-400/75 shadow-[0_8px_28px_rgba(0,0,0,0.85)] flex items-start gap-2"
        >
          <div className="w-10 h-14 rounded overflow-hidden border border-amber-300/70 shrink-0">
            <CardArtwork card={inspectedCard} className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-[11px] font-black text-amber-300 truncate">
                {inspectedCard.name}
              </div>
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                aria-label="Fermer l'aperçu mobile"
                className="p-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[9.5px] font-mono-num text-cyan-300">
              {inspectedCard.category}
              {inspectedCard.atk !== undefined ? ` · ATK ${inspectedCard.atk} / DEF ${inspectedCard.def ?? 0}` : ''}
            </div>
            <p className="text-[10px] text-slate-200 leading-snug line-clamp-2">
              {inspectedCard.effectText}
            </p>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: MONSTER DROP CONFIRMATION (ATK vs SET DEF) */}
      {/* =================================================================== */}
      {pendingDropSummon && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="millennium-frame rounded-xl p-5 max-w-sm w-full flex flex-col items-center gap-4">
            <h2 className="font-display text-lg font-bold text-amber-300">
              Zone Monstre {pendingDropSummon.zoneIndex + 1}
            </h2>
            <CardVisual card={getCard(pendingDropSummon.cardId)} size="md" />
            <div className="grid grid-cols-2 gap-3 w-full">
              <button
                type="button"
                onClick={() =>
                  dispatchSummon(pendingDropSummon.instanceId, 'ATK', false, pendingDropSummon.zoneIndex)
                }
                className="py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                Invoquer ATK
              </button>
              <button
                type="button"
                onClick={() =>
                  dispatchSummon(pendingDropSummon.instanceId, 'DEF', true, pendingDropSummon.zoneIndex)
                }
                className="py-2.5 rounded-lg bg-[#15223d] hover:bg-slate-800 border border-cyan-400/60 text-cyan-200 font-display text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Poser DEF
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPendingDropSummon(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: DESTINY DRAW (CŒUR DES CARTES — POUVOIR DU MILLÉNAIRE) */}
      {/* =================================================================== */}
      {showDestinyDrawModal && (
        <div
          data-testid="destiny-draw-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="millennium-frame rounded-2xl p-5 max-w-3xl w-full flex flex-col gap-4 max-h-[86vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-display font-bold text-amber-300 uppercase tracking-widest">
                  POUVOIR DU MILLÉNAIRE · 100% JAUGE
                </div>
                <h2 className="font-display text-xl font-black text-white">
                  Cœur des Cartes — Choisissez votre Carte du Destin (+500 LP)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDestinyDrawModal(false)}
                aria-label="Fermer Cœur des Cartes"
                className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0b1326] border border-amber-400/40">
              <span className="text-xs text-slate-200">
                Sélectionnez n’importe quelle carte restante de votre Deck ({player.deck.length} cartes) pour la placer immédiatement en main.
              </span>
              <button
                type="button"
                onClick={() => dispatchMillenniumPower('DESTINY_DRAW')}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black cursor-pointer shrink-0"
              >
                Pioche Tactique Auto
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {uniqueDeckCardsForDestiny.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => dispatchMillenniumPower('DESTINY_DRAW', c.id)}
                  className="p-2 rounded-xl bg-[#091224] hover:bg-[#132240] border border-slate-700 hover:border-amber-300 flex flex-col items-center gap-1.5 cursor-pointer transition-all"
                >
                  <CardVisual card={c} size="xs" />
                  <span className="font-display text-[10px] font-bold text-amber-200 truncate w-full text-center">
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: INTERACTIVE TRIBUTE SELECTOR */}
      {/* =================================================================== */}
      {pendingTributeSummon && (
        <div
          data-testid="tribute-selector-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="millennium-frame rounded-2xl p-5 max-w-xl w-full flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-display font-bold text-amber-300 uppercase tracking-widest">
                  INVOCATION SACRIFICE
                </div>
                <h2 className="font-display text-lg font-black text-white">
                  Choisissez {pendingTributeSummon.requiredTributes} Monstre(s) à Sacrifier pour{' '}
                  {getCard(pendingTributeSummon.cardId).name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingTributeSummon(null)}
                aria-label="Annuler l'invocation sacrifice"
                className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {player.monsters.map((slot, idx) => {
                if (!slot) return null;
                const c = getCard(slot.cardId);
                const stats = getEffectiveStats(slot, duel, 'player');
                const isSelected = pendingTributeSummon.selectedSlots.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.1);
                      setPendingTributeSummon((prev) => {
                        if (!prev) return null;
                        if (prev.selectedSlots.includes(idx)) {
                          return {
                            ...prev,
                            selectedSlots: prev.selectedSlots.filter((s) => s !== idx),
                          };
                        }
                        if (prev.selectedSlots.length >= prev.requiredTributes) {
                          return {
                            ...prev,
                            selectedSlots: [...prev.selectedSlots.slice(1), idx],
                          };
                        }
                        return { ...prev, selectedSlots: [...prev.selectedSlots, idx] };
                      });
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-300 ring-2 ring-amber-300'
                        : 'bg-[#091224] border-slate-700 hover:border-cyan-400/70'
                    }`}
                  >
                    <CardVisual card={c} size="xs" selected={isSelected} />
                    <div className="font-mono-num text-[10px] text-amber-200">
                      Zone {idx + 1} · ATK {stats.atk}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  dispatchSummon(
                    pendingTributeSummon.instanceId,
                    pendingTributeSummon.position,
                    pendingTributeSummon.faceDown,
                    pendingTributeSummon.preferredZoneIndex,
                    []
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-[#101c34] hover:bg-slate-800 border border-cyan-400/50 text-cyan-200 font-display text-xs font-bold cursor-pointer"
              >
                Auto-Sacrifice
              </button>
              <button
                type="button"
                disabled={
                  pendingTributeSummon.selectedSlots.length !== pendingTributeSummon.requiredTributes
                }
                onClick={() =>
                  dispatchSummon(
                    pendingTributeSummon.instanceId,
                    pendingTributeSummon.position,
                    pendingTributeSummon.faceDown,
                    pendingTributeSummon.preferredZoneIndex,
                    pendingTributeSummon.selectedSlots
                  )
                }
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-display text-xs font-black cursor-pointer"
              >
                Confirmer ({pendingTributeSummon.selectedSlots.length}/{pendingTributeSummon.requiredTributes})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: INTERACTIVE LIFO CHAIN LINK PROMPT (CL1 -> CL2) */}
      {/* =================================================================== */}
      {duel.pendingChain && duel.pendingChain.respondingPlayer === 'player' && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="millennium-frame rounded-xl p-6 max-w-lg w-full flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-display font-bold text-fuchsia-300 uppercase tracking-widest">
                  CHAÎNE INTERACTIVE — PRIORITÉ DE RÉPONSE
                </div>
                <h2 className="font-display text-xl font-black text-amber-300">
                  Activer une Carte Piège en Chaîne (CL2) ?
                </h2>
              </div>
              <Zap className="w-7 h-7 text-fuchsia-400 shrink-0" />
            </div>

            <div className="p-3 rounded-lg bg-[#0c1324] border border-slate-700 text-xs text-slate-200">
              <span className="font-display font-bold text-cyan-300">CL1 :</span>{' '}
              {duel.pendingChain.chainLinks[0]?.label}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {duel.pendingChain.eligibleTrapSlots.map((slotIdx) => {
                const st = player.spellTraps[slotIdx];
                if (!st) return null;
                const trapDef = getCard(st.cardId);
                return (
                  <div key={slotIdx} className="flex flex-col items-center gap-2">
                    <CardVisual
                      card={trapDef}
                      size="md"
                      playable
                      onClick={() => dispatchChainChoice(slotIdx)}
                    />
                    <button
                      type="button"
                      onClick={() => dispatchChainChoice(slotIdx)}
                      className="px-3 py-1.5 rounded bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-display text-xs font-bold cursor-pointer"
                    >
                      Activer CL2 : {trapDef.name}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => dispatchChainChoice(null)}
              className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-display font-semibold text-slate-300 cursor-pointer"
            >
              Ne pas activer (laisser CL1 se résoudre)
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: EXTRA DECK (SYNCHRO / XYZ / LINK / FUSION) */}
      {/* =================================================================== */}
      {showExtraModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="millennium-frame rounded-xl p-5 max-w-2xl w-full flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-amber-300">
                  Extra Deck ({player.extraDeck.length} cartes)
                </h2>
                <p className="text-xs text-slate-300">
                  Invoquez directement vos monstres Synchro, Xyz et Lien lorsque les matériels sont sur le terrain. Les Fusions s’invoquent via Polymérisation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExtraModal(false)}
                aria-label="Fermer l'Extra Deck"
                className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {player.extraDeck.map((inst) => {
                const def = getCard(inst.cardId);
                const ready = availableExtraSummons.find(
                  (a) => a.extraInstance.instanceId === inst.instanceId
                );
                return (
                  <div
                    key={inst.instanceId}
                    className={`p-3 rounded-lg border flex flex-col items-center gap-2 ${
                      ready
                        ? 'bg-amber-500/10 border-amber-400'
                        : 'bg-[#0b1222] border-slate-800'
                    }`}
                  >
                    <CardVisual
                      card={def}
                      size="sm"
                      playable={Boolean(ready)}
                      onClick={() => setInspectedCard(def)}
                    />
                    <div className="text-[10px] text-center text-slate-300 line-clamp-2">
                      {def.effectText}
                    </div>
                    {ready ? (
                      <button
                        type="button"
                        onClick={() => dispatchExtraSummon(inst.instanceId)}
                        className="w-full py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black cursor-pointer"
                      >
                        Invoquer {ready.method}
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-500 font-display">
                        {def.category === 'FUSION'
                          ? 'Via Polymérisation'
                          : 'Matériels non réunis'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: GRAVEYARD INSPECTOR */}
      {/* =================================================================== */}
      {graveyardModalSide && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="kaiba-panel rounded-xl p-5 max-w-2xl w-full max-h-[82vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-cyan-200">
                Cimetière —{' '}
                {graveyardModalSide === 'player' ? player.name : opponent.name} (
                {duel.players[graveyardModalSide].graveyard.length})
              </h2>
              <button
                type="button"
                onClick={() => setGraveyardModalSide(null)}
                aria-label="Fermer le Cimetière"
                className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {duel.players[graveyardModalSide].graveyard.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                Aucune carte dans ce Cimetière.
              </p>
            ) : (
              <div className="flex flex-wrap gap-3 justify-center">
                {duel.players[graveyardModalSide].graveyard.map((c) => {
                  const def = getCard(c.cardId);
                  return (
                    <CardVisual
                      key={c.instanceId}
                      card={def}
                      size="sm"
                      onClick={() => setInspectedCard(def)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* INSTANT HOVER / PINNED MAGNIFIED CARD PREVIEW (Left margin — Desktop) */}
      {/* =================================================================== */}
      {!duel.winner && !isMobile && (
        <CardHoverPreview
          card={activePreviewCard}
          isPinned={!hoveredCard && Boolean(inspectedCard)}
          onUnpin={() => setInspectedCard(null)}
          side="left"
        />
      )}

      {/* =================================================================== */}
      {/* DUEL LOG DRAWER */}
      {/* =================================================================== */}
      {showLogDrawer && (
        <div className="fixed right-4 top-16 bottom-48 z-40 w-80 kaiba-panel rounded-xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-sm font-bold text-amber-300">Journal du Duel</h3>
            <button
              type="button"
              onClick={() => setShowLogDrawer(false)}
              aria-label="Fermer le journal"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {duel.logs.map((entry) => (
              <div
                key={entry.id}
                className="p-2 rounded bg-[#0a1122] border border-slate-800 text-[11px] leading-snug text-slate-200"
              >
                <span className="font-mono-num text-[10px] text-amber-300 mr-1.5">
                  T{entry.turn}·{entry.phase}
                </span>
                {entry.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* PAUSE MODAL */}
      {/* =================================================================== */}
      {showPauseModal && !duel.winner && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="millennium-frame rounded-xl p-6 max-w-sm w-full flex flex-col gap-3">
            <h2 className="font-display text-xl font-black text-amber-300 text-center">
              DUEL EN PAUSE
            </h2>
            <button
              type="button"
              onClick={() => setShowPauseModal(false)}
              className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Reprendre le Duel
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPauseModal(false);
                onExit(duel);
              }}
              className="w-full py-2.5 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-500/60 text-rose-200 font-display text-sm font-bold cursor-pointer"
            >
              Abandonner et retourner au QG
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VICTORY / DEFEAT MODAL + TACTICAL COACH + LIGHTWEIGHT REPLAY VIEWER */}
      {/* =================================================================== */}
      {duel.winner && !lethalSlowMo && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="millennium-frame rounded-2xl p-6 max-w-xl w-full flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/20 border-2 border-amber-400 text-amber-300 mb-2">
                <Crown className="w-7 h-7" />
              </div>
              <h2
                className={`font-display text-3xl font-black tracking-wide ${
                  duel.winner === 'player' ? 'text-amber-300' : 'text-rose-400'
                }`}
              >
                {duel.winner === 'player' ? 'VICTOIRE DU DUELLISTE !' : 'DÉFAITE DU DUEL'}
              </h2>
              <p className="text-sm text-slate-200 mt-1">{duel.winReason}</p>
            </div>

            {/* Match Stats Summary */}
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2 rounded bg-[#0c1324] border border-slate-800">
                <div className="text-[10px] text-slate-400">Tours</div>
                <div className="font-mono-num text-base font-bold text-amber-300">{duel.turn}</div>
              </div>
              <div className="p-2 rounded bg-[#0c1324] border border-slate-800">
                <div className="text-[10px] text-slate-400">Invocations</div>
                <div className="font-mono-num text-base font-bold text-cyan-300">
                  {duel.stats.summonsCount}
                </div>
              </div>
              <div className="p-2 rounded bg-[#0c1324] border border-slate-800">
                <div className="text-[10px] text-slate-400">Extra Deck</div>
                <div className="font-mono-num text-base font-bold text-purple-300">
                  {duel.stats.extraDeckSummons}
                </div>
              </div>
              <div className="p-2 rounded bg-[#0c1324] border border-slate-800">
                <div className="text-[10px] text-slate-400">Coup Max</div>
                <div className="font-mono-num text-base font-bold text-rose-300">
                  {duel.stats.maxSingleHit}
                </div>
              </div>
            </div>

            {/* Post-Match Tactical Coach (Pilier 07) */}
            <div className="p-3.5 rounded-xl bg-[#0b1326] border border-cyan-500/35">
              <div className="font-display text-xs font-bold text-cyan-300 uppercase mb-1.5">
                Analyse du Coach Tactique
              </div>
              <ul className="space-y-1 text-xs text-slate-200">
                {coachTips.map((tip, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="text-amber-300">▸</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Lightweight JSON Replay Step-Through (Pilier 07) */}
            {duel.replayEvents.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#0a1020] border border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display text-xs font-bold text-amber-300">
                    Replay Enregistré ({duel.replayEvents.length} actions)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReplayStepIdx((prev) =>
                        prev === null ? 0 : (prev + 1) % duel.replayEvents.length
                      )
                    }
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-display text-cyan-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {replayStepIdx === null
                      ? 'Revoir étape par étape'
                      : `Action ${replayStepIdx + 1}/${duel.replayEvents.length}`}
                  </button>
                </div>
                {replayStepIdx !== null && duel.replayEvents[replayStepIdx] && (
                  <div className="text-xs text-slate-200 bg-slate-950/80 rounded p-2 border border-slate-800 flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-amber-300">
                        T{duel.replayEvents[replayStepIdx].turn}·{duel.replayEvents[replayStepIdx].phase}
                      </strong>{' '}
                      — {duel.replayEvents[replayStepIdx].detail}
                    </span>
                    <span className="font-mono-num text-[11px] text-cyan-300 whitespace-nowrap">
                      {duel.replayEvents[replayStepIdx].playerLp} / {duel.replayEvents[replayStepIdx].opponentLp}
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onExit(duel)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              Récupérer les Récompenses & Continuer
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
