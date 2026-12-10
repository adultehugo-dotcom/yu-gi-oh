import { Box, Eye, Sparkles, X } from 'lucide-react';
import { getHoloSculptBlueprint } from '../game/holoSculptures3D';
import { CardDefinition } from '../game/types';
import { CardVisual } from './CardVisual';

interface CardHoverPreviewProps {
  card: CardDefinition | null;
  isPinned?: boolean;
  onUnpin?: () => void;
  side?: 'left' | 'right';
}

/**
 * Instant, non-obstructive magnified Solid-Vision card preview.
 * Shown automatically on mouse hover across Duel, Booster Reveal, and Collection.
 */
export function CardHoverPreview({
  card,
  isPinned = false,
  onUnpin,
  side = 'left',
}: CardHoverPreviewProps) {
  if (!card) return null;

  const sideClass = side === 'right' ? 'right-4' : 'left-4';
  const holoBlueprint =
    card.category !== 'SPELL' && card.category !== 'TRAP'
      ? getHoloSculptBlueprint(card)
      : null;

  return (
    <aside
      data-testid="hover-card-preview"
      className={`fixed ${sideClass} top-20 z-30 w-[266px] kaiba-panel rounded-xl p-3 flex flex-col items-center gap-2 shadow-[0_18px_48px_rgba(0,0,0,0.75)] transition-opacity duration-150 ${
        isPinned ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <div className="w-full flex items-center justify-between text-[11px] font-display font-bold text-amber-300">
        <span className="flex items-center gap-1.5">
          {isPinned ? (
            <Eye className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
          )}
          {isPinned ? 'Carte Épinglée' : 'Aperçu Instantané'}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`font-mono-num text-[10px] font-black ${
              card.rarity === 'FAN' ? 'text-emerald-300' : 'text-cyan-300'
            }`}
          >
            {card.rarity === 'FAN' ? 'FANCARD' : card.rarity}
          </span>
          {isPinned && onUnpin && (
            <button
              type="button"
              onClick={onUnpin}
              aria-label="Fermer l'analyse de carte"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <CardVisual card={card} size="lg" />

      <div className="w-full px-2.5 py-2 rounded-lg bg-[#080e1c] border border-slate-800/90 text-[11px] leading-snug text-slate-200">
        {card.isFanCard && (
          <div className="mb-1.5 pb-1.5 border-b border-emerald-500/30 flex flex-col gap-0.5">
            <div className="text-[10px] font-display font-black text-emerald-300 uppercase tracking-wider">
              FanCard Communautaire · Par {card.fanCreator ?? '@Communauté'}
            </div>
            {card.fanOriginNote && (
              <div className="text-[9.5px] text-amber-200/85">{card.fanOriginNote}</div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between text-[10px] font-display font-bold text-cyan-300">
          <span>
            {card.attribute ? `${card.attribute} · ` : ''}
            {card.archetype ?? card.category}
          </span>
          {card.level !== undefined && (
            <span className="font-mono-num text-amber-300">Nv. {card.level}</span>
          )}
          {card.rank !== undefined && (
            <span className="font-mono-num text-amber-300">Rang {card.rank}</span>
          )}
        </div>
        {card.effectText.length > 105 ? (
          <p className="mt-1.5 text-[10.5px] text-slate-200 leading-relaxed">{card.effectText}</p>
        ) : card.loreText ? (
          <p className="mt-1 text-[10.5px] italic text-slate-400 leading-relaxed">
            « {card.loreText} »
          </p>
        ) : null}

        {/* Solid-Vision 3D Hologram Profile (Element 4) */}
        {holoBlueprint && (
          <div
            data-testid="hover-holo-3d-profile"
            className="mt-2 pt-2 border-t border-cyan-500/30 flex flex-col gap-0.5"
          >
            <div className="flex items-center gap-1 text-[9.5px] font-display font-black text-cyan-300 uppercase tracking-wider">
              <Box className="w-3 h-3 text-amber-300 shrink-0" />
              <span>Hologramme 3D : {holoBlueprint.sculptTitle}</span>
            </div>
            <div className="text-[9.5px] text-amber-200/90">
              Attaque 3D : <strong className="text-amber-300">{holoBlueprint.attackSignature}</strong>
            </div>
            {card.isEgyptianGod && (
              <div className="text-[9px] font-mono-num text-emerald-300 font-bold">
                ☀ Invocable avec 2 Sacrifices ou Appel Divin (Tour 4+)
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
