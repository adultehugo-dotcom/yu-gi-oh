import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Dices,
  Flame,
  Globe,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { getCard } from '../game/cardDatabase';
import { generateDraftPool } from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import { GAUNTLET_FLOORS } from '../game/storyData';
import { PlayerProfile } from '../game/types';
import { CardArtwork } from './CardArtwork';
import { CardVisual } from './CardVisual';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';

export interface TournamentMatchInfo {
  round: 1 | 2 | 3;
  opponentName: string;
  opponentTitle: string;
  opponentDeck: string[];
  opponentExtraDeck: string[];
}

export interface OpenRoomInfo {
  roomCode: string;
  hostName: string;
  arenaSkin: string;
}

interface MultiplayerLobbyViewProps {
  profile: PlayerProfile;
  connectionStatus: 'idle' | 'connecting' | 'waiting' | 'connected' | 'error';
  roomCode: string | null;
  errorMessage: string | null;
  openRooms?: OpenRoomInfo[];
  tournamentRound: number; // 0 = not started, 1 = QF, 2 = SF, 3 = Final, 4 = Champion
  gauntletFloor?: number;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onQuickMatch: () => void;
  onStartDraftDuel: (draftMainDeck: string[], draftExtraDeck: string[]) => void;
  onStartTournamentMatch: (match: TournamentMatchInfo) => void;
  onResetTournament: () => void;
  onStartGauntletFloor?: (floor: number) => void;
  onBack: () => void;
}

type CompTab = 'ONLINE' | 'DRAFT' | 'TOURNAMENT' | 'GAUNTLET';

const TOURNAMENT_ROUNDS: TournamentMatchInfo[] = [
  {
    round: 1,
    opponentName: 'Rex Raptor',
    opponentTitle: 'Quart de Finale · Battle City',
    opponentDeck: [
      'dragon_noir_yeux_rouges',
      'boeuf_combat',
      'boeuf_combat',
      'gearfried',
      'gearfried',
      'raider_vorse',
      'bebe_dragon',
      'bebe_dragon',
      'genie_lampe',
      'garde_celte',
      'garde_celte',
      'elfe_mystique',
      'kuriboh',
      'pot_de_cupidite',
      'hache_du_desespoir',
      'hache_du_desespoir',
      'montagne',
      'kunai_avec_chaine',
      'trappe',
      'appel_etre_hante',
    ],
    opponentExtraDeck: ['spadassin_flammes'],
  },
  {
    round: 2,
    opponentName: 'Joey Wheeler',
    opponentTitle: 'Demi-Finale · Battle City',
    opponentDeck: [
      'dragon_noir_yeux_rouges',
      'jinzo',
      'magicien_du_temps',
      'bebe_dragon',
      'gearfried',
      'gearfried',
      'raider_vorse',
      'soldat_gemini',
      'boeuf_combat',
      'elfe_mystique',
      'soldat_pingouin',
      'kuriboh',
      'pot_de_cupidite',
      'polymerisation',
      'monster_reborn',
      'hache_du_desespoir',
      'typhon_espace_mystique',
      'force_de_miroir',
      'kunai_avec_chaine',
      'cylindre_magique',
    ],
    opponentExtraDeck: ['dragon_millenaire', 'spadassin_flammes', 'numero_39_utopie'],
  },
  {
    round: 3,
    opponentName: 'Seto Kaiba',
    opponentTitle: 'Grande Finale · Battle City',
    opponentDeck: [
      'dragon_blanc_yeux_bleus',
      'dragon_blanc_yeux_bleus',
      'obelisk_tourmenteur',
      'paladin_dragon_blanc',
      'rituel_dragon_blanc',
      'dragon_alexandrite',
      'dragon_alexandrite',
      'raider_vorse',
      'raider_vorse',
      'genie_lampe',
      'seigneur_des_d',
      'soldat_gemini',
      'pierre_blanche_legende',
      'pot_de_cupidite',
      'raigeki',
      'polymerisation',
      'montagne',
      'monster_reborn',
      'force_de_miroir',
      'trappe',
    ],
    opponentExtraDeck: ['dragon_ultime_yeux_bleus', 'dragon_poussiere_etoile', 'numero_39_utopie'],
  },
];

export function MultiplayerLobbyView({
  profile,
  connectionStatus,
  roomCode,
  errorMessage,
  openRooms = [],
  tournamentRound,
  gauntletFloor = 1,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onStartDraftDuel,
  onStartTournamentMatch,
  onResetTournament,
  onStartGauntletFloor,
  onBack,
}: MultiplayerLobbyViewProps) {
  const [tab, setTab] = useState<CompTab>('ONLINE');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  // Sealed Draft State (6 packs = 30 main pool + 4 extra pool -> pick 20)
  const [draftPool, setDraftPool] = useState<{ mainPool: string[]; extraPool: string[] } | null>(
    null
  );
  const [draftRollCount, setDraftRollCount] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);

  const handleOpenDraftPacks = () => {
    soundEngine.playPackTear();
    const pool = generateDraftPool();
    setDraftPool(pool);
    setDraftRollCount((n) => n + 1);
    setPickedIndices([]);
  };

  const toggleDraftPick = (idx: number) => {
    soundEngine.playMechanicalClick(1.05);
    setPickedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 20) return prev;
      return [...prev, idx];
    });
  };

  const handleAutoPick20 = () => {
    if (!draftPool) return;
    soundEngine.playPackReveal('SR');
    const scored = draftPool.mainPool.map((id, idx) => {
      const c = getCard(id);
      const score =
        c.category === 'SPELL' || c.category === 'TRAP'
          ? 2100
          : (c.level ?? 4) <= 4
            ? (c.atk ?? 1000) + 600
            : (c.atk ?? 2000) - 200;
      return { idx, score };
    });
    scored.sort((a, b) => b.score - a.score);
    setPickedIndices(scored.slice(0, 20).map((s) => s.idx));
  };

  const pickedMainDeck = useMemo(() => {
    if (!draftPool) return [];
    return pickedIndices.map((idx) => draftPool.mainPool[idx]);
  }, [draftPool, pickedIndices]);

  const draftRatioStats = useMemo(() => {
    let monsters = 0;
    let lowLvMonsters = 0;
    let spells = 0;
    let traps = 0;
    for (const id of pickedMainDeck) {
      const c = getCard(id);
      if (c.category === 'SPELL') spells += 1;
      else if (c.category === 'TRAP') traps += 1;
      else {
        monsters += 1;
        if ((c.level ?? 4) <= 4) lowLvMonsters += 1;
      }
    }
    return { monsters, lowLvMonsters, spells, traps };
  }, [pickedMainDeck]);

  const activeAceCard = useMemo(() => {
    let best = getCard(profile.activeDeck[0] ?? 'dragon_blanc_yeux_bleus');
    for (const id of profile.activeDeck) {
      const c = getCard(id);
      if ((c.atk ?? 0) > (best.atk ?? 0)) best = c;
    }
    return best;
  }, [profile.activeDeck]);

  const activeRoundIdx = Math.min(2, Math.max(0, tournamentRound - 1));
  const currentMatch = TOURNAMENT_ROUNDS[activeRoundIdx];

  return (
    <div className="relative flex-1 w-full bg-[#070a12] text-slate-100 flex flex-col overflow-x-hidden">
      <MenuAmbientBackdrop variant="cyan" />

      {/* Page Sub-Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-1 max-w-[1380px] w-full mx-auto">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-amber-300">
            Arène Compétitive — Multijoueur, Draft & Tournoi Battle City
          </h1>
          <p className="text-xs text-slate-300">
            Serveur autoritaire WebSocket · Horloge 90s · Arène Scellée 6 Boosters · Tournoi 8 Joueurs
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono-num">
          <span className="px-3 py-1.5 rounded-lg bg-[#10182b] border border-amber-500/40 text-amber-300 font-bold">
            Tournois gagnés : {profile.tournamentWins}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-[#10182b] border border-cyan-500/40 text-cyan-300 font-bold">
            Drafts gagnés : {profile.draftWins}
          </span>
        </div>
      </div>

      {/* Animated Mode Tabs with Sliding Gold Highlight */}
      <div className="relative z-10 px-6 pt-4 flex flex-wrap gap-2 max-w-[1380px] w-full mx-auto">
        {(
          [
            { id: 'ONLINE', label: 'Multijoueur En Ligne', icon: Globe },
            { id: 'DRAFT', label: 'Mode Draft (6 Boosters)', icon: Dices },
            { id: 'TOURNAMENT', label: 'Tournoi Battle City', icon: Trophy },
            { id: 'GAUNTLET', label: 'Tour du Pharaon (5 Étages)', icon: Flame },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <motion.button
              key={t.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                soundEngine.playMechanicalClick(1.0);
                setTab(t.id);
              }}
              className={`relative px-4 py-2 rounded-lg font-display text-xs sm:text-sm font-bold flex items-center gap-2 border cursor-pointer transition-colors ${
                active
                  ? 'text-slate-950 border-amber-200'
                  : 'bg-[#0e1526]/90 text-slate-300 border-slate-700 hover:border-amber-500/50'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="comp-active-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_18px_rgba(250,204,21,0.38)]"
                />
              )}
              <Icon className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{t.label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 p-6 max-w-[1380px] w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* TAB 1: REAL-TIME WEBSOCKET MULTIPLAYER */}
          {tab === 'ONLINE' && (
            <motion.div
              key="comp-online"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <section className="millennium-frame rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center gap-2 text-xs font-display font-bold text-cyan-300 uppercase mb-1">
                    <ShieldCheck className="w-4 h-4" />
                    Serveur Autoritaire · Horloge 90s / Tour
                  </div>
                  <h2 className="font-display text-2xl font-black text-amber-300">
                    Duel Classé ou Matchmaking Rapide
                  </h2>
                  <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                    Rejoignez la file d’attente en temps réel ou créez un salon privé pour affronter un ami avec votre Deck actif ({profile.activeDeck.length} cartes + {profile.extraDeck.length} Extra).
                  </p>
                </div>

                {/* Active Deck Tactical Readiness Card */}
                <div
                  data-testid="online-active-deck-card"
                  className="p-3.5 rounded-xl bg-[#091224] border border-cyan-500/35 flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden border border-amber-400/70 shrink-0">
                    <CardArtwork card={activeAceCard} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-display font-bold text-cyan-300 uppercase">
                        Deck Équipé Prêt au Combat
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-mono-num font-bold text-emerald-300">
                        VALIDE 1v1
                      </span>
                    </div>
                    <div className="font-display text-xs font-bold text-white truncate mt-0.5">
                      Carte Maîtresse : {activeAceCard.name} ({activeAceCard.atk ?? 0} ATK)
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-300">
                      Main Deck : {profile.activeDeck.length} cartes · Extra Deck : {profile.extraDeck.length} cartes
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <motion.button
                    type="button"
                    disabled={connectionStatus === 'connecting' || connectionStatus === 'waiting'}
                    whileHover={{ scale: 1.02, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onQuickMatch}
                    className="btn-holo-sheen w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-40 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    Matchmaking Rapide (File En Ligne)
                  </motion.button>
                  <motion.button
                    type="button"
                    disabled={connectionStatus === 'connecting' || connectionStatus === 'waiting'}
                    whileHover={{ scale: 1.02, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onCreateRoom}
                    className="w-full py-3 rounded-xl bg-[#101c34] hover:bg-[#17284a] disabled:opacity-40 border border-cyan-400/60 text-cyan-200 font-display text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    Créer un Salon Privé avec Code
                  </motion.button>
                </div>

                {roomCode && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-4 rounded-xl bg-[#091224] border-2 border-amber-400 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[11px] font-display text-amber-300 uppercase">
                        Salon en attente d’un adversaire
                      </div>
                      <div className="font-mono-num text-2xl font-black text-white tracking-widest">
                        {roomCode}
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => {
                        navigator.clipboard?.writeText(roomCode).catch(() => {});
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1600);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 font-display text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? 'Copié' : 'Copier'}
                    </motion.button>
                  </motion.div>
                )}

                {errorMessage && (
                  <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/60 text-xs text-rose-200">
                    {errorMessage}
                  </div>
                )}
              </section>

              <section className="kaiba-panel rounded-2xl p-6 flex flex-col justify-between gap-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Rejoindre un Salon Privé
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Saisissez le code à 5 caractères partagé par votre adversaire pour entrer directement dans l’arène 3D.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <input
                      type="text"
                      maxLength={8}
                      value={joinInput}
                      onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                      placeholder="EX : KAIBA"
                      aria-label="Code du salon privé"
                      className="flex-1 px-4 py-2.5 rounded-xl bg-[#080d19] border border-slate-700 font-mono-num text-lg uppercase tracking-widest text-amber-300 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <motion.button
                      type="button"
                      disabled={!joinInput.trim()}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onJoinRoom(joinInput.trim())}
                      className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-display text-sm font-black cursor-pointer"
                    >
                      Rejoindre
                    </motion.button>
                  </div>
                </div>

                {openRooms.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#091224] border border-cyan-500/40 space-y-2">
                    <div className="flex items-center justify-between text-xs font-display font-bold text-cyan-300">
                      <span>Salons Publics Ouverts ({openRooms.length})</span>
                      <span className="font-mono-num text-[10px] text-amber-300">TEMPS RÉEL</span>
                    </div>
                    <div className="space-y-1.5">
                      {openRooms.map((r) => (
                        <div
                          key={r.roomCode}
                          className="p-2 rounded-lg bg-[#0d1830] border border-slate-700 flex items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <span className="font-mono-num font-black text-amber-300 mr-2">
                              {r.roomCode}
                            </span>
                            <span className="text-white font-semibold">{r.hostName}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onJoinRoom(r.roomCode)}
                            className="px-2.5 py-1 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-[11px] font-black cursor-pointer"
                          >
                            Rejoindre
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-[#090f1d] border border-slate-800 space-y-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2 font-display font-bold text-amber-300">
                    <Clock className="w-4 h-4" />
                    Règles Compétitives En Ligne
                  </div>
                  <p>• Horloge type échecs de 90 secondes par tour pour un rythme nerveux.</p>
                  <p>• Validation serveur de toutes les invocations, fusions, Synchro, Xyz et attaques.</p>
                  <p>• Ouvrez deux onglets sur cette même application pour tester un duel 1v1 instantané !</p>
                </div>
              </section>
            </motion.div>
          )}

          {/* TAB 2: MODE DRAFT / ARÈNE SCELLÉE (6 BOOSTERS -> 20 CARTES) */}
          {tab === 'DRAFT' && (
            <motion.section
              key="comp-draft"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="millennium-frame rounded-2xl p-6 flex flex-col gap-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-display font-bold text-cyan-300 uppercase">
                    Égalité Totale · Zéro Collection Requise
                  </div>
                  <h2 className="font-display text-2xl font-black text-amber-300">
                    Mode Draft / Arène Scellée (6 Boosters Gratuits)
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Ouvrez 6 boosters classiques tirés au sort (30 cartes + 4 Extra Deck), sélectionnez votre Deck scellé de 20 cartes et lancez le duel !
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleOpenDraftPacks}
                    className="btn-holo-sheen px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    {draftPool ? 'Relancer 6 Boosters' : 'Ouvrir 6 Boosters Draft'}
                  </motion.button>
                  {draftPool && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={handleAutoPick20}
                      className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      Auto-Sélection (20)
                    </motion.button>
                  )}
                </div>
              </div>

              {!draftPool ? (
                <div className="py-16 text-center bg-[#090f1d] rounded-xl border border-slate-800 flex flex-col items-center gap-4">
                  <div className="animate-levitate">
                    <Dices className="w-12 h-12 text-amber-300" />
                  </div>
                  <p className="text-sm text-slate-200 max-w-md">
                    Cliquez sur <strong>« Ouvrir 6 Boosters Draft »</strong> pour générer votre tirage scellé gratuit de 30 cartes et construire un deck de 20 cartes sur le vif !
                  </p>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleOpenDraftPacks}
                    className="btn-holo-sheen px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-display text-sm font-black cursor-pointer"
                  >
                    Générer mes 6 Boosters Gratuits
                  </motion.button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#091122] border border-amber-500/40">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-sm font-bold text-white">
                        Cartes sélectionnées :{' '}
                        <strong className="font-mono-num text-amber-300">
                          {pickedIndices.length} / 20
                        </strong>{' '}
                        (+ {draftPool.extraPool.length} Extra Deck)
                      </span>
                      <div
                        data-testid="draft-ratio-helper"
                        className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num"
                      >
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200">
                          Monstres : {draftRatioStats.monsters} (Nv1-4 : {draftRatioStats.lowLvMonsters})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                          Magies : {draftRatioStats.spells}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-400/40 text-fuchsia-200">
                          Pièges : {draftRatioStats.traps}
                        </span>
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      disabled={pickedIndices.length !== 20}
                      whileHover={pickedIndices.length === 20 ? { scale: 1.04 } : undefined}
                      whileTap={pickedIndices.length === 20 ? { scale: 0.96 } : undefined}
                      onClick={() => {
                        soundEngine.playHoloSummon(8, true);
                        onStartDraftDuel(pickedMainDeck, draftPool.extraPool);
                      }}
                      className="btn-holo-sheen px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-display text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Lancer le Duel Draft Scellé
                    </motion.button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10 gap-2.5">
                    {draftPool.mainPool.map((cardId, idx) => {
                      const picked = pickedIndices.includes(idx);
                      return (
                        <motion.div
                          key={`${draftRollCount}_${idx}`}
                          initial={{ opacity: 0, scale: 0.65, y: 24 }}
                          animate={{ opacity: 1, scale: picked ? 1.05 : 1, y: picked ? -4 : 0 }}
                          transition={{
                            delay: Math.min(idx * 0.022, 0.42),
                            type: 'spring',
                            stiffness: 320,
                            damping: 22,
                          }}
                          className="flex flex-col items-center gap-1"
                        >
                          <CardVisual
                            card={getCard(cardId)}
                            size="xs"
                            selected={picked}
                            onClick={() => toggleDraftPick(idx)}
                          />
                          <span
                            className={`text-[9px] font-display font-bold ${
                              picked ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {picked ? 'CHOISIE' : 'Cliquer'}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.section>
          )}

          {/* TAB 3: TOURNOI BATTLE CITY 8 JOUEURS (ELIMINATION BRACKET) */}
          {tab === 'TOURNAMENT' && (
            <motion.section
              key="comp-tournament"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="millennium-frame rounded-2xl p-6 flex flex-col gap-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-display font-bold text-amber-300 uppercase">
                    Tableau à Élimination Directe · 8 Duellistes
                  </div>
                  <h2 className="font-display text-2xl font-black text-white">
                    Tournoi Battle City — Coupe du Millénaire
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Remportez 3 duels consécutifs (Quart → Demi-Finale → Grande Finale) pour décrocher la Coupe et +500 Gemmes !
                  </p>
                </div>
                {tournamentRound >= 4 && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={onResetTournament}
                    className="btn-holo-sheen px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-black cursor-pointer"
                  >
                    Nouveau Tournoi Battle City
                  </motion.button>
                )}
              </div>

              {/* Visual 8-Player Knockout Bracket with Glowing Connectors & Rival Medallions */}
              <div
                data-testid="tournament-bracket-8p"
                className="relative grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                {/* Round 1: Quarterfinals */}
                <motion.div
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.06 }}
                  className="relative p-4 rounded-xl bg-[#090f1d] border border-cyan-500/30 flex flex-col gap-3"
                >
                  <div className="hidden md:block pointer-events-none absolute top-1/2 -right-6 w-6 h-[2px] bg-gradient-to-r from-cyan-400 to-amber-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-cyan-300 uppercase">
                      1. Quarts de Finale (8 Joueurs)
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 font-mono-num text-[10px] font-bold text-cyan-200">
                      +120G
                    </span>
                  </div>
                  <div
                    className={`p-3 rounded-lg border flex items-center gap-3 ${
                      tournamentRound <= 1
                        ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.22)]'
                        : 'bg-emerald-950/40 border-emerald-500/50'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-amber-400/70 shrink-0">
                      <CardArtwork
                        card={getCard('dragon_noir_yeux_rouges')}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between text-xs font-display font-bold">
                        <span className="text-amber-300 truncate">{profile.duelistName} (Vous)</span>
                        <span className="shrink-0 ml-1">
                          {tournamentRound > 1 ? 'QUALIFIÉ' : 'MATCH 1'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        vs Rex Raptor · <span className="text-amber-200/90">Dragon Noir</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-400">
                    Joey Wheeler vs Bandit Keith → <strong className="text-slate-200">Joey</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-400">
                    Seto Kaiba vs Mako Tsunami → <strong className="text-slate-200">Kaiba</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-400">
                    Mai Valentine vs Weevil → <strong className="text-slate-200">Mai</strong>
                  </div>
                </motion.div>

                {/* Round 2: Semifinals */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.14 }}
                  className="relative p-4 rounded-xl bg-[#090f1d] border border-cyan-500/35 flex flex-col justify-center gap-3"
                >
                  <div className="hidden md:block pointer-events-none absolute top-1/2 -right-6 w-6 h-[2px] bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.85)]" />
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-cyan-300 uppercase">
                      2. Demi-Finales (4 Joueurs)
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 font-mono-num text-[10px] font-bold text-amber-200">
                      +180G
                    </span>
                  </div>
                  <div
                    className={`p-3 rounded-lg border flex items-center gap-3 ${
                      tournamentRound === 2
                        ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.22)]'
                        : tournamentRound > 2
                          ? 'bg-emerald-950/40 border-emerald-500/50'
                          : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-cyan-400/70 shrink-0">
                      <CardArtwork card={getCard('jinzo')} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between text-xs font-display font-bold">
                        <span className="text-amber-300 truncate">
                          {tournamentRound >= 2 ? profile.duelistName : 'Vainqueur Quart 1'}
                        </span>
                        <span className="shrink-0 ml-1">
                          {tournamentRound > 2 ? 'QUALIFIÉ' : tournamentRound === 2 ? 'MATCH 2' : '—'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        vs Joey Wheeler · <span className="text-cyan-200/90">Jinzo & Dragon Noir</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 text-xs text-slate-300">
                    Seto Kaiba vs Mai Valentine → <strong className="text-cyan-300">Seto Kaiba</strong>
                  </div>
                </motion.div>

                {/* Round 3: Grand Final with Millennium Trophy Emblem */}
                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.22 }}
                  className="relative p-4 rounded-xl bg-gradient-to-b from-[#131b31] to-[#090f1d] border-2 border-amber-400/70 flex flex-col justify-center gap-3 shadow-[0_0_28px_rgba(234,179,8,0.18)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-display text-xs font-bold text-amber-300 uppercase flex items-center gap-1.5">
                      <Crown className="w-4 h-4" />
                      3. Grande Finale Battle City
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 font-mono-num text-[10px] font-black text-amber-200">
                      +500G + COUPE
                    </span>
                  </div>
                  <div
                    className={`p-4 rounded-lg border flex items-center gap-3 ${
                      tournamentRound === 3
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.3)]'
                        : tournamentRound >= 4
                          ? 'bg-emerald-950/60 border-emerald-400'
                          : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden border-2 border-amber-300 shrink-0 shadow-[0_0_12px_rgba(250,204,21,0.35)]">
                      <CardArtwork
                        card={getCard('dragon_blanc_yeux_bleus')}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-sm font-black text-amber-300">
                        {tournamentRound >= 4
                          ? `CHAMPION : ${profile.duelistName} !`
                          : tournamentRound === 3
                            ? `${profile.duelistName} vs Seto Kaiba`
                            : 'Finale vs Seto Kaiba'}
                      </div>
                      <div className="text-xs text-slate-300 mt-1">
                        Boss : Dragon Blanc & Obelisk · +500 Gemmes
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {tournamentRound < 4 && (
                <div className="flex justify-end">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      soundEngine.playHoloSummon(8, true);
                      onStartTournamentMatch(currentMatch);
                    }}
                    className="btn-holo-sheen px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display text-sm font-black flex items-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    Lancer : {currentMatch.opponentTitle} ({currentMatch.opponentName})
                  </motion.button>
                </div>
              )}
            </motion.section>
          )}

          {/* TAB 4: TOUR DU PHARAON — GAUNTLET SURVIE 5 ÉTAGES */}
          {tab === 'GAUNTLET' && (
            <motion.section
              key="comp-gauntlet"
              data-testid="gauntlet-panel"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24 }}
              className="millennium-frame rounded-2xl p-6 flex flex-col gap-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-display font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-orange-400" />
                    Ascension Survie · Boss Escaladants (8000 → 10000 LP)
                  </div>
                  <h2 className="font-display text-2xl font-black text-white mt-0.5">
                    Tour du Pharaon — Gauntlet 5 Étages
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Enchaînez 5 boss légendaires aux règles spéciales et récoltez jusqu’à 2 200 Gemmes au total. Étage actuel : <strong className="text-amber-300">Étage {Math.min(5, gauntletFloor)}/5</strong> · Meilleur record : <strong className="text-cyan-300">{profile.bestGauntletFloor ?? 0}/5</strong>
                  </p>
                </div>
                {onStartGauntletFloor && (
                  <motion.button
                    type="button"
                    data-testid="gauntlet-launch-btn"
                    whileHover={{ scale: 1.03, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      soundEngine.playHoloSummon(8, true);
                      onStartGauntletFloor(Math.min(GAUNTLET_FLOORS.length, Math.max(1, gauntletFloor)));
                    }}
                    className="btn-holo-sheen px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-orange-400 to-yellow-400 text-slate-950 font-display text-sm font-black flex items-center gap-2 cursor-pointer shadow-[0_0_24px_rgba(250,204,21,0.4)]"
                  >
                    <Swords className="w-4 h-4" />
                    Défier l’Étage {Math.min(GAUNTLET_FLOORS.length, Math.max(1, gauntletFloor))}
                  </motion.button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {GAUNTLET_FLOORS.map((fl) => {
                  const isCurrent = fl.floor === Math.min(GAUNTLET_FLOORS.length, Math.max(1, gauntletFloor));
                  const isCleared = (profile.bestGauntletFloor ?? 0) >= fl.floor;
                  const aceCard = getCard(fl.avatarCardId);
                  return (
                    <div
                      key={fl.floor}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-all ${
                        isCurrent
                          ? 'bg-gradient-to-b from-amber-500/20 to-[#0a1224] border-amber-300 shadow-[0_0_24px_rgba(250,204,21,0.28)]'
                          : isCleared
                            ? 'bg-emerald-950/35 border-emerald-400/50'
                            : 'bg-[#091122] border-slate-800'
                      }`}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-slate-900 border border-amber-400/50 font-mono-num text-[10px] font-black text-amber-300">
                            ÉTAGE {fl.floor}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-rose-300">
                            {fl.opponentLp} LP
                          </span>
                        </div>
                        <div className="w-full h-24 rounded-lg overflow-hidden border border-amber-400/40">
                          <CardArtwork card={aceCard} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <div className="font-display text-sm font-black text-white truncate">
                            {fl.opponentName}
                          </div>
                          <div className="text-[10.5px] font-display text-cyan-300 truncate">
                            {fl.title}
                          </div>
                          {fl.specialRule !== 'NONE' && (
                            <div className="mt-1 px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-500/40 text-[9.5px] font-display text-rose-200">
                              {fl.specialRule === 'DOUBLE_DRAW'
                                ? 'Règle : Double Pioche'
                                : 'Règle : Champ Magnétique'}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                        <span className="font-mono-num text-xs font-bold text-amber-300">
                          +{fl.rewardGems}G
                        </span>
                        {onStartGauntletFloor && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playHoloSummon(7, true);
                              onStartGauntletFloor(fl.floor);
                            }}
                            className={`px-2.5 py-1 rounded font-display text-[10.5px] font-black cursor-pointer ${
                              isCurrent
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                : 'bg-[#101c34] hover:bg-slate-800 border border-cyan-400/50 text-cyan-200'
                            }`}
                          >
                            {isCleared ? 'Rejouer' : 'Combattre'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
