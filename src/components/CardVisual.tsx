import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import {
  OFFICIAL_CARD_BACK_REMOTE_URL,
  OFFICIAL_CARD_BACK_URL,
} from '../game/cardDatabase';
import { CardDefinition, MonsterAttribute, SleeveSkinId } from '../game/types';
import { CardArtwork } from './CardArtwork';

interface CardVisualProps {
  card?: CardDefinition;
  faceDown?: boolean;
  sleeve?: SleeveSkinId;
  size?: '2xs' | 'mobile-hand' | 'xs' | 'sm' | 'md' | 'lg';
  effectiveAtk?: number;
  effectiveDef?: number;
  position?: 'ATK' | 'DEF';
  selected?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  actionBadge?: string;
  badgeTone?: 'gold' | 'emerald' | 'fuchsia' | 'cyan' | 'rose';
  xyzMaterialCount?: number;
  isGlitched?: boolean;
  onClick?: () => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  ariaLabel?: string;
}

function getAuthenticFrameStyle(card: CardDefinition): {
  outer: string;
  headerBg: string;
  titleColor: string;
  descBg: string;
} {
  if (card.isFanCard || card.rarity === 'FAN') {
    return {
      outer: 'bg-gradient-to-b from-[#0b6b53] via-[#0a3c35] to-[#1c1608] border-[#34d399] ring-1 ring-amber-300/70',
      headerBg: 'bg-[#072c27]/90 border-[#fde047]/70',
      titleColor: 'text-[#fef08a]',
      descBg: 'bg-[#ecfdf5]/95 text-[#062620] border-[#10b981]',
    };
  }
  if (card.isEgyptianGod === 'SLIFER') {
    return {
      outer: 'bg-gradient-to-b from-[#b52c28] via-[#8c1d1a] to-[#5e1110] border-[#d99b38]',
      headerBg: 'bg-[#7d1715]/85 border-[#f4cb73]/60',
      titleColor: 'text-[#fef08a]',
      descBg: 'bg-[#f4e4c9]/95 text-[#1a130b] border-[#b45309]',
    };
  }
  if (card.isEgyptianGod === 'OBELISK') {
    return {
      outer: 'bg-gradient-to-b from-[#2c5aa8] via-[#1f4180] to-[#132957] border-[#93c5fd]',
      headerBg: 'bg-[#1a3870]/85 border-[#bfdbfe]/60',
      titleColor: 'text-[#fef08a]',
      descBg: 'bg-[#e8edf5]/95 text-[#0f172a] border-[#3b82f6]',
    };
  }
  if (card.isEgyptianGod === 'RA') {
    return {
      outer: 'bg-gradient-to-b from-[#d9a82b] via-[#b08118] to-[#7a550c] border-[#fef08a]',
      headerBg: 'bg-[#7c560d]/85 border-[#fef08a]/70',
      titleColor: 'text-[#fffbeb]',
      descBg: 'bg-[#f9f0d4]/95 text-[#1c1306] border-[#ca8a04]',
    };
  }
  if (card.category === 'SPELL') {
    return {
      outer: 'bg-gradient-to-b from-[#1f8a78] via-[#15695b] to-[#0e4a40] border-[#5eead4]/75',
      headerBg: 'bg-[#0f584c]/85 border-[#99f6e4]/45',
      titleColor: 'text-[#f0fdfa]',
      descBg: 'bg-[#e6f3ef]/95 text-[#0b2520] border-[#14b8a6]',
    };
  }
  if (card.category === 'TRAP') {
    return {
      outer: 'bg-gradient-to-b from-[#a83272] via-[#802255] to-[#561438] border-[#f472b6]/75',
      headerBg: 'bg-[#6b1a46]/85 border-[#fbcfe8]/45',
      titleColor: 'text-[#fdf2f8]',
      descBg: 'bg-[#f5e7ef]/95 text-[#2c0b1d] border-[#ec4899]',
    };
  }
  if (card.category === 'FUSION') {
    return {
      outer: 'bg-gradient-to-b from-[#8b55a8] via-[#6b3c85] to-[#47255c] border-[#d8b4fe]/75',
      headerBg: 'bg-[#562d6e]/85 border-[#e9d5ff]/50',
      titleColor: 'text-[#fef08a]',
      descBg: 'bg-[#efe8f5]/95 text-[#1e102a] border-[#a855f7]',
    };
  }
  if (card.category === 'RITUAL') {
    return {
      outer: 'bg-gradient-to-b from-[#547cc4] via-[#3c5f9e] to-[#264070] border-[#93c5fd]/75',
      headerBg: 'bg-[#2f4d85]/85 border-[#bfdbfe]/50',
      titleColor: 'text-[#f8fafc]',
      descBg: 'bg-[#e8effa]/95 text-[#0f1d38] border-[#60a5fa]',
    };
  }
  if (card.category === 'SYNCHRO') {
    return {
      outer: 'bg-gradient-to-b from-[#e4e9f2] via-[#c7d1e0] to-[#9aa8be] border-[#f8fafc]',
      headerBg: 'bg-[#f1f5f9]/90 border-[#64748b]/60',
      titleColor: 'text-[#0f172a]',
      descBg: 'bg-[#f8fafc]/95 text-[#0f172a] border-[#94a3b8]',
    };
  }
  if (card.category === 'XYZ') {
    return {
      outer: 'bg-gradient-to-b from-[#242836] via-[#141722] to-[#0a0c12] border-[#94a3b8]/80',
      headerBg: 'bg-[#10131c]/90 border-[#e2e8f0]/40',
      titleColor: 'text-[#fef08a]',
      descBg: 'bg-[#eceff4]/95 text-[#0f172a] border-[#64748b]',
    };
  }
  if (card.category === 'LINK') {
    return {
      outer: 'bg-gradient-to-b from-[#175599] via-[#103d73] to-[#0a274d] border-[#38bdf8]/85',
      headerBg: 'bg-[#0c3261]/90 border-[#7dd3fc]/55',
      titleColor: 'text-[#f0f9ff]',
      descBg: 'bg-[#e6f0fa]/95 text-[#0a1d36] border-[#0284c7]',
    };
  }
  // Normal Monster (yellow-ochre parchment) vs Effect Monster (warm burnt orange)
  if (card.isNormalMonster) {
    return {
      outer: 'bg-gradient-to-b from-[#d8b468] via-[#be9547] to-[#8f6c2c] border-[#f3d68b]',
      headerBg: 'bg-[#a88138]/85 border-[#fef08a]/50',
      titleColor: card.rarity === 'UR' || card.rarity === 'SHR' ? 'text-[#fef08a]' : 'text-[#1c1306]',
      descBg: 'bg-[#f5ebd4]/95 text-[#1c1306] border-[#a16207]',
    };
  }
  return {
    outer: 'bg-gradient-to-b from-[#c97a40] via-[#a95f2b] to-[#7a4018] border-[#ebb074]',
    headerBg: 'bg-[#8f4c1e]/85 border-[#fed7aa]/50',
    titleColor: card.rarity === 'UR' || card.rarity === 'SHR' ? 'text-[#fef08a]' : 'text-[#fff7ed]',
    descBg: 'bg-[#f5e7d5]/95 text-[#221105] border-[#c2410c]',
  };
}

const ATTRIBUTE_BADGE: Record<MonsterAttribute, { bg: string; ring: string; label: string; symbol: string }> = {
  LUMIÈRE: { bg: 'bg-[#e8c547] text-[#1c1404]', ring: 'border-amber-100 shadow-[0_0_8px_rgba(250,204,21,0.75)]', label: 'LUM', symbol: '✦' },
  TÉNÈBRES: { bg: 'bg-[#5b216b] text-[#f5d0fe]', ring: 'border-fuchsia-300 shadow-[0_0_8px_rgba(217,70,239,0.75)]', label: 'TÉN', symbol: '☾' },
  FEU: { bg: 'bg-[#c92a2a] text-[#fff5f5]', ring: 'border-orange-300 shadow-[0_0_8px_rgba(249,115,22,0.75)]', label: 'FEU', symbol: '🜂' },
  EAU: { bg: 'bg-[#1971c2] text-[#e7f5ff]', ring: 'border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.75)]', label: 'EAU', symbol: '🜄' },
  TERRE: { bg: 'bg-[#7f5539] text-[#fef3c7]', ring: 'border-amber-400/80 shadow-[0_0_6px_rgba(217,119,6,0.6)]', label: 'TER', symbol: '❖' },
  VENT: { bg: 'bg-[#2b8a3e] text-[#ebfbee]', ring: 'border-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.75)]', label: 'VNT', symbol: '🜁' },
  DIVIN: { bg: 'bg-[#b45309] text-[#fef08a]', ring: 'border-yellow-200 shadow-[0_0_12px_rgba(250,204,21,0.95)]', label: 'DIV', symbol: '☀' },
};

const SIZE_CLASSES: Record<NonNullable<CardVisualProps['size']>, string> = {
  '2xs': 'w-[54px] h-[76px] text-[7.5px]',
  'mobile-hand': 'w-[64px] h-[92px] text-[8px]',
  xs: 'w-[78px] h-[112px] text-[9px]',
  sm: 'w-[116px] h-[166px] text-[10px]',
  md: 'w-[148px] h-[214px] text-[11px]',
  lg: 'w-[238px] h-[346px] text-xs',
};

export function CardVisual({
  card,
  faceDown = false,
  sleeve = 'millennium_eye',
  size = 'md',
  effectiveAtk,
  effectiveDef,
  position = 'ATK',
  selected = false,
  playable = false,
  dimmed = false,
  actionBadge,
  badgeTone = 'gold',
  xyzMaterialCount = 0,
  isGlitched = false,
  onClick,
  onPointerDown,
  onMouseEnter,
  onMouseLeave,
  ariaLabel,
}: CardVisualProps) {
  const cardBtnRef = useRef<HTMLButtonElement | null>(null);
  const isCompactSize = size === '2xs' || size === 'mobile-hand' || size === 'xs';
  const isDefenseRotated = position === 'DEF' && (isCompactSize || size === 'sm');
  const enable3dTilt = !isCompactSize && !isDefenseRotated;

  const handlePointerMove3D = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!enable3dTilt) return;
    const el = cardBtnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    const maxAngle = size === 'lg' ? 11 : size === 'md' ? 9.5 : 8;
    el.style.setProperty('--card-rx', `${(-ny * maxAngle).toFixed(2)}deg`);
    el.style.setProperty('--card-ry', `${(nx * maxAngle).toFixed(2)}deg`);
    el.style.setProperty('--foil-x', `${(((nx + 1) * 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--foil-y', `${(((ny + 1) * 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--foil-opacity', '1');
  };

  const handlePointerLeave3D = () => {
    const el = cardBtnRef.current;
    if (el) {
      el.style.setProperty('--card-rx', '0deg');
      el.style.setProperty('--card-ry', '0deg');
      el.style.setProperty('--foil-opacity', '0');
    }
    onMouseLeave?.();
  };

  const badgeToneClasses: Record<NonNullable<CardVisualProps['badgeTone']>, string> = {
    gold: 'bg-amber-400 text-slate-950 border-amber-100 shadow-[0_0_12px_rgba(250,204,21,0.8)]',
    emerald: 'bg-emerald-400 text-slate-950 border-emerald-100 shadow-[0_0_12px_rgba(52,211,153,0.8)]',
    fuchsia: 'bg-fuchsia-500 text-white border-fuchsia-200 shadow-[0_0_12px_rgba(217,70,239,0.8)]',
    cyan: 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.8)]',
    rose: 'bg-rose-500 text-white border-amber-200 shadow-[0_0_14px_rgba(244,63,94,0.9)]',
  };

  // Authentic Official Yu-Gi-Oh! Card Back Image from the Internet
  if (faceDown || !card) {
    const sleeveBorder =
      sleeve === 'kaiba_blue_eyes'
        ? 'border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.45)]'
        : sleeve === 'dark_magician_sigil'
          ? 'border-[#d8b4fe] shadow-[0_0_12px_rgba(216,180,254,0.45)]'
          : sleeve === 'egyptian_god_gold'
            ? 'border-[#facc15] ring-1 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.65)]'
            : sleeve === 'shadow_realm_purple'
              ? 'border-[#e879f9] ring-1 ring-fuchsia-400 shadow-[0_0_16px_rgba(217,70,239,0.6)]'
              : 'border-[#c48d46] shadow-lg';

    return (
      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        aria-label={ariaLabel ?? 'Carte face verso'}
        data-testid="card-back-button"
        className={`relative rounded-[5px] border ${sleeveBorder} bg-[#3e1e0c] ${SIZE_CLASSES[size]} ${
          isDefenseRotated ? 'rotate-90' : ''
        } flex items-center justify-center overflow-hidden transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-amber-400 ${
          onPointerDown ? 'touch-none' : ''
        } ${
          onClick || onPointerDown ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'
        }`}
      >
        <img
          src={OFFICIAL_CARD_BACK_URL}
          onError={(e) => {
            if (e.currentTarget.src !== OFFICIAL_CARD_BACK_REMOTE_URL) {
              e.currentTarget.src = OFFICIAL_CARD_BACK_REMOTE_URL;
            }
          }}
          alt="Dos de carte officiel Yu-Gi-Oh!"
          data-testid="official-card-back-img"
          className="w-full h-full object-cover select-none pointer-events-none"
        />
      </button>
    );
  }

  const frame = getAuthenticFrameStyle(card);
  const foilClass =
    card.rarity === 'FAN' || card.rarity === 'SHR'
      ? 'foil-shr'
      : card.rarity === 'UR'
        ? 'foil-ur'
        : card.rarity === 'SR'
          ? 'foil-sr'
          : '';
  const isPrismaticRarity =
    card.rarity === 'SHR' || card.rarity === 'UR' || card.rarity === 'FAN' || Boolean(card.isEgyptianGod);

  const shownAtk = effectiveAtk ?? card.atk;
  const shownDef = effectiveDef ?? card.def;
  const atkBuffed = effectiveAtk !== undefined && card.atk !== undefined && effectiveAtk > card.atk;
  const atkDebuffed = effectiveAtk !== undefined && card.atk !== undefined && effectiveAtk < card.atk;
  const defBuffed = effectiveDef !== undefined && card.def !== undefined && effectiveDef > card.def;
  const defDebuffed = effectiveDef !== undefined && card.def !== undefined && effectiveDef < card.def;
  const attrMeta = card.attribute ? ATTRIBUTE_BADGE[card.attribute] : null;
  const starCount = card.category === 'XYZ' ? (card.rank ?? 4) : (card.level ?? 0);
  const rarityMedallionClasses: Record<CardDefinition['rarity'], string> = {
    N: 'bg-slate-800/90 text-slate-300 border-slate-500/70',
    R: 'bg-sky-900/90 text-sky-200 border-sky-400/80',
    SR: 'bg-amber-900/95 text-amber-200 border-amber-300 shadow-[0_0_6px_rgba(250,204,21,0.5)]',
    UR: 'bg-gradient-to-r from-amber-500 to-yellow-300 text-slate-950 border-white shadow-[0_0_8px_rgba(250,204,21,0.85)]',
    SHR: 'bg-gradient-to-r from-fuchsia-500 via-amber-300 to-cyan-300 text-slate-950 border-white shadow-[0_0_10px_rgba(217,70,239,0.9)]',
    FAN: 'bg-gradient-to-r from-emerald-400 via-amber-300 to-teal-300 text-slate-950 border-white shadow-[0_0_10px_rgba(16,185,129,0.9)]',
  };

  return (
    <button
      ref={cardBtnRef}
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={enable3dTilt ? handlePointerMove3D : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={enable3dTilt ? handlePointerLeave3D : onMouseLeave}
      aria-label={
        ariaLabel ??
        `${card.name}${shownAtk !== undefined ? `, ATK ${shownAtk}${shownDef !== undefined ? `, DEF ${shownDef}` : ''}` : ''}`
      }
      data-playable={playable ? 'true' : undefined}
      className={`group relative rounded-[5px] border-2 p-[4px] flex flex-col text-left overflow-hidden select-none shadow-[0_10px_24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.28)] transition-[transform,box-shadow,filter,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-amber-300 ${
        frame.outer
      } ${SIZE_CLASSES[size]} ${foilClass} ${enable3dTilt ? 'card-3d-tilt' : ''} ${
        isDefenseRotated ? 'rotate-90' : ''
      } ${
        isGlitched ? 'ring-2 ring-rose-500 brightness-90' : ''
      } ${
        onPointerDown ? 'touch-none' : ''
      } ${
        selected
          ? 'ring-2 ring-amber-300 shadow-[0_0_26px_rgba(250,204,21,0.75)] -translate-y-3 z-20'
          : playable
            ? badgeTone === 'rose'
              ? 'animate-attack-ready -translate-y-1.5 hover:-translate-y-3 hover:scale-[1.04] z-10'
              : 'animate-playable-glow -translate-y-2.5 hover:-translate-y-4 hover:scale-[1.04] z-10'
            : dimmed
              ? 'opacity-45 saturate-50 brightness-75 translate-y-1 hover:opacity-80 hover:translate-y-0'
              : 'hover:-translate-y-0.5'
      } ${onClick || onPointerDown ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {/* Dynamic Pointer-Tracked Specular Holographic Foil Overlay */}
      {enable3dTilt && (
        <span
          aria-hidden="true"
          className={`card-holo-specular ${isPrismaticRarity ? 'card-holo-specular-prism' : ''}`}
        />
      )}
      {/* Recessed Inner Metallic Hairline Bevel */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-[3px] border border-white/15 z-20"
      />
      {/* Crisp Action Badge for Immediately Usable Cards */}
      {actionBadge && playable && (
        <span
          className={`pointer-events-none absolute ${
            size === '2xs' || size === 'mobile-hand'
              ? 'bottom-[17px] px-1 text-[6.5px]'
              : 'bottom-[24px] px-2 text-[8px]'
          } left-1/2 -translate-x-1/2 z-30 py-[1.5px] rounded-[3px] border font-display font-black tracking-wider uppercase whitespace-nowrap ${badgeToneClasses[badgeTone]}`}
        >
          {actionBadge}
        </span>
      )}
      {/* 1. Authentic Yu-Gi-Oh! Top Name Plate + Attribute Orb */}
      <div
        className={`relative z-10 flex items-center justify-between gap-1 px-1 py-[1.5px] rounded-[2px] border ${frame.headerBg}`}
      >
        <span className={`font-display font-bold truncate leading-tight ${frame.titleColor}`}>
          {card.name}
        </span>
        {!isCompactSize && (
          <span
            className={`w-[19px] h-[19px] rounded-full shrink-0 flex items-center justify-center text-[7px] font-black border ${
              card.category === 'SPELL'
                ? 'bg-[#127a68] text-white border-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                : card.category === 'TRAP'
                  ? 'bg-[#942162] text-white border-pink-200 shadow-[0_0_8px_rgba(236,72,153,0.7)]'
                  : `${attrMeta?.bg ?? 'bg-slate-800 text-white'} ${attrMeta?.ring ?? 'border-white/40'}`
            }`}
            title={card.attribute ?? card.category}
          >
            {card.category === 'SPELL'
              ? 'MAG'
              : card.category === 'TRAP'
                ? 'PIÈ'
                : size === 'lg'
                  ? `${attrMeta?.symbol ?? ''}${attrMeta?.label ?? '★'}`
                  : attrMeta?.label ?? '★'}
          </span>
        )}
      </div>

      {/* 2. Authentic Level Stars (right-aligned) / Xyz Rank Stars (left-aligned) / Spell-Trap Type */}
      {!isCompactSize && (
        <div
          className={`relative z-10 flex items-center px-1 py-[2px] min-h-[14px] ${
            card.category === 'XYZ' ? 'justify-start' : 'justify-end'
          }`}
        >
          {starCount > 0 ? (
            <div className="flex items-center gap-[1.5px]" aria-label={`Niveau ${starCount}`}>
              {Array.from({ length: Math.min(starCount, 10) }).map((_, i) => (
                <span
                  key={i}
                  className={`inline-flex items-center justify-center w-[10px] h-[10px] rounded-full text-[7px] leading-none font-bold shadow-sm ${
                    card.category === 'XYZ'
                      ? 'bg-[#090b10] text-amber-300 border border-amber-400/70'
                      : 'bg-[#c9351e] text-[#fde047] border border-amber-300/60'
                  }`}
                >
                  ★
                </span>
              ))}
              {starCount > 10 && (
                <span className="text-[8px] font-mono-num font-bold text-amber-200 ml-0.5">
                  +{starCount - 10}
                </span>
              )}
            </div>
          ) : card.category === 'LINK' ? (
            <span className="text-[9px] font-display font-bold text-cyan-200">
              [LIEN-{card.linkRating}]
            </span>
          ) : (
            <span className="text-[8.5px] font-display font-semibold text-white/90 truncate">
              [{card.category === 'SPELL' ? `Magie · ${card.spellSubType}` : `Piège · ${card.trapSubType}`}]
            </span>
          )}
        </div>
      )}

      {/* 3. Official Cropped Card Illustration inside recessed silver/gold art frame */}
      <div
        className={`relative z-10 w-full flex-1 min-h-0 p-[2px] bg-[#1a1612] border rounded-[2px] shadow-inner ${
          card.rarity === 'FAN'
            ? 'border-emerald-300/90 shadow-[inset_0_0_12px_rgba(16,185,129,0.45)]'
            : card.rarity === 'SHR'
              ? 'border-fuchsia-300/90 shadow-[inset_0_0_12px_rgba(217,70,239,0.45)]'
              : 'border-[#d4a437]/70'
        }`}
      >
        <CardArtwork card={card} className="w-full h-full rounded-[1px]" />
        {/* Xyz Material overlay counter when on field */}
        {xyzMaterialCount > 0 && (
          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/85 border border-amber-400 text-[9px] font-mono-num font-bold text-amber-300">
            XYZ ×{xyzMaterialCount}
          </div>
        )}
        {/* Engraved Rarity Medallion on bottom-left of art frame (Element 4) */}
        {!isCompactSize && (
          <div
            data-testid="card-rarity-medallion"
            className={`pointer-events-none absolute bottom-1 left-1 px-1 py-[0.5px] rounded-[2px] border font-mono-num text-[6.5px] font-black tracking-wider uppercase ${rarityMedallionClasses[card.rarity]}`}
          >
            {card.rarity}
          </div>
        )}
        {/* Ultra-Rare Corner Emblem for SHR & FAN cards */}
        {(card.rarity === 'SHR' || card.rarity === 'FAN') && !isCompactSize && !card.isTuner && (
          <div
            className={`absolute top-1 left-1 px-1 py-[1px] rounded-[2px] border text-[6.5px] font-display font-black tracking-wider uppercase shadow ${
              card.rarity === 'FAN'
                ? 'bg-[#03221c]/95 border-amber-300 text-emerald-200'
                : 'bg-[#2a0738]/95 border-amber-300 text-fuchsia-200'
            }`}
          >
            ★ {card.rarity}
          </div>
        )}
        {/* FanCard Community Creator Corner Mark */}
        {card.isFanCard && !isCompactSize && (
          <div className="absolute top-1 right-1 px-1.5 py-[1px] rounded-[2px] bg-[#04241e]/92 border border-emerald-300/80 text-[7px] font-display font-black tracking-wider text-amber-200 uppercase shadow">
            FANCARD
          </div>
        )}
        {/* Tuner indicator on card corner */}
        {card.isTuner && !isCompactSize && (
          <div className="absolute top-1 left-1 px-1 py-[1px] rounded bg-slate-950/85 border border-cyan-300/70 text-[7px] font-display font-bold text-cyan-200">
            SYNTO
          </div>
        )}
      </div>

      {/* 4. Authentic Parchment Description Box (visible on lg inspection view) */}
      {size === 'lg' && (
        <div
          className={`relative z-10 mt-1.5 px-2 py-1.5 rounded-[2px] border text-[10.5px] leading-snug ${frame.descBg}`}
        >
          <div className="font-display font-bold text-[10px] mb-0.5 flex items-center justify-between gap-1">
            <span className="truncate">
              [
              {card.archetype
                ? `${card.archetype}${card.isTuner ? ' / Syntoniseur' : ''}${
                    card.category !== 'MONSTER' ? ` / ${card.category}` : card.isNormalMonster ? ' / Normal' : ' / Effet'
                  }`
                : card.category === 'SPELL'
                  ? `Magie ${card.spellSubType ?? ''}`
                  : `Piège ${card.trapSubType ?? ''}`}
              ]
            </span>
            <span
              className={`font-mono-num text-[9px] font-black shrink-0 ${
                card.rarity === 'FAN' ? 'text-emerald-700' : 'opacity-75'
              }`}
            >
              {card.rarity}
            </span>
          </div>
          {card.isFanCard && card.fanCreator && (
            <div className="text-[9px] font-display font-bold text-emerald-800 mb-0.5 truncate">
              Créateur Communauté : {card.fanCreator}
            </div>
          )}
          <p className="line-clamp-3 text-[10px] opacity-90">{card.effectText}</p>
        </div>
      )}

      {/* 5. Authentic ATK / DEF Bar with ▲/▼ Modification Indicators (Element 4) */}
      {shownAtk !== undefined ? (
        <div
          className={`relative z-10 mt-0.5 flex items-center justify-between gap-0.5 px-1 py-[1.5px] rounded-[2px] border font-mono-num font-bold whitespace-nowrap ${
            size === 'lg'
              ? `${frame.descBg} text-[11px]`
              : size === 'sm'
                ? 'bg-[#120e0a]/90 border-[#d4a437]/50 text-[8.5px]'
                : 'bg-[#120e0a]/90 border-[#d4a437]/50 text-[8px]'
          }`}
        >
          <span
            className={
              atkBuffed
                ? 'text-emerald-400'
                : atkDebuffed
                  ? 'text-rose-400'
                  : size === 'lg'
                    ? 'text-[#1c1306]'
                    : 'text-[#fef08a]'
            }
          >
            {atkBuffed ? '▲' : atkDebuffed ? '▼' : ''}
            {isCompactSize ? shownAtk : size === 'sm' ? `ATK ${shownAtk}` : `ATK/${shownAtk}`}
          </span>
          <span
            className={
              defBuffed
                ? 'text-emerald-400'
                : defDebuffed
                  ? 'text-rose-400'
                  : size === 'lg'
                    ? 'text-[#3f2e18]'
                    : 'text-slate-200'
            }
          >
            {defBuffed ? '▲' : defDebuffed ? '▼' : ''}
            {card.category === 'LINK'
              ? `L-${card.linkRating}`
              : isCompactSize
                ? shownDef
                : size === 'sm'
                  ? `DEF ${shownDef}`
                  : `DEF/${shownDef}`}
          </span>
        </div>
      ) : (
        <div className="relative z-10 mt-0.5 flex items-center justify-between px-1 py-[1.5px] rounded-[2px] bg-black/50 border border-white/20 text-[7.5px] font-display text-white/90">
          <span className="truncate">
            {card.category === 'SPELL' ? card.spellSubType ?? 'Magie' : card.trapSubType ?? 'Piège'}
          </span>
          <span className="font-mono-num font-bold text-amber-200">{card.rarity}</span>
        </div>
      )}
    </button>
  );
}
