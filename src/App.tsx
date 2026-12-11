import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Box,
  Brain,
  Compass,
  Crown,
  Gift,
  Layers,
  Maximize2,
  Minimize2,
  Play,
  Swords,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { ART_ASSETS, getCard } from './game/cardDatabase';
import { createInitialDuelState } from './game/duelEngine';
import {
  ACHIEVEMENT_DEFS,
  ALL_UNIVERSE_ARENAS,
  ARENA_UNIVERSE_LABELS,
  COSMETIC_SHOP_ITEMS,
  DUELIST_TITLE_LABELS,
  buyOrEquipCosmetic,
  claimAchievement,
  claimQuest,
  incrementQuestProgress,
  loadProfile,
  recordDuelOutcome,
  resolveDuelArenaSkin,
  setArenaSelectionMode,
  updateProfileSettings,
} from './game/economy';
import {
  AUDIO_MASTERING_PRESETS,
  type AudioMasteringPresetId,
} from './game/combatAudioLogic';
import { soundEngine } from './game/soundEngine';
import { DUEL_PUZZLES, GAUNTLET_FLOORS, STORY_NODES } from './game/storyData';
import {
  ArenaSkinId,
  DuelPuzzleDef,
  DuelState,
  PlayerProfile,
  SavedReplay,
  StoryDuelistNode,
  UserSettings,
} from './game/types';
import { AiResearchLabView } from './components/AiResearchLabView';
import { CardVisual } from './components/CardVisual';
import { CollectionDeckView } from './components/CollectionDeckView';
import { DesignIdeasModal } from './components/DesignIdeasModal';
import { DuelArenaView } from './components/DuelArenaView';
import { HoloStudio3DModal } from './components/HoloStudio3DModal';
import { MenuAmbientBackdrop } from './components/MenuAmbientBackdrop';
import {
  MultiplayerLobbyView,
  OpenRoomInfo,
  TournamentMatchInfo,
} from './components/MultiplayerLobbyView';
import { PackShopView } from './components/PackShopView';
import { StoryMapView } from './components/StoryMapView';
import { NavDestination, UnifiedNavHeader } from './components/UnifiedNavHeader';

type AppView =
  | 'TITLE'
  | 'HUB'
  | 'DUEL'
  | 'STORY'
  | 'SHOP'
  | 'COLLECTION'
  | 'AI_LAB'
  | 'MULTIPLAYER'
  | 'IDEAS';

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'HUB';
    }
    return 'TITLE';
  });

  // Active Duel context
  const [activeDuel, setActiveDuel] = useState<DuelState | null>(null);
  const [activeStoryNode, setActiveStoryNode] = useState<StoryDuelistNode | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<DuelPuzzleDef | null>(null);
  const [activeTournamentMatch, setActiveTournamentMatch] = useState<TournamentMatchInfo | null>(
    null
  );
  const [tournamentRound, setTournamentRound] = useState<number>(1);
  const [gauntletFloor, setGauntletFloor] = useState<number>(1);
  const [activeGauntletFloor, setActiveGauntletFloor] = useState<number | null>(null);
  const [isDraftDuel, setIsDraftDuel] = useState(false);

  // Settings & Replay Archive modals + Studio Hologramme 3D + SFX Calibration Mixer + KaibaCorp Holo Curtain Transition
  const [showSettings, setShowSettings] = useState(false);
  const [showReplays, setShowReplays] = useState(false);
  const [studio3DCardId, setStudio3DCardId] = useState<string | null>(null);
  const [selectedReplay, setSelectedReplay] = useState<SavedReplay | null>(null);
  const [replayIndex, setReplayIndex] = useState(0);
  const [sfxVol, setSfxVol] = useState(() => Math.round(soundEngine.getSfxVolumeScale() * 100));
  const [musicVol, setMusicVol] = useState(() => Math.round(soundEngine.getMusicVolumeScale() * 100));
  const [masteringPreset, setMasteringPreset] = useState<AudioMasteringPresetId>(() =>
    soundEngine.getMasteringPreset()
  );
  const [holoCurtain, setHoloCurtain] = useState<{ key: number; label: string } | null>(null);
  const [hoveredTitleCard, setHoveredTitleCard] = useState<
    'magicien_sombre' | 'dragon_blanc_yeux_bleus' | 'slifer_dragon_ciel'
  >('dragon_blanc_yeux_bleus');
  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isFullscreenMode, setIsFullscreenMode] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  useEffect(() => {
    const onResize = () => setIsNarrowScreen(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toggleFullscreenMode = () => {
    if (typeof document === 'undefined') return;
    const nextState = !isFullscreenMode;
    setIsFullscreenMode(nextState);
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void>;
        webkitFullscreenElement?: Element | null;
      };
      const currentlyNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (nextState && !currentlyNativeFs) {
        if (typeof docEl.requestFullscreen === 'function') {
          docEl.requestFullscreen().catch(() => {
            // Iframe or browser policy blocked native fullscreen; keep immersive fullscreen state active
          });
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          docEl.webkitRequestFullscreen().catch(() => {});
        }
      } else if (!nextState && currentlyNativeFs) {
        if (typeof doc.exitFullscreen === 'function') {
          doc.exitFullscreen().catch(() => {});
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          doc.webkitExitFullscreen().catch(() => {});
        }
      }
    } catch {
      // Fallback: immersive fullscreen state remains toggled
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const nativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreenMode(nativeFs);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        soundEngine.playMechanicalClick(1.12);
        toggleFullscreenMode();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  });

  useEffect(() => {
    document.body.dataset.fullscreenMode = isFullscreenMode ? 'true' : 'false';
  }, [isFullscreenMode]);

  const isMobileMode = Boolean(profile.settings.mobileMode) || isNarrowScreen;

  const navigateWithHoloCurtain = (nextView: AppView, label?: string) => {
    if (nextView === view) return;
    soundEngine.playHoloCurtain();
    setHoloCurtain({
      key: Date.now(),
      label:
        label ??
        (nextView === 'DUEL'
          ? 'COLISÉE 3D SOLID-VISION'
          : nextView === 'STORY'
            ? 'CARTE HISTOIRE & PUZZLES'
            : nextView === 'SHOP'
              ? 'BOUTIQUE BOOSTERS KAIBACORP'
              : nextView === 'COLLECTION'
                ? 'DECK BUILDER PRO & FORGE'
                : nextView === 'AI_LAB'
                  ? 'LABORATOIRE IA & RECHERCHE WEB'
                  : nextView === 'MULTIPLAYER'
                    ? 'SALON EN LIGNE & TOURNOI'
                    : 'QUARTIER GÉNÉRAL HOLO-NEXUS'),
    });
    setView(nextView);
  };

  useEffect(() => {
    if (!holoCurtain) return;
    const t = window.setTimeout(() => setHoloCurtain(null), 580);
    return () => window.clearTimeout(t);
  }, [holoCurtain?.key]);

  // Multiplayer WebSocket state
  const wsRef = useRef<WebSocket | null>(null);
  const [mpStatus, setMpStatus] = useState<
    'idle' | 'connecting' | 'waiting' | 'connected' | 'error'
  >('idle');
  const [mpRoomCode, setMpRoomCode] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpState, setMpState] = useState<DuelState | null>(null);
  const [mpOpenRooms, setMpOpenRooms] = useState<OpenRoomInfo[]>([]);

  // Sync Accessibility CSS classes & Audio settings onto document.body & soundEngine
  useEffect(() => {
    document.body.classList.toggle('high-contrast', profile.settings.highContrast);
    document.body.classList.toggle('reduced-motion', profile.settings.reducedMotion);
    document.body.dataset.mobileMode = isMobileMode ? 'true' : 'false';
    soundEngine.setMuted(!profile.settings.sfxEnabled);
    soundEngine.setMusicEnabled(profile.settings.musicEnabled);
  }, [profile.settings, isMobileMode]);

  // Mirror state machine to document.body.dataset.state, manage Egyptian menu BGM, & support Enter/Space on TITLE
  useEffect(() => {
    document.body.dataset.state =
      view === 'TITLE' ? 'title' : view === 'DUEL' ? 'playing' : 'hub';

    if (view !== 'DUEL') {
      soundEngine.setCriticalLowLpState(false);
      soundEngine.startMenuMusic();
    }

    if (view !== 'TITLE') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        soundEngine.playGameLaunch();
        setView('HUB');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  const handleUpdateSettings = (partial: Partial<UserSettings>) => {
    setProfile((prev) => updateProfileSettings(prev, partial));
  };

  // Pick arena skin according to Random vs Manual 6-Universe configuration
  const pickNextDuelArena = (): ArenaSkinId => {
    const resolved = resolveDuelArenaSkin(profile);
    setProfile(resolved.updatedProfile);
    return resolved.arenaSkin;
  };

  // Start Quick Duel vs Seto Kaiba / Classic Rival
  const startQuickDuel = () => {
    soundEngine.playGameLaunch();
    const chosenArena = pickNextDuelArena();
    const rival = STORY_NODES[3]; // Seto Kaiba Classic Deck
    const initial = createInitialDuelState({
      playerName: profile.duelistName,
      playerDeck: profile.activeDeck,
      playerExtraDeck: profile.extraDeck,
      opponentName: 'Seto Kaiba (IA)',
      opponentTitle: 'Duel Rapide Solid-Vision',
      opponentDeck: rival.deckIds,
      opponentExtraDeck: rival.extraDeckIds,
      mode: 'QUICK',
      arenaSkin: chosenArena,
    });
    setActiveStoryNode(null);
    setActivePuzzle(null);
    setActiveTournamentMatch(null);
    setIsDraftDuel(false);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain(
      'DUEL',
      `UNIVERS 3D : ${ARENA_UNIVERSE_LABELS[chosenArena]?.title.toUpperCase() ?? 'COLISÉE 3D'}`
    );
  };

  // Start Story Chapter Duel
  const startStoryDuel = (node: StoryDuelistNode) => {
    const chosenArena = pickNextDuelArena();
    const initial = createInitialDuelState({
      playerName: profile.duelistName,
      playerDeck: profile.activeDeck,
      playerExtraDeck: profile.extraDeck,
      opponentName: node.name,
      opponentTitle: node.title,
      opponentDeck: node.deckIds,
      opponentExtraDeck: node.extraDeckIds,
      mode: 'STORY',
      storyNodeId: node.id,
      specialRule: node.specialRule,
      arenaSkin: chosenArena,
    });
    setActiveStoryNode(node);
    setActivePuzzle(null);
    setActiveTournamentMatch(null);
    setIsDraftDuel(false);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain('DUEL', `DUEL HISTOIRE : ${node.name.toUpperCase()}`);
  };

  // Start 1-Turn Duel Puzzle
  const startPuzzleDuel = (puzzle: DuelPuzzleDef) => {
    const chosenArena = pickNextDuelArena();
    const initial = puzzle.buildState(profile.duelistName, chosenArena);
    setActiveStoryNode(null);
    setActivePuzzle(puzzle);
    setActiveTournamentMatch(null);
    setIsDraftDuel(false);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain('DUEL', `PUZZLE TACTIQUE : ${puzzle.title.toUpperCase()}`);
  };

  // Start Sealed Draft Duel
  const startDraftDuel = (draftMain: string[], draftExtra: string[]) => {
    const chosenArena = pickNextDuelArena();
    const rival = STORY_NODES[1];
    const initial = createInitialDuelState({
      playerName: profile.duelistName,
      playerDeck: draftMain,
      playerExtraDeck: draftExtra,
      opponentName: 'Duelliste Scellé',
      opponentTitle: 'Arène Draft 6 Boosters',
      opponentDeck: rival.deckIds,
      opponentExtraDeck: rival.extraDeckIds,
      mode: 'DRAFT',
      arenaSkin: chosenArena,
    });
    setActiveStoryNode(null);
    setActivePuzzle(null);
    setActiveTournamentMatch(null);
    setIsDraftDuel(true);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain('DUEL', 'ARÈNE DRAFT 6 BOOSTERS');
  };

  // Start Battle City Tournament Match
  const startTournamentMatch = (match: TournamentMatchInfo) => {
    const chosenArena = pickNextDuelArena();
    const initial = createInitialDuelState({
      playerName: profile.duelistName,
      playerDeck: profile.activeDeck,
      playerExtraDeck: profile.extraDeck,
      opponentName: match.opponentName,
      opponentTitle: match.opponentTitle,
      opponentDeck: match.opponentDeck,
      opponentExtraDeck: match.opponentExtraDeck,
      mode: 'TOURNAMENT',
      arenaSkin: chosenArena,
    });
    setActiveStoryNode(null);
    setActivePuzzle(null);
    setActiveTournamentMatch(match);
    setActiveGauntletFloor(null);
    setIsDraftDuel(false);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain('DUEL', `TOURNOI BATTLE CITY : ${match.opponentName.toUpperCase()}`);
  };

  // Start Tour du Pharaon (Gauntlet 5-Floor Survival)
  const startGauntletFloor = (floor: number) => {
    const floorDef = GAUNTLET_FLOORS.find((f) => f.floor === floor) ?? GAUNTLET_FLOORS[0];
    const chosenArena = pickNextDuelArena();
    const initial = createInitialDuelState({
      playerName: profile.duelistName,
      playerDeck: profile.activeDeck,
      playerExtraDeck: profile.extraDeck,
      opponentName: floorDef.opponentName,
      opponentTitle: `Étage ${floorDef.floor}/5 · ${floorDef.title}`,
      opponentDeck: floorDef.deckIds,
      opponentExtraDeck: floorDef.extraDeckIds,
      mode: 'GAUNTLET',
      specialRule: floorDef.specialRule,
      arenaSkin: chosenArena,
    });
    initial.gauntletFloor = floorDef.floor;
    initial.players.opponent.lp = floorDef.opponentLp;
    initial.players.opponent.maxLp = floorDef.opponentLp;

    setActiveStoryNode(null);
    setActivePuzzle(null);
    setActiveTournamentMatch(null);
    setActiveGauntletFloor(floorDef.floor);
    setIsDraftDuel(false);
    setMpState(null);
    setActiveDuel(initial);
    navigateWithHoloCurtain(
      'DUEL',
      `TOUR DU PHARAON · ÉTAGE ${floorDef.floor} — ${floorDef.opponentName.toUpperCase()}`
    );
  };

  // WebSocket Multiplayer helpers
  const closeWs = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setMpStatus('idle');
    setMpRoomCode(null);
    setMpState(null);
  };

  const connectMultiplayer = (
    payload: { type: 'CREATE_ROOM' | 'QUICK_MATCH' | 'JOIN_ROOM'; code?: string }
  ) => {
    closeWs();
    setMpStatus('connecting');
    setMpError(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: payload.type,
          roomCode: payload.code,
          code: payload.code,
          playerName: profile.duelistName,
          name: profile.duelistName,
          deck: profile.activeDeck,
          extraDeck: profile.extraDeck,
          arenaSkin: profile.equippedArena,
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string);
        if (msg.type === 'CONNECTED' || msg.type === 'ROOMS_UPDATE') {
          if (Array.isArray(msg.openRooms)) {
            setMpOpenRooms(msg.openRooms as OpenRoomInfo[]);
          }
        } else if (
          msg.type === 'ROOM_CREATED' ||
          msg.type === 'MATCH_QUEUED' ||
          msg.type === 'WAITING'
        ) {
          setMpStatus('waiting');
          const resolvedCode = msg.roomCode ?? msg.code;
          if (resolvedCode) setMpRoomCode(resolvedCode);
        } else if (
          msg.type === 'DUEL_START' ||
          msg.type === 'DUEL_STATE' ||
          msg.type === 'MATCH_FOUND' ||
          msg.type === 'STATE_UPDATE'
        ) {
          setMpStatus('connected');
          setMpState(msg.state as DuelState);
          setActiveDuel(msg.state as DuelState);
          setView('DUEL');
        } else if (msg.type === 'OPPONENT_LEFT') {
          setMpError(msg.message ?? 'Votre adversaire a quitté le duel.');
          setMpStatus('idle');
        } else if (msg.type === 'ERROR') {
          setMpStatus('error');
          setMpError(msg.message ?? 'Erreur serveur multijoueur.');
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onerror = () => {
      setMpStatus('error');
      setMpError('Connexion WebSocket interrompue. Vérifiez que le serveur est actif.');
    };
  };

  const sendMultiplayerAction = (action: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'DUEL_ACTION', action }));
    }
  };

  // Handle Duel Exit & Progression Rewards
  const handleExitDuel = (finalState: DuelState) => {
    const won = finalState.winner === 'player';
    const isFinished = Boolean(finalState.winner);

    if (isFinished) {
      const isTourneyFinal = Boolean(activeTournamentMatch && activeTournamentMatch.round === 3);
      const gauntletDef =
        activeGauntletFloor !== null
          ? GAUNTLET_FLOORS.find((f) => f.floor === activeGauntletFloor)
          : undefined;

      const rewardGems = activePuzzle
        ? won
          ? activePuzzle.rewardGems
          : 0
        : gauntletDef
          ? won
            ? gauntletDef.rewardGems
            : 50
          : activeStoryNode
            ? won
              ? activeStoryNode.rewardGems
              : 45
            : isTourneyFinal && won
              ? 500
              : isDraftDuel && won
                ? 220
                : won
                  ? 130
                  : 45;

      const updated = recordDuelOutcome(profile, won, {
        storyNodeId: activeStoryNode?.id,
        rewardGems,
        rewardCardId: activeStoryNode?.rewardCardId,
        faction: activeStoryNode?.faction,
        puzzleId: activePuzzle?.id,
        duelState: finalState,
        isDraft: isDraftDuel,
        isTournamentFinal: isTourneyFinal,
        gauntletFloorCleared: won && activeGauntletFloor !== null ? activeGauntletFloor : undefined,
      });
      setProfile(updated);

      if (activeTournamentMatch) {
        if (won) setTournamentRound((r) => Math.min(4, r + 1));
        else setTournamentRound(1);
      }

      if (activeGauntletFloor !== null) {
        if (won) {
          setGauntletFloor((prev) =>
            activeGauntletFloor >= GAUNTLET_FLOORS.length
              ? 1
              : Math.max(prev, activeGauntletFloor + 1)
          );
        } else {
          setGauntletFloor(1);
        }
      }
    }

    const returnView: AppView = activeStoryNode || activePuzzle
      ? 'STORY'
      : activeTournamentMatch || activeGauntletFloor !== null || isDraftDuel || mpState
        ? 'MULTIPLAYER'
        : 'HUB';

    if (mpState) closeWs();
    setActiveDuel(null);
    setActiveStoryNode(null);
    setActivePuzzle(null);
    setActiveTournamentMatch(null);
    setActiveGauntletFloor(null);
    setIsDraftDuel(false);
    setView(returnView);
  };

  const featuredCards = profile.activeDeck.slice(0, 4).map((id) => getCard(id));

  const hubTiles = [
    {
      id: 'STORY' as const,
      icon: Compass,
      iconClasses: 'bg-amber-500/15 border-amber-400/50 text-amber-300',
      title: 'Mode Histoire & Puzzles',
      desc: '7 Chapitres (Joey, Kaiba, Yugi, Marik, Bakura), Factions, Raid Boss et 5 Duel Puzzles en 1 tour.',
      meta: `${profile.defeatedStoryIds.length}/${STORY_NODES.length} Chapitres · ${profile.solvedPuzzleIds.length}/${DUEL_PUZZLES.length} Puzzles`,
      metaColor: 'text-cyan-300',
    },
    {
      id: 'SHOP' as const,
      icon: Gift,
      iconClasses: 'bg-fuchsia-500/15 border-fuchsia-400/50 text-fuchsia-300',
      title: 'Boosters & Cosmétiques',
      desc: 'Déchirez vos boosters Yugi, Kaiba, Joey & Dieux Égyptiens, et équipez Arènes & Compagnons 3D.',
      meta: `Pity UR/SHR : ${profile.pityCounter}/10 · ${profile.gems.toLocaleString('fr-FR')} Gemmes`,
      metaColor: 'text-amber-300',
    },
    {
      id: 'COLLECTION' as const,
      icon: Layers,
      iconClasses: 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300',
      title: 'Deck Builder Pro & Forge',
      desc: 'Filtres avancés, Courbe de Niveaux, 4 Presets Légendaires, Simulateur de Main, Codes de Deck & Forge.',
      meta: `${Object.values(profile.collection).filter((v) => v > 0).length} cartes uniques · ${profile.holoDust.toLocaleString('fr-FR')} Éclats`,
      metaColor: 'text-cyan-300',
    },
    {
      id: 'MULTIPLAYER' as const,
      icon: Trophy,
      iconClasses: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300',
      title: 'En Ligne, Tour du Pharaon & Tournoi',
      desc: 'Salons WebSocket temps réel, Mode Draft, Tournoi Battle City et Ascension Tour du Pharaon (5 Étages).',
      meta: `${profile.tournamentWins} Coupes · Tour ${profile.bestGauntletFloor ?? 0}/5`,
      metaColor: 'text-emerald-300',
    },
  ];

  const showUnifiedNav =
    view === 'HUB' ||
    view === 'STORY' ||
    view === 'SHOP' ||
    view === 'COLLECTION' ||
    view === 'AI_LAB' ||
    view === 'MULTIPLAYER';

  const handleNavNavigate = (dest: NavDestination) => {
    if (view === 'MULTIPLAYER' && dest !== 'MULTIPLAYER') {
      closeWs();
    }
    navigateWithHoloCurtain(dest);
  };

  // =========================================================================
  // FULL APP VIEW SWITCHER WITH ANIMATED HOLOGRAPHIC TRANSITIONS
  // =========================================================================
  return (
    <div className="min-h-screen w-full bg-[#070a12] flex flex-col">
      {/* KaibaCorp Holographic Shutter Curtain & Golden Millennium Flash Transition */}
      {holoCurtain && !profile.settings.reducedMotion && (
        <div
          key={holoCurtain.key}
          data-testid="holo-screen-transition"
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex items-center justify-center"
        >
          <div className="animate-holo-shutter-top absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#040916] via-[#09152b]/95 to-[#0d2244]/95 border-b-2 border-cyan-300 shadow-[0_12px_36px_rgba(34,211,238,0.45)]" />
          <div className="animate-holo-shutter-bottom absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#040916] via-[#09152b]/95 to-[#0d2244]/95 border-t-2 border-amber-300 shadow-[0_-12px_36px_rgba(250,204,21,0.45)]" />
          <div className="animate-holo-gold-flash relative z-10 px-8 py-3 rounded-xl bg-[#140e02]/95 border-2 border-amber-300 shadow-[0_0_65px_rgba(250,204,21,0.85)] text-center">
            <div className="font-mono-num text-[10px] font-bold tracking-[0.32em] text-cyan-300 uppercase">
              KAIBACORP SOLID-VISION LINK
            </div>
            <div className="font-display text-lg sm:text-xl font-black tracking-[0.18em] text-amber-300">
              {holoCurtain.label}
            </div>
          </div>
        </div>
      )}
      {showUnifiedNav && (
        <UnifiedNavHeader
          activeView={view as NavDestination}
          profile={profile}
          isMobileMode={isMobileMode}
          onToggleMobileMode={() =>
            handleUpdateSettings({ mobileMode: !profile.settings.mobileMode })
          }
          isFullscreenMode={isFullscreenMode}
          onToggleFullscreen={toggleFullscreenMode}
          onNavigate={handleNavNavigate}
          onStartQuickDuel={startQuickDuel}
          onOpenSettings={() => setShowSettings(true)}
          onOpenReplays={() => setShowReplays(true)}
        />
      )}
      {/* VIEW 1: NEO-EGYPTIAN & KAIBACORP ANIMATED TITLE SCREEN */}
      {view === 'TITLE' && (
        <motion.div
          key="view-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="relative min-h-screen w-full overflow-hidden bg-[#070a12] text-slate-100 flex flex-col justify-between"
        >
          {/* Background Atmospheric Artwork with Slow Zoom */}
          <motion.img
            src={ART_ASSETS.titleBg}
            alt=""
            aria-hidden="true"
            initial={{ scale: 1.08, opacity: 0 }}
            animate={{ scale: 1.02, opacity: 0.36 }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#070a12]/80 via-[#080d1a]/65 to-[#070a12]" />
          <MenuAmbientBackdrop variant="gold" />

          <motion.header
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 px-6 sm:px-10 py-4 bg-[#070b16]/80 border-b border-amber-500/30 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              {/* Animated Mini Audio Equalizer */}
              <div
                data-testid="title-telemetry-eq"
                aria-hidden="true"
                className="flex items-end gap-0.5 h-3.5 px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-500/40"
              >
                <span className="w-0.5 h-2 bg-amber-400 animate-pulse" />
                <span className="w-0.5 h-3 bg-cyan-400 animate-bounce" />
                <span className="w-0.5 h-1.5 bg-amber-300 animate-pulse" />
                <span className="w-0.5 h-2.5 bg-cyan-300 animate-bounce" />
              </div>
              <div className="font-display text-xs sm:text-sm font-bold tracking-[0.22em] text-amber-300 uppercase">
                KAIBACORP · SOLID-VISION DUEL SYSTEM
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div
                data-testid="title-catalog-telemetry"
                className="hidden md:flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0b1326]/90 border border-cyan-500/40 font-mono-num text-[11px] text-cyan-200"
              >
                <span className="text-amber-300 font-bold">150+ CARTES</span>
                <span className="text-slate-600">•</span>
                <span>6 ARÈNES 3D</span>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-300">6 OST ÉPIQUES</span>
              </div>
              <button
                type="button"
                data-testid="title-toggle-fullscreen"
                onClick={() => {
                  soundEngine.playMechanicalClick(1.12);
                  toggleFullscreenMode();
                }}
                aria-label={isFullscreenMode ? 'Quitter le Mode Plein Écran' : 'Activer le Mode Plein Écran'}
                title="Basculer le Mode Plein Écran (Raccourci : F)"
                className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 font-display text-[11px] font-bold cursor-pointer transition-colors ${
                  isFullscreenMode
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.35)]'
                    : 'bg-[#0d1527]/90 hover:bg-slate-800 border-amber-400/50 text-amber-200'
                }`}
              >
                {isFullscreenMode ? (
                  <Minimize2 className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>{isFullscreenMode ? 'Quitter Plein Écran' : 'Plein Écran'}</span>
              </button>
            </div>
          </motion.header>

          <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-5xl mx-auto gap-4 py-4">
            {/* Levitating Golden Millennium Puzzle Emblem + Dual Rotating Hieroglyphic Astral Halo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.5, y: -24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.08 }}
              className="relative flex flex-col items-center justify-center py-2"
            >
              <div className="pointer-events-none absolute w-32 h-32 rounded-full bg-amber-400/20 blur-xl animate-pack-aura" />
              {/* Dual Rotating Hieroglyphic Astral Halo */}
              <svg
                data-testid="title-astral-halo"
                viewBox="0 0 160 160"
                className="pointer-events-none absolute w-28 h-28 sm:w-32 sm:h-32 opacity-85 animate-[spin_26s_linear_infinite]"
                aria-hidden="true"
              >
                <circle
                  cx="80"
                  cy="80"
                  r="72"
                  fill="none"
                  stroke="#facc15"
                  strokeWidth="1.2"
                  strokeDasharray="6 4 2 4"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="58"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="1"
                  strokeDasharray="10 6"
                />
                <polygon
                  points="80,10 95,42 130,42 102,62 112,95 80,75 48,95 58,62 30,42 65,42"
                  fill="none"
                  stroke="#facc15"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
              </svg>
              <div className="animate-levitate relative z-10">
                <svg
                  viewBox="0 0 120 110"
                  className="w-16 h-14 drop-shadow-[0_0_28px_rgba(250,204,21,0.78)]"
                  aria-hidden="true"
                >
                  <polygon
                    points="10,12 110,12 60,102"
                    fill="url(#millenniumGold)"
                    stroke="#fef08a"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  {/* Beveled gold specular facet shading */}
                  <polygon points="14,14 60,14 60,96" fill="rgba(255,255,255,0.16)" />
                  <polygon points="60,14 106,14 60,96" fill="rgba(28,19,6,0.16)" />
                  <polygon
                    points="22,20 98,20 60,88"
                    fill="none"
                    stroke="rgba(254,240,138,0.52)"
                    strokeWidth="1.2"
                  />
                  <ellipse cx="60" cy="42" rx="19" ry="10" fill="none" stroke="#1c1306" strokeWidth="3.2" />
                  <circle cx="60" cy="42" r="5" fill="#1c1306" />
                  <circle cx="58.4" cy="40.4" r="1.5" fill="#fef08a" />
                  <path d="M60 52 L60 72 M50 64 Q60 74 70 64" fill="none" stroke="#1c1306" strokeWidth="2.8" strokeLinecap="round" />
                  <defs>
                    <linearGradient id="millenniumGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fef9c3" />
                      <stop offset="32%" stopColor="#facc15" />
                      <stop offset="70%" stopColor="#d97706" />
                      <stop offset="100%" stopColor="#78350f" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </motion.div>

            {/* Iconic 3-Card Animated Fan Showcase with Interactive Lore Tag */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-end justify-center -space-x-6 sm:-space-x-4 mb-1">
                <motion.div
                  initial={{ opacity: 0, x: -70, y: 40, rotate: -26 }}
                  animate={{ opacity: 0.96, x: 0, y: 12, rotate: -12 }}
                  whileHover={{ y: -12, rotate: -6, scale: 1.08, zIndex: 30 }}
                  transition={{ type: 'spring', stiffness: 250, damping: 20, delay: 0.16 }}
                  onMouseEnter={() => setHoveredTitleCard('magicien_sombre')}
                >
                  <CardVisual
                    card={getCard('magicien_sombre')}
                    size="sm"
                    selected={hoveredTitleCard === 'magicien_sombre'}
                  />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 55, scale: 0.78 }}
                  animate={{ opacity: 1, y: 0, scale: 1.12 }}
                  whileHover={{ y: -16, scale: 1.18, zIndex: 30 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.24 }}
                  className="z-10"
                  onMouseEnter={() => setHoveredTitleCard('dragon_blanc_yeux_bleus')}
                >
                  <div className="animate-levitate-gentle">
                    <CardVisual
                      card={getCard('dragon_blanc_yeux_bleus')}
                      size="sm"
                      selected={hoveredTitleCard === 'dragon_blanc_yeux_bleus'}
                    />
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, x: 70, y: 40, rotate: 26 }}
                  animate={{ opacity: 0.96, x: 0, y: 12, rotate: 12 }}
                  whileHover={{ y: -12, rotate: 6, scale: 1.08, zIndex: 30 }}
                  transition={{ type: 'spring', stiffness: 250, damping: 20, delay: 0.32 }}
                  onMouseEnter={() => setHoveredTitleCard('slifer_dragon_ciel')}
                >
                  <CardVisual
                    card={getCard('slifer_dragon_ciel')}
                    size="sm"
                    selected={hoveredTitleCard === 'slifer_dragon_ciel'}
                  />
                </motion.div>
              </div>

              {/* Dynamic Legendary Card Lore Banner */}
              <div
                data-testid="title-card-lore-banner"
                className="px-4 py-1.5 rounded-xl bg-[#0c1528]/90 border border-amber-400/45 shadow-[0_0_20px_rgba(250,204,21,0.18)] flex items-center gap-2 text-xs"
              >
                <span className="font-display font-black text-amber-300 uppercase">
                  {hoveredTitleCard === 'magicien_sombre'
                    ? 'Magicien Sombre (ATK 2500 / DEF 2100)'
                    : hoveredTitleCard === 'slifer_dragon_ciel'
                      ? 'Slifer, le Dragon du Ciel (Dieu Égyptien · ATK X000)'
                      : 'Dragon Blanc aux Yeux Bleus (ATK 3000 / DEF 2500)'}
                </span>
                <span className="text-slate-500 hidden sm:inline">—</span>
                <span className="text-cyan-200 hidden sm:inline">
                  {hoveredTitleCard === 'magicien_sombre'
                    ? 'Attaque 3D : Magie Noire Absolue & Sceau du Pharaon'
                    : hoveredTitleCard === 'slifer_dragon_ciel'
                      ? 'Attaque 3D : Foudre Rugissante & Appel Divin Tour 4+'
                      : 'Attaque 3D : Destruction Éclatante KaibaCorp'}
                </span>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight title-metal-gold text-balance-display">
                YU-GI-OH! HOLO-NEXUS
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed text-balance-display">
                Vraies cartes officielles Duel Monsters, plateau Master Duel 3D avec 6 univers d’arènes, hologrammes sculptés, compteur LP psychique, cérémonies 4 actes et Tournoi Battle City.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.46, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center justify-center gap-3.5 mt-1"
            >
              <motion.button
                type="button"
                data-start="true"
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  soundEngine.playGameLaunch();
                  setView('HUB');
                }}
                className="btn-holo-sheen px-8 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 text-slate-950 font-display text-base font-black tracking-wide flex items-center gap-2.5 shadow-[0_0_34px_rgba(234,179,8,0.5)] cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                ENTRER DANS L’ARÈNE
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={startQuickDuel}
                className="px-5 py-3.5 rounded-xl bg-[#0e172c]/90 hover:bg-[#162442] border border-cyan-400/60 text-cyan-200 font-display text-sm font-bold flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Swords className="w-4 h-4" />
                Duel Rapide 3D
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  soundEngine.playMechanicalClick(1.05);
                  setView('STORY');
                }}
                className="px-5 py-3.5 rounded-xl bg-[#151209]/90 hover:bg-[#241e0d] border border-amber-400/55 text-amber-200 font-display text-sm font-bold flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Compass className="w-4 h-4" />
                Mode Histoire
              </motion.button>
            </motion.div>
          </main>

          <motion.footer
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="relative z-10 px-6 py-3.5 bg-[#070b16]/80 border-t border-slate-800/80 text-center text-xs text-slate-400 flex flex-wrap items-center justify-center gap-3"
          >
            <span>Entrée / Espace : Lancer</span>
            <span>·</span>
            <span>F : Plein Écran</span>
            <span>·</span>
            <span>Double-Clic Carte en Duel : Zoom Hologramme 3D</span>
          </motion.footer>
        </motion.div>
      )}

      {/* VIEW: ACTIVE 3D DUEL ARENA */}
      {view === 'DUEL' && activeDuel && (
        <motion.div
          key="view-duel"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full min-h-screen"
        >
          <DuelArenaView
            initialState={activeDuel}
            sleeve={profile.equippedSleeve}
            companion={profile.equippedCompanion}
            settings={profile.settings}
            onUpdateSettings={handleUpdateSettings}
            isFullscreenMode={isFullscreenMode}
            onToggleFullscreen={toggleFullscreenMode}
            puzzleHint={activePuzzle?.hint}
            isMultiplayer={Boolean(mpState)}
            onMultiplayerAction={sendMultiplayerAction}
            externalState={mpState}
            onInspectHolo3D={() =>
              setProfile((prev) => incrementQuestProgress(prev, 'q_inspect_holo', 1))
            }
            onSummonBoss={() =>
              setProfile((prev) => incrementQuestProgress(prev, 'q_summon_boss', 1))
            }
            onExit={handleExitDuel}
          />
        </motion.div>
      )}

      {/* VIEW: STORY MAP */}
      {view === 'STORY' && (
        <motion.div
          key="view-story"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="w-full min-h-screen"
        >
          <StoryMapView
            profile={profile}
            onStartStoryDuel={startStoryDuel}
            onStartPuzzle={startPuzzleDuel}
            onBack={() => setView('HUB')}
          />
        </motion.div>
      )}

      {/* VIEW: BOOSTER SHOP */}
      {view === 'SHOP' && (
        <motion.div
          key="view-shop"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="w-full min-h-screen"
        >
          <PackShopView
            profile={profile}
            onUpdateProfile={setProfile}
            onBack={() => setView('HUB')}
          />
        </motion.div>
      )}

      {/* VIEW: DECK BUILDER PRO */}
      {view === 'COLLECTION' && (
        <motion.div
          key="view-collection"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="w-full min-h-screen"
        >
          <CollectionDeckView
            profile={profile}
            onUpdateProfile={setProfile}
            onBack={() => setView('HUB')}
            onOpenStudio3D={(cardId) => setStudio3DCardId(cardId)}
            onOpenAiLab={() => navigateWithHoloCurtain('AI_LAB')}
          />
        </motion.div>
      )}

      {/* VIEW: AI RESEARCH & SEMANTIC LAB */}
      {view === 'AI_LAB' && (
        <motion.div
          key="view-ai-lab"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="w-full min-h-screen flex flex-col"
        >
          <AiResearchLabView
            profile={profile}
            onUpdateProfile={setProfile}
            onOpenStudio3D={(cardId) => setStudio3DCardId(cardId)}
          />
        </motion.div>
      )}

      {/* VIEW: COMPETITIVE ARENA */}
      {view === 'MULTIPLAYER' && (
        <motion.div
          key="view-multiplayer"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="w-full min-h-screen"
        >
          <MultiplayerLobbyView
            profile={profile}
            connectionStatus={mpStatus}
            roomCode={mpRoomCode}
            errorMessage={mpError}
            openRooms={mpOpenRooms}
            tournamentRound={tournamentRound}
            gauntletFloor={gauntletFloor}
            onCreateRoom={() => connectMultiplayer({ type: 'CREATE_ROOM' })}
            onJoinRoom={(code) => connectMultiplayer({ type: 'JOIN_ROOM', code })}
            onQuickMatch={() => connectMultiplayer({ type: 'QUICK_MATCH' })}
            onStartDraftDuel={startDraftDuel}
            onStartTournamentMatch={startTournamentMatch}
            onResetTournament={() => setTournamentRound(1)}
            onStartGauntletFloor={startGauntletFloor}
            onBack={() => {
              closeWs();
              setView('HUB');
            }}
          />
        </motion.div>
      )}

      {/* VIEW: 8 DESIGN PILLARS */}
      {view === 'IDEAS' && (
        <motion.div
          key="view-ideas"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -18 }}
          transition={{ duration: 0.26 }}
          className="w-full min-h-screen"
        >
          <DesignIdeasModal onBack={() => setView('HUB')} />
        </motion.div>
      )}

      {/* VIEW 2: COMMAND HUB (ANIMATED NEO-EGYPTIAN & KAIBACORP MENU) */}
      {view === 'HUB' && (
        <motion.div
          key="view-hub"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.26 }}
          className="relative flex-1 w-full bg-[#070a12] text-slate-100 flex flex-col overflow-x-hidden"
        >
          <MenuAmbientBackdrop variant="gold" />

          {/* Main Command Center */}
          <main className="relative z-10 flex-1 p-6 max-w-[1380px] w-full mx-auto flex flex-col gap-6">
            {/* Hero Deck & Primary Duel Callout */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="millennium-frame rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-center relative overflow-hidden"
            >
              <div className="flex flex-col gap-4 relative z-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-display font-bold text-cyan-300 uppercase tracking-widest">
                    QUARTIER GÉNÉRAL KAIBACORP · DISQUE DE DUEL PRÊT
                  </span>
                  <span
                    data-testid="hub-equipped-title"
                    className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 font-display text-[11px] font-black text-amber-300 flex items-center gap-1"
                  >
                    <Crown className="w-3 h-3" />
                    {DUELIST_TITLE_LABELS[profile.equippedTitle ?? 'initie_domino'] ??
                      DUELIST_TITLE_LABELS.initie_domino}
                  </span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-black text-white leading-tight">
                  Invoquez vos légendes en <span className="text-amber-300">Hologrammes 3D & Relief 2.5D</span>
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                  Modèles 3D sculptés sur-mesure fidèles au lore de chaque carte, caméra libre 3D + zoom d’inspection par double-clic, attaques signature 3D, vortex d’éclats vers le Cimetière et arène réactive sous 2000 LP !
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={startQuickDuel}
                    className="btn-holo-sheen px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display text-sm font-black flex items-center gap-2 shadow-[0_0_24px_rgba(234,179,8,0.35)] cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    Lancer un Duel 3D Rapide
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.05);
                      setView('STORY');
                    }}
                    className="px-5 py-3 rounded-xl bg-[#111c33] hover:bg-[#19294a] border border-amber-500/45 text-amber-200 font-display text-sm font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Compass className="w-4 h-4" />
                    Mode Histoire & Puzzles
                  </motion.button>
                  <motion.button
                    type="button"
                    data-testid="hub-open-ai-lab-btn"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.08);
                      navigateWithHoloCurtain('AI_LAB');
                    }}
                    className="px-4 py-3 rounded-xl bg-[#0d1930] hover:bg-[#15284c] border border-cyan-400/50 text-cyan-200 font-display text-sm font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Brain className="w-4 h-4" />
                    Labo IA
                  </motion.button>
                  <motion.button
                    type="button"
                    data-testid="hub-open-studio-3d-btn"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      soundEngine.playHoloSummon(8, false);
                      setStudio3DCardId(profile.activeDeck[0] ?? 'dragon_blanc_yeux_bleus');
                    }}
                    className="px-4 py-3 rounded-xl bg-[#0b1b26] hover:bg-[#122b3d] border border-sky-400/50 text-sky-200 font-display text-sm font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Box className="w-4 h-4" />
                    Studio 3D
                  </motion.button>
                </div>

                {/* Duelist Tactical Record Strip (Element 3) */}
                <div
                  data-testid="hub-tactical-record"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80"
                >
                  <div className="px-3 py-1.5 rounded-lg bg-[#091224]/90 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase font-display">Bilan & Série</div>
                    <div className="font-mono-num text-xs font-bold text-emerald-300">
                      {profile.wins} V / <span className="text-rose-300">{profile.losses} D</span> ·{' '}
                      <span className="text-amber-300">🔥 {profile.winStreak ?? 0}</span>
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-[#091224]/90 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase font-display">Tour du Pharaon</div>
                    <div className="font-mono-num text-xs font-bold text-amber-300">
                      Record Étage {profile.bestGauntletFloor ?? 0}/5
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-[#091224]/90 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase font-display">Succès Pharaon</div>
                    <div className="font-mono-num text-xs font-bold text-cyan-300">
                      {(profile.achievementsUnlocked ?? []).length}/{ACHIEVEMENT_DEFS.length} Trophées
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-[#091224]/90 border border-slate-800">
                    <div className="text-[10px] text-slate-400 uppercase font-display">Carte Maîtresse</div>
                    <div className="font-display text-xs font-bold text-amber-200 truncate">
                      {featuredCards[0]?.name ?? 'Dragon Blanc'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Deck Real-Art Animated Fan Showcase */}
              <div className="flex flex-col items-center gap-3 relative z-10">
                <div className="flex items-center justify-center -space-x-5 py-2">
                  {featuredCards.map((c, i) => {
                    const baseRot = (i - 1.5) * 6;
                    return (
                      <motion.div
                        key={`${c.id}_${i}`}
                        initial={{ opacity: 0, y: 36, rotate: baseRot * 1.8 }}
                        animate={{ opacity: 1, y: 0, rotate: baseRot }}
                        whileHover={{ y: -16, rotate: 0, scale: 1.12, zIndex: 30 }}
                        transition={{
                          delay: 0.1 + i * 0.07,
                          type: 'spring',
                          stiffness: 290,
                          damping: 20,
                        }}
                      >
                        <CardVisual card={c} size="sm" onClick={() => setView('COLLECTION')} />
                      </motion.div>
                    );
                  })}
                </div>
                <div className="text-xs font-display text-slate-300">
                  Deck Actif : <strong className="text-amber-300">{profile.activeDeck.length} cartes</strong> · Extra Deck :{' '}
                  <strong className="text-cyan-300">{profile.extraDeck.length} cartes</strong>
                </div>
              </div>
            </motion.section>

            {/* 4 Staggered Animated Core Mode Tiles */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {hubTiles.map((tile, idx) => {
                const Icon = tile.icon;
                return (
                  <motion.button
                    key={tile.id}
                    type="button"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.16 + idx * 0.075,
                      type: 'spring',
                      stiffness: 290,
                      damping: 24,
                    }}
                    whileHover={{ y: -7, scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.05);
                      navigateWithHoloCurtain(tile.id);
                    }}
                    className="kaiba-panel rounded-2xl p-5 text-left hover:border-amber-400/75 hover:shadow-[0_14px_34px_rgba(234,179,8,0.16)] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                  >
                    <motion.div
                      whileHover={{ rotate: [0, -8, 8, 0] }}
                      transition={{ duration: 0.4 }}
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center ${tile.iconClasses}`}
                    >
                      <Icon className="w-5 h-5" />
                    </motion.div>
                    <div>
                      <h3 className="font-display text-lg font-black text-white group-hover:text-amber-300 transition-colors">
                        {tile.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">{tile.desc}</p>
                    </div>
                    <div className={`text-xs font-mono-num ${tile.metaColor}`}>{tile.meta}</div>
                  </motion.button>
                );
              })}
            </section>

            {/* Battle City Quests & 3D Arenas Quick Command Bar */}
            <section
              data-testid="hub-battle-city-cosmetics"
              className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5"
            >
              {/* Quick 3D Multi-Universe Arena Selector (Random by default + Manual choice across 6 distinct universes) */}
              <div className="kaiba-panel rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-black text-amber-300">
                      6 Univers d’Arènes 3D Solid-Vision (Rotation Aléatoire ou Choix Manuel)
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      Chaque duel charge une architecture 3D complète (pyramides, gratte-ciels KaibaCorp, îles des Ombres, volcan, station orbitale ou temple boréal)
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="arena-mode-random"
                      onClick={() => {
                        soundEngine.playMechanicalClick(1.12);
                        setProfile((prev) => setArenaSelectionMode(prev, 'random'));
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-display font-bold cursor-pointer transition-all ${
                        (profile.arenaSelectionMode ?? 'random') === 'random'
                          ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.45)]'
                          : 'bg-[#0b1326] text-slate-300 border-slate-700 hover:border-amber-400/60'
                      }`}
                    >
                      🎲 Aléatoire (Défaut)
                    </button>
                    <button
                      type="button"
                      data-testid="arena-mode-manual"
                      onClick={() => {
                        soundEngine.playMechanicalClick(1.12);
                        setProfile((prev) => setArenaSelectionMode(prev, 'manual'));
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-display font-bold cursor-pointer transition-all ${
                        profile.arenaSelectionMode === 'manual'
                          ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                          : 'bg-[#0b1326] text-slate-300 border-slate-700 hover:border-cyan-400/60'
                      }`}
                    >
                      🎯 Choix Manuel
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_UNIVERSE_ARENAS.map((skinId) => {
                    const info = ARENA_UNIVERSE_LABELS[skinId];
                    const isEquipped = profile.equippedArena === skinId;
                    const isRandomMode = (profile.arenaSelectionMode ?? 'random') === 'random';
                    const accentBarBySkin: Record<ArenaSkinId, string> = {
                      millennium_gold: 'from-amber-400 via-yellow-300 to-orange-500',
                      pharaoh_sanctuary: 'from-amber-400 via-yellow-300 to-orange-500',
                      kaibacorp_cyan: 'from-cyan-400 via-sky-300 to-blue-500',
                      shadow_realm_void: 'from-purple-400 via-fuchsia-400 to-indigo-600',
                      battle_city_crimson: 'from-rose-500 via-orange-400 to-red-600',
                      cyber_dome: 'from-emerald-400 via-teal-300 to-cyan-500',
                      nordic_frost: 'from-sky-300 via-cyan-200 to-indigo-400',
                    };
                    return (
                      <button
                        key={skinId}
                        type="button"
                        data-testid={`hub-arena-${skinId}`}
                        onClick={() => {
                          soundEngine.setArenaAcoustics(skinId);
                          soundEngine.playMechanicalClick(1.14);
                          setProfile((prev) =>
                            setArenaSelectionMode(prev, 'manual', skinId)
                          );
                        }}
                        className={`relative overflow-hidden p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                          !isRandomMode && isEquipped
                            ? 'bg-gradient-to-br from-cyan-500/25 to-[#0c162b] border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                            : isRandomMode
                              ? 'bg-gradient-to-br from-amber-500/15 to-[#0b1326] border-amber-400/50 hover:border-amber-300'
                              : 'bg-[#0b1326] hover:border-cyan-400/70 border-slate-700'
                        }`}
                      >
                        <div
                          className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentBarBySkin[skinId]}`}
                        />
                        <div className="flex flex-col gap-0.5 pt-0.5 min-w-0">
                          <span className="font-mono-num text-[9px] font-bold tracking-wider uppercase text-amber-300/90 truncate">
                            {info.universeTag}
                          </span>
                          <span className="font-display text-xs font-black text-white leading-snug line-clamp-1">
                            {info.title}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-300 leading-snug line-clamp-2">
                          {info.shortDesc}
                        </div>
                        <div className="text-[10px] font-mono-num pt-0.5 border-t border-slate-800/80">
                          {isRandomMode ? (
                            <span className="text-amber-300 font-bold">
                              Rotation Aléatoire · Cliquer pour fixer
                            </span>
                          ) : isEquipped ? (
                            <span className="text-emerald-300 font-bold uppercase tracking-wider">
                              ARÈNE VERROUILLÉE
                            </span>
                          ) : (
                            <span className="text-cyan-300">Sélectionner cet univers</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Battle City Daily & 3D Hologram Quests Tracker with Visual Progress Bars */}
              <div className="kaiba-panel rounded-2xl p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm sm:text-base font-black text-cyan-200">
                    Quêtes Battle City & Objectifs 3D
                  </h3>
                  <span className="font-mono-num text-xs text-amber-300 font-bold">
                    Palier Saison {profile.seasonPassTier} ({profile.seasonPassXp}/100 XP)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {profile.dailyQuests.slice(0, 4).map((q) => {
                    const done = q.progress >= q.target;
                    const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                    return (
                      <div
                        key={q.id}
                        className="p-2.5 rounded-xl bg-[#091122] border border-slate-800 flex flex-col justify-between gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display text-[11px] font-bold text-white truncate">
                              {q.title}
                            </div>
                            <div className="font-mono-num text-[10px] text-cyan-300">
                              {q.progress}/{q.target} · +{q.rewardGems} Gemmes
                            </div>
                          </div>
                          {done && !q.claimed ? (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playPackReveal('SR');
                                setProfile((prev) => claimQuest(prev, q.id));
                              }}
                              className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[10px] font-black cursor-pointer shrink-0 shadow-[0_0_10px_rgba(250,204,21,0.5)]"
                            >
                              Récupérer
                            </button>
                          ) : (
                            <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                              {q.claimed ? '✓ Ok' : `${pct}%`}
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              q.claimed
                                ? 'bg-emerald-400'
                                : done
                                  ? 'bg-amber-400 animate-pulse'
                                  : 'bg-gradient-to-r from-cyan-400 to-amber-300'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Succès du Pharaon (Permanent Trophies & Gem Rewards) */}
            <section
              data-testid="hub-achievements-panel"
              className="kaiba-panel rounded-2xl p-4 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
                    <Trophy className="w-4 h-4" />
                    Succès du Pharaon & Trophées Légendaires
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Débloquez des succès permanents en enchaînant victoires, invocations divines, Pouvoirs du Millénaire et Tour du Pharaon.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#091224] border border-amber-400/40 font-mono-num text-xs font-bold text-amber-300">
                  {(profile.achievementsUnlocked ?? []).length}/{ACHIEVEMENT_DEFS.length} Débloqués
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {ACHIEVEMENT_DEFS.map((ach) => {
                  const unlocked = (profile.achievementsUnlocked ?? []).includes(ach.id);
                  const claimed = (profile.achievementsClaimed ?? []).includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 transition-colors ${
                        unlocked && !claimed
                          ? 'bg-amber-500/15 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.2)]'
                          : claimed
                            ? 'bg-emerald-950/30 border-emerald-400/45'
                            : 'bg-[#091122] border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-black text-white truncate">
                            {ach.title}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0">
                            +{ach.rewardGems}G
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-300 mt-1 leading-snug">
                          {ach.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        {unlocked && !claimed ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playAchievementUnlock();
                              setProfile((prev) => claimAchievement(prev, ach.id));
                            }}
                            className="w-full py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[10.5px] font-black cursor-pointer"
                          >
                            Récupérer +{ach.rewardGems} Gemmes
                          </button>
                        ) : claimed ? (
                          <span className="text-[10px] font-display font-bold text-emerald-300">
                            ✓ Trophée Réclamé
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono-num text-slate-400">
                            En cours…
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Bottom Compact Design Codex Link */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.48 }}
              className="flex justify-end"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, x: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  soundEngine.playMechanicalClick(0.95);
                  setView('IDEAS');
                }}
                className="px-4 py-2 rounded-lg bg-[#0d1425] hover:bg-slate-800 border border-slate-700 text-xs font-display font-bold text-slate-300 flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-amber-300" />
                Consulter les 8 Piliers de Game Design
              </motion.button>
            </motion.div>
          </main>
        </motion.div>
      )}

      {/* =================================================================== */}
      {/* GLOBAL ANIMATED MODAL: SETTINGS & ACCESSIBILITY (Pilier 08) */}
      {/* =================================================================== */}
          <AnimatePresence>
            {showSettings && (
              <motion.div
                key="modal-settings"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
              >
                  <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: 12 }}
                  transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                  className="millennium-frame rounded-2xl p-6 max-w-xl w-full flex flex-col gap-4 max-h-[88vh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-black text-amber-300">
                      Options Audio, Calibration SFX & Accessibilité
                    </h2>
                    <motion.button
                      type="button"
                      whileHover={{ rotate: 90, scale: 1.08 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setShowSettings(false)}
                      aria-label="Fermer les options"
                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </motion.button>
                  </div>

                  {/* Volume Calibration Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#091122] border border-cyan-500/35">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs font-display font-bold text-cyan-200">
                        <span className="flex items-center gap-1.5">
                          <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                          Volume SFX Anime
                        </span>
                        <span className="font-mono-num text-amber-300">{sfxVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={sfxVol}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setSfxVol(v);
                          soundEngine.setSfxVolumeScale(v / 100);
                        }}
                        aria-label="Volume des effets sonores"
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs font-display font-bold text-amber-200">
                        <span className="flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-300" />
                          Volume Musique
                        </span>
                        <span className="font-mono-num text-amber-300">{musicVol}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={musicVol}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setMusicVol(v);
                          soundEngine.setMusicVolumeScale(v / 100);
                        }}
                        aria-label="Volume de la musique"
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Studio Mastering Console & 6-Arena Convolution Reverb Selector */}
                  <div
                    data-testid="audio-mastering-console"
                    className="p-3.5 rounded-xl bg-[#091122] border border-amber-400/40 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-display text-xs font-black text-amber-300 uppercase tracking-wider">
                        Mastering Studio & Réverbération 3D
                      </span>
                      <span className="text-[10px] font-mono-num text-cyan-300">
                        Salle active : {soundEngine.getActiveArenaAcoustics().label}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(Object.keys(AUDIO_MASTERING_PRESETS) as AudioMasteringPresetId[]).map(
                        (presetKey) => {
                          const p = AUDIO_MASTERING_PRESETS[presetKey];
                          const active = masteringPreset === presetKey;
                          return (
                            <button
                              key={presetKey}
                              type="button"
                              data-testid={`mastering-preset-${presetKey}`}
                              onClick={() => {
                                setMasteringPreset(presetKey);
                                soundEngine.setMasteringPreset(presetKey);
                                soundEngine.playCrystalChime(1.18);
                              }}
                              className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                                active
                                  ? 'bg-amber-500/20 border-amber-300 shadow-[0_0_14px_rgba(250,204,21,0.28)]'
                                  : 'bg-[#0d172c] hover:bg-[#132240] border-slate-700/80'
                              }`}
                            >
                              <div
                                className={`font-display text-[11px] font-black ${
                                  active ? 'text-amber-200' : 'text-slate-200'
                                }`}
                              >
                                {p.title}
                              </div>
                              <div className="text-[9.5px] text-slate-400 leading-snug mt-0.5">
                                {p.shortDesc}
                              </div>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Interactive SFX Soundboard (Style Anime Yu-Gi-Oh! Classique) */}
                  <div
                    data-testid="sfx-soundboard"
                    className="p-3.5 rounded-xl bg-[#0b1326] border border-amber-500/40 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-black text-amber-300 uppercase tracking-wider">
                        Table d’Écoute SFX Studio (Réverbération 3D Active)
                      </span>
                      <span className="text-[10px] font-mono-num text-cyan-300">
                        EQ + Saturation + Convolver
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => soundEngine.playMillenniumPower('destiny_draw')}
                        className="px-2.5 py-2 rounded-lg bg-[#151833] hover:bg-[#1e244c] border border-amber-300/70 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-amber-200">
                          Cœur des Cartes
                        </div>
                        <div className="text-[9px] text-slate-400">Pouvoir Millénaire</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playExtraDeckSummon('SYNCHRO', 2)}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-cyan-300/65 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-cyan-200">
                          Invocation Synchro
                        </div>
                        <div className="text-[9px] text-slate-400">Anneaux & cristal</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playPackTear()}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-amber-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-amber-200">
                          Booster Foil
                        </div>
                        <div className="text-[9px] text-slate-400">Déchirure + cristal</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playLpDecompress(true)}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-rose-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-rose-200">
                          Compteur LP
                        </div>
                        <div className="text-[9px] text-slate-400">Cascade psychique</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playHoloSummon(8, true, 2)}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-cyan-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-cyan-200">
                          Invocation Boss
                        </div>
                        <div className="text-[9px] text-slate-400">Éclair + sub-bass</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playAttackImpact(true, 2, 'sword')}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-rose-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-rose-200">
                          Épée & Explosion
                        </div>
                        <div className="text-[9px] text-slate-400">Acier + onde choc</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playMillenniumPower('solid_vision_overdrive')}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-amber-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-amber-200">
                          Overdrive Plasma
                        </div>
                        <div className="text-[9px] text-slate-400">Turbine + boom</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => soundEngine.playAchievementUnlock()}
                        className="px-2.5 py-2 rounded-lg bg-[#111c35] hover:bg-[#192a4f] border border-emerald-400/50 text-left cursor-pointer transition-colors"
                      >
                        <div className="font-display text-[10.5px] font-bold text-emerald-200">
                          Trophée Pharaon
                        </div>
                        <div className="text-[9px] text-slate-400">Accord cristal d’or</div>
                      </button>
                    </div>
                  </div>

                  {(
                    [
                      {
                        key: 'sfxEnabled',
                        label: 'Effets Sonores Cinématiques 3D',
                        desc: 'Impacts de combat, explosions et ouverture de boosters',
                      },
                      {
                        key: 'musicEnabled',
                        label: 'Musique Orchestrale Adaptative',
                        desc: 'S’intensifie en Battle Phase et sous 2000 LP',
                      },
                      {
                        key: 'cinematicCam',
                        label: 'Caméra Cinématique 3D sur les Boss',
                        desc: 'Plongée 3D lors des invocations Nv 7+, Fusions et Dieux',
                      },
                      {
                        key: 'highContrast',
                        label: 'Mode Contraste Élevé (Accessibilité)',
                        desc: 'Renforce la lisibilité des bordures et des cartes',
                      },
                      {
                        key: 'reducedMotion',
                        label: 'Réduction de Mouvement (Accessibilité)',
                        desc: 'Désactive les secousses caméra et animations rapides',
                      },
                      {
                        key: 'mobileMode',
                        label: 'Mode Mobile (Interface Téléphone Tactile)',
                        desc: 'S’active automatiquement sur téléphone (< 768px) ou manuellement ici',
                      },
                    ] as const
                  ).map((opt, idx) => (
                    <motion.label
                      key={opt.key}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="p-3 rounded-xl bg-[#0a1122] hover:bg-[#101a32] border border-slate-800 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="font-display text-xs font-bold text-white">{opt.label}</div>
                        <div className="text-[11px] text-slate-400">{opt.desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={
                          opt.key === 'mobileMode'
                            ? isMobileMode
                            : Boolean(profile.settings[opt.key])
                        }
                        onChange={(e) => handleUpdateSettings({ [opt.key]: e.target.checked })}
                        className="w-4 h-4 accent-amber-400"
                      />
                    </motion.label>
                  ))}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* =================================================================== */}
          {/* ANIMATED MODAL: SAVED REPLAYS ARCHIVE (Pilier 07) */}
          {/* =================================================================== */}
          <AnimatePresence>
            {showReplays && (
              <motion.div
                key="modal-replays"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: 12 }}
                  transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                  className="millennium-frame rounded-2xl p-6 max-w-2xl w-full flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-black text-amber-300 flex items-center gap-2">
                      <Crown className="w-5 h-5" />
                      Archives des Replays Enregistrés ({profile.replays.length})
                    </h2>
                    <motion.button
                      type="button"
                      whileHover={{ rotate: 90, scale: 1.08 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        setShowReplays(false);
                        setSelectedReplay(null);
                      }}
                      aria-label="Fermer les replays"
                      className="p-1.5 rounded bg-slate-900 border border-slate-700 text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </motion.button>
                  </div>

                  {profile.replays.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-8">
                      Terminez un duel pour enregistrer automatiquement son Replay JSON ici !
                    </p>
                  ) : selectedReplay ? (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <div className="font-display text-sm font-bold text-white">
                          vs {selectedReplay.opponentName} ({selectedReplay.turns} tours)
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedReplay(null)}
                          className="text-xs text-cyan-300 hover:underline cursor-pointer"
                        >
                          ← Liste des Replays
                        </button>
                      </div>

                      <AnimatePresence mode="wait">
                        {selectedReplay.events[replayIndex] && (
                          <motion.div
                            key={replayIndex}
                            initial={{ opacity: 0, x: 14 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -14 }}
                            transition={{ duration: 0.18 }}
                            className="p-4 rounded-xl bg-[#091224] border border-amber-400/50 flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between text-xs font-mono-num text-amber-300">
                              <span>
                                Action {replayIndex + 1} / {selectedReplay.events.length} · Tour{' '}
                                {selectedReplay.events[replayIndex].turn} (
                                {selectedReplay.events[replayIndex].phase})
                              </span>
                              <span>
                                LP {selectedReplay.events[replayIndex].playerLp} vs{' '}
                                {selectedReplay.events[replayIndex].opponentLp}
                              </span>
                            </div>
                            <div className="text-sm text-white font-display">
                              {selectedReplay.events[replayIndex].detail}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="flex items-center justify-between gap-2">
                        <motion.button
                          type="button"
                          disabled={replayIndex === 0}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setReplayIndex((i) => Math.max(0, i - 1))}
                          className="px-4 py-2 rounded-lg bg-slate-900 disabled:opacity-40 border border-slate-700 text-xs font-display font-bold cursor-pointer"
                        >
                          ← Action Précédente
                        </motion.button>
                        <motion.button
                          type="button"
                          disabled={replayIndex >= selectedReplay.events.length - 1}
                          whileTap={{ scale: 0.96 }}
                          onClick={() =>
                            setReplayIndex((i) => Math.min(selectedReplay.events.length - 1, i + 1))
                          }
                          className="px-4 py-2 rounded-lg bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-display font-black cursor-pointer"
                        >
                          Action Suivante →
                        </motion.button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {profile.replays.map((rep, idx) => (
                        <motion.button
                          key={rep.id}
                          type="button"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          whileHover={{ x: 4 }}
                          onClick={() => {
                            setSelectedReplay(rep);
                            setReplayIndex(0);
                          }}
                          className="w-full p-3.5 rounded-xl bg-[#0a1222] hover:bg-[#111d36] border border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
                        >
                          <div>
                            <div className="font-display text-sm font-bold text-white">
                              {rep.winner === 'player' ? 'VICTOIRE' : 'DÉFAITE'} vs {rep.opponentName}
                            </div>
                            <div className="text-xs text-slate-400">
                              {rep.mode} · {rep.turns} tours · {rep.events.length} actions enregistrées
                            </div>
                          </div>
                          <span className="text-xs font-display font-bold text-cyan-300">Visionner →</span>
                        </motion.button>
                      ))}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

      {/* GLOBAL INTERACTIVE THREE.JS SOLID-VISION 3D HOLOGRAM STUDIO */}
      {studio3DCardId && (
        <HoloStudio3DModal
          initialCardId={studio3DCardId}
          onClose={() => setStudio3DCardId(null)}
        />
      )}
    </div>
  );
}
