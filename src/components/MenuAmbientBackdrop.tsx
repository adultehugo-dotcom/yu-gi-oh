import { useMemo } from 'react';
import arenaColosseumSkyUrl from '../assets/images/arena_colosseum_sky_1796673699607.jpg';

interface MenuAmbientBackdropProps {
  variant?: 'gold' | 'cyan' | 'prism';
  showMagicCircle?: boolean;
}

interface MoteSpec {
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  color: string;
  driftX: number;
}

/**
 * Lightweight, compositor-only Neo-Egyptian Colosseum & KaibaCorp animated backdrop.
 * Uses pure CSS transforms & opacity so it stays silky smooth across all menus
 * and automatically halts when reduced-motion is enabled.
 */
export function MenuAmbientBackdrop({
  variant = 'gold',
  showMagicCircle = true,
}: MenuAmbientBackdropProps) {
  const motes = useMemo<MoteSpec[]>(() => {
    const palette =
      variant === 'prism'
        ? ['#facc15', '#22d3ee', '#e879f9', '#fde047']
        : variant === 'cyan'
          ? ['#22d3ee', '#38bdf8', '#facc15', '#7dd3fc']
          : ['#facc15', '#eab308', '#22d3ee', '#fde047'];

    // Deterministic positions so layout never flickers across renders
    return Array.from({ length: 26 }, (_, i) => ({
      id: i,
      left: `${(i * 3.9 + 2) % 96}%`,
      size: 2.5 + (i % 4) * 1.5,
      duration: 6.5 + (i % 6) * 1.9,
      delay: -((i * 1.23) % 10),
      color: palette[i % palette.length],
      driftX: (i % 2 === 0 ? 1 : -1) * (16 + (i % 5) * 9),
    }));
  }, [variant]);

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Atmospheric Egyptian Colosseum Stadium Horizon */}
      <img
        src={arenaColosseumSkyUrl}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-[0.22] scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/85 via-[#070d1d]/72 to-[#050811]/95" />

      {/* Subtle KaibaCorp Perspective Energy Grid */}
      <div className="menu-holo-grid absolute inset-0 opacity-35" />

      {/* Rotating Neo-Egyptian Millennium Magic Ring */}
      {showMagicCircle && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[820px] h-[820px] opacity-[0.18]">
          <svg viewBox="0 0 400 400" className="w-full h-full animate-slow-spin">
            <circle
              cx="200"
              cy="200"
              r="188"
              fill="none"
              stroke={variant === 'cyan' ? '#22d3ee' : '#eab308'}
              strokeWidth="1.2"
              strokeDasharray="10 8"
            />
            <circle
              cx="200"
              cy="200"
              r="164"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1"
              opacity="0.7"
            />
            <polygon
              points="200,26 350,286 50,286"
              fill="none"
              stroke="#facc15"
              strokeWidth="1.2"
              opacity="0.75"
            />
            <polygon
              points="200,374 350,114 50,114"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1"
              opacity="0.55"
            />
          </svg>
          <svg
            viewBox="0 0 400 400"
            className="absolute inset-0 w-full h-full animate-slow-spin-reverse"
          >
            <circle
              cx="200"
              cy="200"
              r="128"
              fill="none"
              stroke="#fde047"
              strokeWidth="1.4"
              strokeDasharray="4 10"
            />
            <circle
              cx="200"
              cy="200"
              r="84"
              fill="none"
              stroke="#e879f9"
              strokeWidth="0.9"
              opacity="0.5"
            />
          </svg>
        </div>
      )}

      {/* Drifting Solid-Vision Energy Motes */}
      {motes.map((m) => (
        <span
          key={m.id}
          className="menu-energy-mote absolute bottom-[-20px] rounded-full"
          style={{
            left: m.left,
            width: `${m.size}px`,
            height: `${m.size}px`,
            backgroundColor: m.color,
            boxShadow: `0 0 ${m.size * 3.2}px ${m.color}`,
            animationDuration: `${m.duration}s`,
            animationDelay: `${m.delay}s`,
            ['--drift-x' as string]: `${m.driftX}px`,
          }}
        />
      ))}

      {/* Subtle vertical holographic scan sweep */}
      <div className="menu-scanline absolute inset-x-0 h-28 bg-gradient-to-b from-transparent via-cyan-400/[0.06] to-transparent" />
    </div>
  );
}
