import { motion } from 'motion/react';
import {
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
import { soundEngine } from '../game/soundEngine';
import { PlayerProfile } from '../game/types';

export type NavDestination =
  | 'HUB'
  | 'STORY'
  | 'SHOP'
  | 'COLLECTION'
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
  return (
    <header
      data-testid="unified-nav"
      data-mobile-mode={isMobileMode ? 'true' : 'false'}
      className="relative z-20 px-3 sm:px-6 py-2 bg-[#090f1e]/95 border-b border-amber-500/35 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
    >
      {/* Zone 1: Brand Emblem & Duelist Identity */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playMechanicalClick(0.95);
          onNavigate('HUB');
        }}
        className="flex items-center gap-2 text-left cursor-pointer group shrink-0"
      >
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-br from-amber-400 to-yellow-700 border border-amber-200 flex items-center justify-center text-slate-950 font-display font-black text-sm sm:text-base shadow-[0_0_16px_rgba(250,204,21,0.35)] group-hover:scale-105 transition-transform">
          Ω
        </div>
        <div className="leading-tight">
          <div className="font-display text-xs sm:text-base font-black text-amber-300 tracking-wide flex items-center gap-1.5">
            <span>HOLO-NEXUS</span>
            {isMobileMode && (
              <span
                data-testid="mobile-mode-pill"
                className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-[9px] font-mono-num text-cyan-200"
              >
                MOBILE
              </span>
            )}
          </div>
          <div className="text-[10px] sm:text-[11px] text-cyan-300 font-display">
            {profile.duelistName} · Nv.{profile.level}
          </div>
        </div>
      </button>

      {/* Zone 3 on Mobile / Right on Desktop: Formatted Currency Counters (99 999) + Mode Mobile + Utility Icons */}
      <div className="flex items-center gap-1.5 sm:gap-2 order-2 lg:order-3">
        <div
          data-testid="nav-gems"
          title="Gemmes disponibles"
          className="px-2 py-1 rounded-lg bg-[#0d1527] border border-amber-500/45 flex items-center gap-1 font-mono-num text-[11px] sm:text-xs font-bold text-amber-300 whitespace-nowrap"
        >
          <Coins className="w-3.5 h-3.5 shrink-0" />
          {profile.gems.toLocaleString('fr-FR')}
        </div>
        <div
          data-testid="nav-dust"
          title="Éclats Holo disponibles"
          className="px-2 py-1 rounded-lg bg-[#0d1527] border border-cyan-500/45 flex items-center gap-1 font-mono-num text-[11px] sm:text-xs font-bold text-cyan-300 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {profile.holoDust.toLocaleString('fr-FR')}
        </div>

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
            className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-display text-[10px] font-bold cursor-pointer transition-colors ${
              isMobileMode
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                : 'bg-[#0d1527] hover:bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Mode Mobile</span>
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
            aria-label={isFullscreenMode ? 'Quitter le Mode Plein Écran' : 'Activer le Mode Plein Écran'}
            title="Basculer le Mode Plein Écran (Raccourci : F)"
            className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 font-display text-[10px] font-bold cursor-pointer transition-colors ${
              isFullscreenMode
                ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-[0_0_14px_rgba(250,204,21,0.35)]'
                : 'bg-[#0d1527] hover:bg-slate-800 border-slate-700 text-slate-300'
            }`}
          >
            {isFullscreenMode ? (
              <Minimize2 className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
            )}
            <span className="hidden sm:inline">
              {isFullscreenMode ? 'Quitter Plein Écran' : 'Plein Écran'}
            </span>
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
            className="p-1.5 rounded-lg bg-[#0d1527] hover:bg-slate-800 border border-slate-700 text-amber-300 cursor-pointer"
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
            className="p-1.5 rounded-lg bg-[#0d1527] hover:bg-slate-800 border border-slate-700 text-cyan-300 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Zone 2: Clean Single-Line Navigation Bar + Quick Duel CTA */}
      <nav
        aria-label="Navigation principale"
        className="w-full lg:w-auto order-3 lg:order-2 flex items-center justify-between lg:justify-center gap-1 sm:gap-1.5 overflow-x-auto pb-0.5 lg:pb-0"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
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
              className={`relative px-2.5 sm:px-3 py-1.5 rounded-lg font-display text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'text-amber-200 bg-amber-500/15 border border-amber-400/70'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>{item.label}</span>
              {active && (
                <motion.span
                  layoutId="unified-nav-underline"
                  className="absolute inset-x-2 -bottom-[1px] h-[2px] bg-amber-300 rounded-full"
                />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onStartQuickDuel}
          className="ml-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 font-display text-[11px] sm:text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_0_16px_rgba(234,179,8,0.3)]"
        >
          <Swords className="w-3.5 h-3.5" />
          Duel 3D
        </button>
      </nav>
    </header>
  );
}
