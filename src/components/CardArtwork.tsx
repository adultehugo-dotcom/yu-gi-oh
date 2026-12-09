import { useEffect, useState } from 'react';
import { getOfficialCardArtUrl } from '../game/cardDatabase';
import { CardDefinition } from '../game/types';

interface CardArtworkProps {
  card: CardDefinition;
  className?: string;
}

export function CardArtwork({ card, className = '' }: CardArtworkProps) {
  const [stage, setStage] = useState<'official' | 'fallback' | 'svg'>('official');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStage('official');
    setLoaded(false);
  }, [card.id, card.passcode]);

  useEffect(() => {
    if (stage !== 'official' || loaded) return;
    const timer = window.setTimeout(() => {
      setStage(card.fallbackImage ? 'fallback' : 'svg');
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [stage, loaded, card.fallbackImage]);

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

  // Stylized Millennium SVG fallback (zero broken images guarantee)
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
