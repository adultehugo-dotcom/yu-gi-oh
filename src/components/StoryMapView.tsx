import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Coins,
  Flame,
  Lock,
  MapPin,
  Moon,
  Puzzle,
  Shield,
  Sun,
  Swords,
} from 'lucide-react';
import { getCard } from '../game/cardDatabase';
import { FACTION_META } from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import { DUEL_PUZZLES, STORY_NODES } from '../game/storyData';
import { DuelPuzzleDef, FactionId, PlayerProfile, StoryDuelistNode } from '../game/types';
import { CardArtwork } from './CardArtwork';
import { CardVisual } from './CardVisual';
import { MenuAmbientBackdrop } from './MenuAmbientBackdrop';

interface StoryMapViewProps {
  profile: PlayerProfile;
  onStartStoryDuel: (node: StoryDuelistNode) => void;
  onStartPuzzle: (puzzle: DuelPuzzleDef) => void;
  onBack: () => void;
}

export function StoryMapView({
  profile,
  onStartStoryDuel,
  onStartPuzzle,
}: StoryMapViewProps) {
  const [selectedNode, setSelectedNode] = useState<StoryDuelistNode>(STORY_NODES[0]);
  const [selectedPuzzle, setSelectedPuzzle] = useState<DuelPuzzleDef | null>(null);
  const [isNightMode, setIsNightMode] = useState(true);

  const isNodeUnlocked = (node: StoryDuelistNode) =>
    !node.requiredPrevId || profile.defeatedStoryIds.includes(node.requiredPrevId);

  const unlockedSelected = isNodeUnlocked(selectedNode);
  const defeatedSelected = profile.defeatedStoryIds.includes(selectedNode.id);
  const totalCompletionPct = Math.round(
    ((profile.defeatedStoryIds.length + profile.solvedPuzzleIds.length) /
      (STORY_NODES.length + DUEL_PUZZLES.length)) *
      100
  );
  const selectedStarRating = '★'.repeat(Math.min(5, Math.max(1, selectedNode.chapter)));

  return (
    <div
      className={`relative flex-1 w-full flex flex-col transition-colors duration-500 overflow-x-hidden ${
        isNightMode ? 'bg-[#070a12] text-slate-100' : 'bg-[#0e1726] text-slate-100'
      }`}
    >
      <MenuAmbientBackdrop variant={isNightMode ? 'gold' : 'cyan'} showMagicCircle={false} />

      {/* Page Sub-Header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-1 max-w-[1440px] w-full mx-auto">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-black text-amber-300">
              Mode Histoire — Royaume des Duellistes & Battle City
            </h1>
            <span
              data-testid="story-completion-badge"
              className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 font-mono-num text-xs font-black text-amber-300"
            >
              COMPLÉTION {totalCompletionPct}%
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-0.5">
            Progression : {profile.defeatedStoryIds.length}/{STORY_NODES.length} Duellistes ·{' '}
            {profile.solvedPuzzleIds.length}/{DUEL_PUZZLES.length} Duel Puzzles résolus
          </p>
        </div>

        {/* Day / Night Cycle Toggle (Pilier 05) */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            soundEngine.playMechanicalClick(1.05);
            setIsNightMode((v) => !v);
          }}
          className="px-3.5 py-2 rounded-lg bg-[#10182b] hover:bg-slate-800 border border-amber-400/45 text-xs font-display font-bold text-amber-200 flex items-center gap-2 cursor-pointer"
        >
          <motion.span
            key={isNightMode ? 'moon' : 'sun'}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          >
            {isNightMode ? (
              <Moon className="w-4 h-4 text-cyan-300" />
            ) : (
              <Sun className="w-4 h-4 text-amber-300" />
            )}
          </motion.span>
          {isNightMode ? 'Cycle : Nuit Battle City' : 'Cycle : Jour Domino City'}
        </motion.button>
      </div>

      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-[1fr_410px] gap-6 p-6 max-w-[1440px] w-full mx-auto">
        {/* LEFT: Interactive World Map + Faction Reputation */}
        <div className="flex flex-col gap-5">
          {/* Interactive Map Canvas */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`relative rounded-2xl border-2 overflow-hidden min-h-[430px] shadow-2xl transition-colors duration-500 ${
              isNightMode
                ? 'border-amber-500/45 bg-gradient-to-br from-[#081022] via-[#0c1830] to-[#171108]'
                : 'border-cyan-400/50 bg-gradient-to-br from-[#122645] via-[#1b365d] to-[#2e2412]'
            }`}
          >
            {/* Stylized Domino City & Duelist Kingdom SVG Grid + KaibaCorp Radar Sweep */}
            <svg
              viewBox="0 0 1000 560"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <pattern id="map-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke={isNightMode ? '#22d3ee' : '#facc15'}
                    strokeOpacity="0.1"
                    strokeWidth="1"
                  />
                </pattern>
                <radialGradient id="kaibaRadarGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
                  <stop offset="65%" stopColor="#22d3ee" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="1000" height="560" fill="url(#map-grid)" />
              {/* Topographic Radar Contour Rings & Rotating KaibaCorp Radar Sweep */}
              <circle cx="510" cy="285" r="245" fill="url(#kaibaRadarGlow)" stroke="#38bdf8" strokeOpacity="0.18" strokeDasharray="6 8" />
              <circle cx="510" cy="285" r="355" fill="none" stroke="#eab308" strokeOpacity="0.14" strokeDasharray="10 12" />
              <g
                data-testid="story-map-radar-sweep"
                transform="translate(510, 285)"
                className="origin-center animate-[spin_18s_linear_infinite]"
              >
                <line x1="0" y1="0" x2="0" y2="-245" stroke="#22d3ee" strokeWidth="2" strokeOpacity="0.45" />
                <path d="M 0 0 L 0 -245 A 245 245 0 0 1 85 -229 Z" fill="#22d3ee" fillOpacity="0.12" />
              </g>
              {/* Island & Coastline Silhouettes */}
              <path
                d="M 80 420 Q 170 290 340 240 T 620 150 T 910 210 L 940 440 Q 740 490 500 450 T 110 470 Z"
                fill={isNightMode ? '#101d36' : '#1b3554'}
                fillOpacity="0.68"
                stroke="#eab308"
                strokeOpacity="0.45"
                strokeWidth="2.2"
              />
              {/* Inner Topographic Elevation Line */}
              <path
                d="M 145 395 Q 235 300 375 255 T 615 185 T 855 235 L 875 405 Q 705 445 500 415 T 165 425 Z"
                fill="none"
                stroke="#22d3ee"
                strokeOpacity="0.22"
                strokeWidth="1.2"
                strokeDasharray="5 5"
              />
              {/* Engraved Regional Cartography Labels */}
              <text x="155" y="438" fill="#94a3b8" fillOpacity="0.55" fontSize="10" fontWeight="700" letterSpacing="3">
                ÎLE DU ROYAUME DES DUELLISTES
              </text>
              <text x="450" y="132" fill="#38bdf8" fillOpacity="0.55" fontSize="10" fontWeight="700" letterSpacing="3">
                BAIE DE DOMINO CITY &amp; TOUR KAIBACORP
              </text>
              <text x="655" y="476" fill="#facc15" fillOpacity="0.55" fontSize="10" fontWeight="700" letterSpacing="3">
                CITADELLE DIRIGEABLE BATTLE CITY
              </text>
              {/* Stylized Compass Rose in Bottom-Right Corner */}
              <g transform="translate(932, 496)" opacity="0.65">
                <circle cx="0" cy="0" r="26" fill="#070e1c" stroke="#eab308" strokeWidth="1.2" />
                <polygon points="0,-22 5,-5 22,0 5,5 0,22 -5,5 -22,0 -5,-5" fill="#eab308" fillOpacity="0.35" stroke="#fde047" strokeWidth="1" />
                <text x="0" y="-28" textAnchor="middle" fill="#fde047" fontSize="8" fontWeight="800">N</text>
              </g>
              {/* Route connecting Story Nodes with animated energy stream */}
              {STORY_NODES.slice(0, -1).map((node, idx) => {
                const next = STORY_NODES[idx + 1];
                const unlocked = isNodeUnlocked(next);
                return (
                  <g key={node.id}>
                    <line
                      x1={node.x * 10}
                      y1={node.y * 5.6}
                      x2={next.x * 10}
                      y2={next.y * 5.6}
                      stroke={unlocked ? '#eab308' : '#475569'}
                      strokeWidth={unlocked ? '4' : '2'}
                      strokeDasharray={unlocked ? undefined : '8 6'}
                      opacity={unlocked ? 0.55 : 0.4}
                    />
                    {unlocked && (
                      <line
                        x1={node.x * 10}
                        y1={node.y * 5.6}
                        x2={next.x * 10}
                        y2={next.y * 5.6}
                        stroke="#fef08a"
                        strokeWidth="2.5"
                        strokeDasharray="10 26"
                        className="animate-map-route"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Map Legend */}
            <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-black/75 border border-amber-500/40 text-[11px] font-display text-amber-200 flex items-center gap-3 z-20">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-300" /> Duellistes Classiques
              </span>
              <span className="flex items-center gap-1">
                <Puzzle className="w-3.5 h-3.5 text-cyan-300" /> Duel Puzzles (1 Tour)
              </span>
            </div>

            {/* 5 Animated Story Node Pins with Portrait Medallions */}
            {STORY_NODES.map((node, idx) => {
              const unlocked = isNodeUnlocked(node);
              const defeated = profile.defeatedStoryIds.includes(node.id);
              const active = !selectedPuzzle && selectedNode.id === node.id;
              const isBoss = node.chapter >= 5;
              const avatarCard = getCard(node.avatarCardId);

              return (
                <motion.button
                  key={node.id}
                  type="button"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: active ? 1.12 : 1 }}
                  whileHover={{ scale: active ? 1.16 : 1.09 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ delay: 0.08 + idx * 0.06, type: 'spring', stiffness: 320, damping: 20 }}
                  onClick={() => {
                    soundEngine.playMechanicalClick(1.05);
                    setSelectedPuzzle(null);
                    setSelectedNode(node);
                  }}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 group cursor-pointer ${
                    active ? 'z-20' : 'z-10'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    {unlocked && !defeated && (
                      <span className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-amber-400/75 animate-beacon-ring" />
                    )}
                    {isBoss && (
                      <span className="absolute -top-2.5 px-1.5 py-[1px] rounded bg-amber-400 text-slate-950 font-display text-[8px] font-black tracking-wider uppercase shadow z-20">
                        BOSS
                      </span>
                    )}
                    <div
                      className={`relative w-14 h-14 rounded-full border-2 p-0.5 flex items-center justify-center shadow-lg overflow-hidden ${
                        defeated
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                          : unlocked
                            ? 'bg-[#121a30] border-amber-400 text-amber-300'
                            : 'bg-slate-900 border-slate-600 text-slate-500 grayscale opacity-75'
                      } ${active ? 'ring-4 ring-amber-400/55 shadow-[0_0_26px_rgba(250,204,21,0.65)]' : ''}`}
                    >
                      <CardArtwork card={avatarCard} className="w-full h-full rounded-full object-cover opacity-85" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 flex items-end justify-center pb-0.5">
                        {defeated ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-300 drop-shadow" />
                        ) : unlocked ? (
                          <Swords className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-300 drop-shadow" />
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-black/90 border border-amber-500/50 font-display text-[10.5px] font-bold text-white whitespace-nowrap shadow">
                    Ch.{node.chapter} · {node.name}
                  </span>
                </motion.button>
              );
            })}

            {/* 3 Animated Duel Puzzle Pins with Gem Reward Tag */}
            {DUEL_PUZZLES.map((pz, idx) => {
              const solved = profile.solvedPuzzleIds.includes(pz.id);
              const active = selectedPuzzle?.id === pz.id;
              return (
                <motion.button
                  key={pz.id}
                  type="button"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: active ? 1.12 : 1 }}
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ delay: 0.35 + idx * 0.06, type: 'spring', stiffness: 320, damping: 20 }}
                  onClick={() => {
                    soundEngine.playMechanicalClick(1.15);
                    setSelectedPuzzle(pz);
                  }}
                  style={{ left: `${pz.x}%`, top: `${pz.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer ${
                    active ? 'z-20' : 'z-10'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    {!solved && (
                      <span className="pointer-events-none absolute inset-0 rounded-lg border-2 border-cyan-400/65 animate-beacon-ring" />
                    )}
                    <div
                      className={`relative w-10 h-10 rounded-lg border-2 flex items-center justify-center shadow-lg ${
                        solved
                          ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                          : 'bg-[#0a1c30] border-cyan-400 text-cyan-300'
                      } ${active ? 'ring-4 ring-cyan-400/50 shadow-[0_0_20px_rgba(34,211,238,0.5)]' : ''}`}
                    >
                      <Puzzle className="w-5 h-5" />
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-black/85 border border-cyan-500/40 font-display text-[10px] font-bold text-cyan-200 whitespace-nowrap flex items-center gap-1">
                    <span>{pz.title.split(':')[0]}</span>
                    <span className="text-amber-300 font-mono-num">+{pz.rewardGems}G</span>
                  </span>
                </motion.button>
              );
            })}
          </motion.div>

          {/* Faction Reputation Panel (Pilier 05) */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="kaiba-panel rounded-xl p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-bold text-amber-300 flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Réputation des Factions (Cartes Signatures à 100 pts)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(['kaibacorp', 'millennium', 'battle_city'] as FactionId[]).map((fid) => {
                const meta = FACTION_META[fid];
                const rep = profile.factions[fid] ?? 0;
                const sigCard = getCard(meta.signatureCardId);
                return (
                  <motion.div
                    key={fid}
                    whileHover={{ y: -3 }}
                    className="p-3 rounded-lg bg-[#080f1d] border border-slate-800 hover:border-amber-500/35 flex flex-col gap-1.5 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-white">{meta.name}</span>
                      <span className="font-mono-num text-xs font-bold text-amber-300">
                        {rep}/{meta.targetRep}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, rep)}%` }}
                        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Carte Signature : <strong className="text-cyan-300">{sigCard.name}</strong>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.section>
        </div>

        {/* RIGHT: Animated Selected Duelist OR Duel Puzzle Brief */}
        <aside className="millennium-frame rounded-2xl p-5 flex flex-col justify-between gap-4 overflow-hidden">
          <AnimatePresence mode="wait">
            {selectedPuzzle ? (
              <motion.div
                key={`puzzle_${selectedPuzzle.id}`}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-between gap-4 h-full"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-display font-bold text-cyan-300 uppercase tracking-wider">
                      Énigme Duel Puzzle · 1 Tour Imposé
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[11px] font-display text-cyan-200">
                      {selectedPuzzle.difficulty}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-black text-amber-300">
                    {selectedPuzzle.title}
                  </h2>
                  <p className="text-sm text-slate-200 leading-relaxed">{selectedPuzzle.subtitle}</p>
                  <div className="p-3.5 rounded-xl bg-[#091224] border border-cyan-500/35 text-xs text-slate-300 leading-relaxed">
                    <strong className="text-cyan-300 block mb-1">Condition de Victoire en 1 Tour :</strong>
                    Vous démarrez avec un terrain et une main imposés. Réduisez les LP adverses à 0 dès ce Tour 1 grâce à la synergie exacte des cartes !
                  </div>
                  <div className="p-3 rounded-lg bg-[#0d1424] border border-amber-500/30 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Récompense de résolution</span>
                    <span className="font-mono-num font-bold text-amber-300 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" /> +{selectedPuzzle.rewardGems} Gemmes
                    </span>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    soundEngine.playHoloSummon(7, true);
                    onStartPuzzle(selectedPuzzle);
                  }}
                  className="btn-holo-sheen w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Puzzle className="w-4 h-4" />
                  Lancer le Duel Puzzle
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key={`node_${selectedNode.id}`}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-between gap-4 h-full"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-display font-bold text-amber-300 uppercase tracking-wider">
                      Chapitre {selectedNode.chapter} · {selectedNode.locationName}
                    </span>
                    <span
                      data-testid="story-dossier-difficulty"
                      className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[11px] font-display text-amber-200 flex items-center gap-1"
                    >
                      <span className="text-amber-300">{selectedStarRating}</span>
                      <span>· {selectedNode.difficulty}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <motion.div
                      whileHover={{ scale: 1.06, rotate: -2 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                    >
                      <CardVisual card={getCard(selectedNode.avatarCardId)} size="sm" />
                    </motion.div>
                    <div>
                      <h2 className="font-display text-2xl font-black text-white">
                        {selectedNode.name}
                      </h2>
                      <p className="text-xs font-display text-cyan-300">{selectedNode.title}</p>
                      <p className="text-[11px] text-slate-300 mt-1">
                        Faction : {FACTION_META[selectedNode.faction].name} (+35 Rép.)
                      </p>
                    </div>
                  </div>

                  {selectedNode.specialRuleLabel && (
                    <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-400/60 text-xs font-display font-bold text-rose-200 flex items-center gap-2">
                      <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                      {selectedNode.specialRuleLabel}
                    </div>
                  )}

                  <p className="text-xs text-slate-300 leading-relaxed">{selectedNode.loreIntro}</p>

                  {/* Opponent Signature Cards Preview Strip (Modif #12) */}
                  <div className="p-2.5 rounded-xl bg-[#070e1c] border border-cyan-500/30 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-display font-bold text-cyan-300 uppercase tracking-wider">
                      <span>Cartes Signatures du Deck Adverse</span>
                      <span className="font-mono-num text-amber-300">{selectedNode.deckIds.length} cartes</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {Array.from(new Set([selectedNode.avatarCardId, ...selectedNode.deckIds]))
                        .slice(0, 3)
                        .map((cid) => {
                          const c = getCard(cid);
                          return (
                            <div
                              key={cid}
                              className="p-1.5 rounded-lg bg-[#0c162c] border border-slate-800 flex items-center gap-1.5 min-w-0"
                            >
                              <div className="w-7 h-7 rounded overflow-hidden border border-amber-400/60 shrink-0">
                                <CardArtwork card={c} className="w-full h-full" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-display text-[9.5px] font-bold text-white truncate">
                                  {c.name}
                                </div>
                                <div className="font-mono-num text-[8.5px] text-amber-300">
                                  {c.atk !== undefined ? `ATK ${c.atk}` : c.category}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  <blockquote className="p-3 rounded-lg bg-[#0b1326] border border-amber-400/35 text-xs italic text-amber-100">
                    {defeatedSelected ? selectedNode.victoryDialogue : selectedNode.preDuelDialogue}
                  </blockquote>

                  <div className="p-3 rounded-lg bg-[#0a1122] border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="text-slate-400">Récompense de Victoire</div>
                      <div className="font-display font-bold text-cyan-300 mt-0.5">
                        Carte : {getCard(selectedNode.rewardCardId).name}
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-amber-300 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" /> +{selectedNode.rewardGems}
                    </div>
                  </div>
                </div>

                <motion.button
                  type="button"
                  disabled={!unlockedSelected}
                  whileHover={unlockedSelected ? { scale: 1.03, y: -2 } : undefined}
                  whileTap={unlockedSelected ? { scale: 0.96 } : undefined}
                  onClick={() => {
                    soundEngine.playHoloSummon(8, true);
                    onStartStoryDuel(selectedNode);
                  }}
                  className="btn-holo-sheen w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-40 text-slate-950 font-display text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  {unlockedSelected
                    ? defeatedSelected
                      ? `Rejouer contre ${selectedNode.name}`
                      : `Défier ${selectedNode.name}`
                    : 'Vainquez le chapitre précédent pour débloquer'}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </main>
    </div>
  );
}
