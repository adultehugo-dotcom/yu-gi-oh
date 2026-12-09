import { useEffect, useState } from 'react';
import { getOfficialCardArtUrl } from '../game/cardDatabase';
import { CardDefinition } from '../game/types';

interface CardArtworkProps {
  card: CardDefinition;
  className?: string;
}

export function CardArtwork({ card, className = '' }: CardArtworkProps) {
  const [stage, setStage] = useState<'custom' | 'official' | 'fallback' | 'svg'>(() =>
    card.customArtUrl ? 'custom' : card.isFanCard ? 'svg' : 'official'
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStage(card.customArtUrl ? 'custom' : card.isFanCard ? 'svg' : 'official');
    setLoaded(false);
  }, [card.id, card.passcode, card.customArtUrl, card.isFanCard]);

  useEffect(() => {
    if (stage !== 'official' || loaded) return;
    const timer = window.setTimeout(() => {
      setStage(card.fallbackImage ? 'fallback' : 'svg');
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [stage, loaded, card.fallbackImage]);

  if (stage === 'custom' && card.customArtUrl) {
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: `radial-gradient(circle at 50% 42%, ${card.holoColor}45 0%, #091c18 65%, #060a10 100%)`,
        }}
      >
        <img
          src={card.customArtUrl}
          alt={card.name}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setStage('svg')}
          className="w-full h-full object-cover object-center select-none pointer-events-none"
        />
      </div>
    );
  }

  const officialUrl = getOfficialCardArtUrl(card.passcode);

  if (stage === 'official') {
    return (
      <div
        className={`relative overflow-hidden ${className}`}
        style={{
          background: `radial-gradient(circle at 50% 42%, ${card.holoColor}35 0%, #141826 65%, #090c14 100%)`,
        }}
      >
        <img
          src={officialUrl}
          alt={card.name}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (card.fallbackImage) {
              setStage('fallback');
            } else {
              setStage('svg');
            }
          }}
          className="w-full h-full object-cover object-center select-none pointer-events-none"
        />
      </div>
    );
  }

  if (stage === 'fallback' && card.fallbackImage) {
    return (
      <div className={`relative overflow-hidden bg-[#0a0f1c] ${className}`}>
        <img
          src={card.fallbackImage}
          alt={card.name}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setStage('svg')}
          className="w-full h-full object-cover object-top select-none pointer-events-none"
        />
      </div>
    );
  }

  // Stylized Fan-Art Prismatic Crest (for secondary FanCards) or Millennium SVG fallback (zero broken images)
  if (card.isFanCard) {
    const primary = card.holoColor || '#10b981';
    const isDragon = card.holoForm === 'dragon';
    const isGod = card.holoForm === 'god';
    const isSpell = card.category === 'SPELL';
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center ${className}`}
        style={{
          background: `radial-gradient(circle at 50% 38%, ${primary}66 0%, #091d1b 58%, #050811 100%)`,
        }}
      >
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={`fan_grad_${card.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor={primary} />
              <stop offset="100%" stopColor="#2dd4bf" />
            </linearGradient>
          </defs>
          {/* Outer celestial astrolabe rings */}
          <circle cx="100" cy="100" r="82" fill="none" stroke={`url(#fan_grad_${card.id})`} strokeWidth="2.5" strokeDasharray="8 4" opacity="0.8" />
          <circle cx="100" cy="100" r="64" fill="none" stroke="#facc15" strokeWidth="1.5" opacity="0.55" />
          <polygon points="100,18 172,100 100,182 28,100" fill="none" stroke={primary} strokeWidth="2" opacity="0.65" />
          {isDragon ? (
            <g>
              <path d="M26 115 Q58 55 100 84 Q142 55 174 115 L146 105 Q122 128 100 112 Q78 128 54 105 Z" fill={`url(#fan_grad_${card.id})`} opacity="0.92" />
              <polygon points="100,36 122,86 100,148 78,86" fill="#fef08a" opacity="0.88" />
              <circle cx="91" cy="76" r="4" fill="#0f172a" />
              <circle cx="109" cy="76" r="4" fill="#0f172a" />
            </g>
          ) : isGod ? (
            <g>
              <polygon points="100,26 156,144 44,144" fill="none" stroke="#facc15" strokeWidth="3.5" />
              <circle cx="100" cy="96" r="28" fill={`url(#fan_grad_${card.id})`} opacity="0.9" />
              <path d="M55 62 L85 92 M145 62 L115 92 M55 142 L85 112 M145 142 L115 112" stroke="#fde047" strokeWidth="3" />
              <ellipse cx="100" cy="96" rx="14" ry="8" fill="#061214" />
              <circle cx="100" cy="96" r="4.5" fill="#fde047" />
            </g>
          ) : isSpell ? (
            <g>
              <polygon points="100,28 164,136 36,136" fill="none" stroke="#34d399" strokeWidth="3" />
              <polygon points="100,172 164,64 36,64" fill="none" stroke="#fde047" strokeWidth="2.5" />
              <circle cx="100" cy="100" r="22" fill={`url(#fan_grad_${card.id})`} />
            </g>
          ) : (
            <g>
              <polygon points="100,26 164,100 100,174 36,100" fill={`url(#fan_grad_${card.id})`} opacity="0.85" />
              <polygon points="100,48 142,100 100,152 58,100" fill="#06141a" opacity="0.85" />
              <circle cx="100" cy="100" r="16" fill="#fde047" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 42%, ${card.holoColor}55 0%, #10182b 60%, #070b14 100%)`,
      }}
    >
      <svg viewBox="0 0 180 180" className="w-4/5 h-4/5 opacity-85" aria-hidden="true">
        <circle cx="90" cy="90" r="68" fill="none" stroke={card.holoColor} strokeWidth="2.5" strokeDasharray="6 5" />
        <polygon points="90,28 148,132 32,132" fill="none" stroke="#facc15" strokeWidth="3" />
        <circle cx="90" cy="95" r="14" fill={card.holoColor} opacity="0.8" />
      </svg>
    </div>
  );
}
