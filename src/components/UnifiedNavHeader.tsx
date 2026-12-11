import { motion } from 'motion/react';
import {
  Brain,
  Coins,
  Compass,
  Gift,
  Home,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { ARENA_UNIVERSE_LABELS } from '../game/economy';
import { soundEngine } from '../game/soundEngine';
import { PlayerProfile } from '../game/types';

export type NavDestination =
  | 'HUB'
  | 'STORY'
  | 'SHOP'
  | 'COLLECTION'
  | 'AI_LAB'
  | 'MULTIPLAYER';

interface UnifiedNavHeaderProps {
  activeView: NavDestination;
  profile: PlayerProfile;
  isMobileMode?: boolean;
  onToggleMobileMode?: () => void;
  isFullscreenMode?: boolean;
  onToggleFullscreen?: () => void;
  onNavigate: (dest: NavDestination) => void;
  onStartQuickDuel: () => void;
  onOpenSettings?: () => void;
  onOpenReplays?: () => void;
}

const NAV_ITEMS: Array<{
  id: NavDestination;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'HUB', label: 'QG', icon: Home },
  { id: 'STORY', label: 'Histoire', icon: Compass },
  { id: 'SHOP', label: 'Boutique', icon: Gift },
  { id: 'COLLECTION', label: 'Deck & Forge', icon: Layers },
  { id: 'AI_LAB', label: 'Labo IA', icon: Brain },
  { id: 'MULTIPLAYER', label: 'En Ligne', icon: Trophy },
];

export function UnifiedNavHeader({
  activeView,
  profile,
  isMobileMode = false,
  onToggleMobileMode,
  isFullscreenMode = false,
  onToggleFullscreen,
  onNavigate,
  onStartQuickDuel,
  onOpenSettings,
  onOpenReplays,
}: UnifiedNavHeaderProps) {
  const hasClaimableQuest = profile.dailyQuests.some(
    (q) => q.progress >= q.target && !q.claimed
  );
  const hasHighPity = profile.pityCounter >= 8;
  const shopAlertCount =
    profile.dailyQuests.filter((q) => q.progress >= q.target && !q.claimed).length +
    (hasHighPity ? 1 : 0);
  const xpPercent = Math.min(100, Math.max(4, profile.seasonPassXp % 100));
  const isRandomArena = (profile.arenaSelectionMode ?? 'random') === 'random';
  const activeArenaInfo = ARENA_UNIVERSE_LABELS[profile.equippedArena];

  return (
    <header
      data-testid="unified-nav"
      data-mobile-mode={isMobileMode ? 'true' : 'false'}
      className="relative z-20 px-3 sm:px-5 py-2 bg-[#070b16]/95 border-b border-amber-500/40 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 xl:gap-3 shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
    >
      {/* Subtle top golden hairline accent */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/75 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-amber-500/20 via-cyan-400/45 to-amber-500/20" />

      {/* Zone 1: Custom Millennium Eye SVG Crest, Duelist Identity & Season Pass XP Bar */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playMechanicalClick(0.95);
          onNavigate('HUB');
        }}
        className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
      >
        <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br from-amber-200 via-amber-500 to-amber-800 border border-amber-200/95 flex items-center justify-center shadow-[0_0_18px_rgba(250,204,21,0.42),inset_0_1px_0_rgba(255,255,255,0.6)] group-hover:scale-105 transition-transform">
          <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
            <polygon
              points="18,3 33,30 3,30"
              fill="#090d18"
              stroke="#fef08a"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="18,6 28.5,27.5 18,27.5" fill="rgba(250,204,21,0.12)" />
            <ellipse cx="18" cy="19" rx="7.5" ry="4.5" fill="none" stroke="#facc15" strokeWidth="1.8" />
            <circle cx="18" cy="19" r="2.4" fill="#38bdf8" />
            <circle cx="17.2" cy="18.2" r="0.8" fill="#ffffff" />
            <path d="M18 23.5 L18 28 M13 23 L10 26.5 M23 23 L26 26.5" stroke="#facc15" strokeWidth="1.4" />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="font-display text-xs sm:text-sm font-black tracking-wider flex items-center gap-1.5">
            <span className="title-metal-gold">HOLO-NEXUS</span>
            {isMobileMode && (
              <span
                data-testid="mobile-mode-pill"
                className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-[9px] font-mono-num text-cyan-200"
              >
                MOBILE
              </span>
            )}
          </div>
          <div className="text-[10px] sm:text-[11px] text-cyan-300/90 font-semibold flex items-center gap-1.5">
            <span>{profile.duelistName}</span>
            <span className="text-amber-400/70">•</span>
            <span className="font-mono-num text-amber-300 font-bold">NV.{profile.level}</span>
            <span className="hidden sm:inline font-mono-num text-[9px] text-slate-400">
              (Palier {profile.seasonPassTier})
            </span>
          </div>
          {/* Integrated XP Progress Bar */}
          <div
            data-testid="nav-xp-bar"
            title={`Progression Passe de Saison : ${profile.seasonPassXp}/100 XP`}
            className="mt-1 w-28 sm:w-36 h-1.5 rounded-full bg-slate-900/95 border border-amber-500/35 overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 transition-all duration-300"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </button>

      {/* Zone 3: Unified Currency Cluster + Compact Utility Icons */}
      <div className="flex items-center gap-1.5 sm:gap-2 order-2 xl:order-3 shrink-0">
        <div className="flex items-center rounded-lg bg-[#0b1222] border border-amber-500/40 overflow-hidden shadow-inner">
          <div
            data-testid="nav-gems"
            title="Gemmes disponibles"
            className="px-2.5 py-1 flex items-center gap-1.5 font-mono-num text-[11px] sm:text-xs font-bold text-amber-300 whitespace-nowrap border-r border-slate-800"
          >
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            {profile.gems.toLocaleString('fr-FR')}
          </div>
          <div
            data-testid="nav-dust"
            title="Éclats Holo disponibles"
            className="px-2.5 py-1 flex items-center gap-1.5 font-mono-num text-[11px] sm:text-xs font-bold text-cyan-300 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            {profile.holoDust.toLocaleString('fr-FR')}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onToggleMobileMode && (
            <button
              type="button"
              data-testid="toggle-mobile-mode"
              onClick={() => {
                soundEngine.playMechanicalClick(1.08);
                onToggleMobileMode();
              }}
              aria-label={isMobileMode ? 'Désactiver le Mode Mobile' : 'Activer le Mode Mobile'}
              title="Basculer le Mode Mobile (Interface Téléphone)"
              className={`p-1.5 rounded-lg border flex items-center gap-1 font-display text-[10px] font-bold cursor-pointer transition-colors ${
                isMobileMode
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                  : 'bg-[#0b1222] hover:bg-slate-800 border-slate-700/80 text-slate-300'
              }`}
            >
              <Smartphone className="w-4 h-4 text-cyan-300" />
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              data-testid="toggle-fullscreen-mode"
              onClick={() => {
                soundEngine.playMechanicalClick(1.12);
                onToggleFullscreen();
              }}
              aria-label={
                isFullscreenMode ? 'Quitter le Mode Plein Écran' : 'Activer le Mode Plein Écran'
              }
              title="Basculer le Mode Plein Écran (Raccourci : F)"
              className={`p-1.5 rounded-lg border flex items-center gap-1 font-display text-[10px] font-bold cursor-pointer transition-colors ${
                isFullscreenMode
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.35)]'
                  : 'bg-[#0b1222] hover:bg-slate-800 border-slate-700/80 text-slate-300'
              }`}
            >
              {isFullscreenMode ? (
                <Minimize2 className="w-4 h-4 text-amber-300" />
              ) : (
                <Maximize2 className="w-4 h-4 text-amber-300" />
              )}
            </button>
          )}

          {onOpenReplays && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick(1.0);
                onOpenReplays();
              }}
              aria-label="Archives des Replays"
              title={`Replays (${profile.replays.length})`}
              className="p-1.5 rounded-lg bg-[#0b1222] hover:bg-slate-800 border border-slate-700/80 text-amber-300 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick(1.0);
                onOpenSettings();
              }}
              aria-label="Paramètres audio et accessibilité"
              title="Options"
              className="p-1.5 rounded-lg bg-[#0b1222] hover:bg-slate-800 border border-slate-700/80 text-cyan-300 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Zone 2: Clean Underlined Navigation Bar + Quick Duel CTA with Arena Badge */}
      <nav
        aria-label="Navigation principale"
        className="w-full xl:w-auto order-3 xl:order-2 flex items-center justify-between xl:justify-center gap-1 overflow-x-auto pb-0.5 xl:pb-0"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const showShopAlert = item.id === 'SHOP' && (hasClaimableQuest || hasHighPity);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (active) return;
                soundEngine.playMechanicalClick(1.04);
                onNavigate(item.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative px-2 sm:px-2.5 py-1.5 rounded-md font-display text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'text-amber-200 bg-amber-500/12'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>{item.label}</span>
              {showShopAlert && (
                <span
                  data-testid="nav-shop-alert-badge"
                  title={
                    hasClaimableQuest
                      ? 'Quête quotidienne prête à être récupérée !'
                      : `Compteur Pity UR/SHR élevé (${profile.pityCounter}/10)`
                  }
                  className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-mono-num text-[9px] font-black shadow-[0_0_8px_rgba(250,204,21,0.7)] border border-amber-100/80"
                >
                  {shopAlertCount}
                </span>
              )}
              {active && (
                <motion.span
                  layoutId="unified-nav-underline"
                  className="absolute inset-x-1.5 -bottom-[1px] h-[2.5px] bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 rounded-full shadow-[0_0_10px_rgba(250,204,21,0.8)]"
                />
              )}
            </button>
          );
        })}

        <button
          type="button"
          data-testid="nav-quick-duel-btn"
          onClick={onStartQuickDuel}
          className="ml-1 px-3 sm:px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-400 hover:brightness-110 text-slate-950 font-display text-[11px] sm:text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_18px_rgba(234,179,8,0.38)] border border-amber-200"
        >
          <Swords className="w-3.5 h-3.5" />
          <span>DUEL 3D</span>
          <span
            data-testid="nav-duel-arena-pill"
            className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-slate-950/85 text-amber-300 font-mono-num text-[9px] font-bold"
          >
            {isRandomArena ? '🎲 Aléa' : activeArenaInfo?.universeTag ?? '3D'}
          </span>
        </button>
      </nav>
    </header>
  );
}
