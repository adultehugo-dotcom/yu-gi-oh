import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Coins, FastForward, Scissors, Sparkles, Volume2, X, Zap } from 'lucide-react';
import { getCard } from '../game/cardDatabase';
import { OpenedCardResult } from '../game/economy';
import {
  FAN_CEREMONY_SPEC,
  RareCeremonySpec,
  SHR_CEREMONY_SPEC,
  planPackCardReveal,
} from '../game/packCeremonyLogic';
import { PackOpening3DStage } from '../game/PackOpening3DStage';
import { soundEngine } from '../game/soundEngine';
import { BoosterPackDef, CardDefinition, CardRarity, SleeveSkinId } from '../game/types';
import { CardArtwork } from './CardArtwork';
import { CardHoverPreview } from './CardHoverPreview';
import { CardVisual } from './CardVisual';

type CeremonyStage = 'SEALED' | 'BURSTING' | 'ONE_BY_ONE' | 'SUMMARY';

interface PackOpeningCeremonyProps {
  pack: BoosterPackDef;
  cards: OpenedCardResult[];
  triggeredPity: boolean;
  sleeve: SleeveSkinId;
  canReopen: boolean;
  onReopen: () => void;
  onClose: () => void;
}

interface RarityTheme {
  label: string;
  sublabel: string;
  primary: string;
  secondary: string;
  glow: string;
  ringClass: string;
  textClass: string;
}

function getRarityTheme(rarity: CardRarity): RarityTheme {
  if (rarity === 'FAN') {
    return {
      label: 'FANCARD PRISMATIQUE !',
      sublabel: 'CRÉATION COMMUNAUTAIRE ULTRA-RARE',
      primary: '#10b981',
      secondary: '#facc15',
      glow: '0 0 46px rgba(16,185,129,0.92), 0 0 84px rgba(250,204,21,0.68)',
      ringClass: 'border-emerald-300',
      textClass: 'text-emerald-300',
    };
  }
  if (rarity === 'SHR') {
    return {
      label: 'SECRET HOLO RARE !',
      sublabel: 'AURA COSMIQUE PRISMATIQUE',
      primary: '#e879f9',
      secondary: '#22d3ee',
      glow: '0 0 42px rgba(232,121,249,0.88), 0 0 78px rgba(34,211,238,0.62)',
      ringClass: 'border-fuchsia-300',
      textClass: 'text-fuchsia-300',
    };
  }
  if (rarity === 'UR') {
    return {
      label: 'ULTRA RARE !',
      sublabel: 'ÉCLAT MILLÉNAIRE DORÉ',
      primary: '#facc15',
      secondary: '#f59e0b',
      glow: '0 0 38px rgba(250,204,21,0.9), 0 0 68px rgba(245,158,11,0.54)',
      ringClass: 'border-amber-300',
      textClass: 'text-amber-300',
    };
  }
  if (rarity === 'SR') {
    return {
      label: 'SUPER RARE !',
      sublabel: 'SURCHARGE SOLID-VISION',
      primary: '#22d3ee',
      secondary: '#38bdf8',
      glow: '0 0 28px rgba(34,211,238,0.75), 0 0 48px rgba(56,189,248,0.4)',
      ringClass: 'border-cyan-300',
      textClass: 'text-cyan-300',
    };
  }
  if (rarity === 'R') {
    return {
      label: 'RARE',
      sublabel: 'HOLOGRAMME CALIBRÉ',
      primary: '#60a5fa',
      secondary: '#93c5fd',
      glow: '0 0 18px rgba(96,165,250,0.55)',
      ringClass: 'border-sky-400',
      textClass: 'text-sky-300',
    };
  }
  return {
    label: 'COMMUNE',
    sublabel: 'CARTE STANDARD',
    primary: '#cbd5e1',
    secondary: '#94a3b8',
    glow: '0 0 12px rgba(148,163,184,0.35)',
    ringClass: 'border-slate-400',
    textClass: 'text-slate-300',
  };
}

export function PackOpeningCeremony({
  pack,
  cards,
  triggeredPity,
  sleeve,
  canReopen,
  onReopen,
  onClose,
}: PackOpeningCeremonyProps) {
  const [stage, setStage] = useState<CeremonyStage>('SEALED');
  const [zipProgress, setZipProgress] = useState(0);
  const [draggingZip, setDraggingZip] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [currentCardFlipped, setCurrentCardFlipped] = useState(false);
  const [chargingPhase, setChargingPhase] = useState<'IDLE' | 'RISING' | 'FAKEOUT_BREAK'>('IDLE');
  const [displayedAuraRarity, setDisplayedAuraRarity] = useState<CardRarity>('R');
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);
  const [activeVfxBanner, setActiveVfxBanner] = useState<{
    key: number;
    rarity: CardRarity;
    cardName: string;
    wasFakeOut?: boolean;
  } | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const [jackpotBurst, setJackpotBurst] = useState<{ key: number; rarity: CardRarity } | null>(null);
  const [inspectedCard, setInspectedCard] = useState<OpenedCardResult | null>(null);
  const [hoveredCard, setHoveredCard] = useState<CardDefinition | null>(null);
  const [ultraCeremonyState, setUltraCeremonyState] = useState<{
    spec: RareCeremonySpec;
    card: CardDefinition;
    actIndex: 0 | 1 | 2 | 3;
    cardIdx: number;
    wasFakeOut: boolean;
  } | null>(null);

  const zipTrackRef = useRef<HTMLDivElement | null>(null);
  const stage3dMountRef = useRef<HTMLDivElement | null>(null);
  const stage3dRef = useRef<PackOpening3DStage | null>(null);
  const lastZipTickPctRef = useRef(0);
  const lastZipTimeRef = useRef(performance.now());
  const timersRef = useRef<number[]>([]);
  const stageRef = useRef<CeremonyStage>('SEALED');
  stageRef.current = stage;
  const chargingPhaseRef = useRef<'IDLE' | 'RISING' | 'FAKEOUT_BREAK'>('IDLE');
  chargingPhaseRef.current = chargingPhase;
  const autoUnzippingRef = useRef(false);

  const highestRarity: CardRarity = cards.some((c) => c.card.rarity === 'FAN')
    ? 'FAN'
    : cards.some((c) => c.card.rarity === 'SHR')
      ? 'SHR'
      : cards.some((c) => c.card.rarity === 'UR')
        ? 'UR'
        : cards.some((c) => c.card.rarity === 'SR')
          ? 'SR'
          : 'R';
  const highestTheme = useMemo(() => getRarityTheme(highestRarity), [highestRarity]);

  const cardPlans = useMemo(
    () => cards.map((item, idx) => planPackCardReveal(item.card, idx)),
    [cards]
  );

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  // Mount dedicated real-time Three.js WebGL 3D Booster Stage (ZERO static background VFX images)
  useEffect(() => {
    const mount = stage3dMountRef.current;
    if (!mount) return;

    const stage3d = new PackOpening3DStage(mount, highestRarity);
    stage3d.resize();
    stage3d.start();
    stage3dRef.current = stage3d;

    const onResize = () => stage3d.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      stage3d.dispose();
      stage3dRef.current = null;
    };
  }, [highestRarity]);

  // Play booster arrival sound, smoothly duck menu BGM, & preload pulled card art on mount
  useEffect(() => {
    soundEngine.setMusicDucking(true);
    soundEngine.playPackAppear(highestRarity);
    setShakeCount((s) => s + 1);
    cards.forEach((c) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = `https://images.ygoprodeck.com/images/cards_cropped/${c.card.passcode}.jpg`;
    });
    return () => {
      clearTimers();
      soundEngine.stopActivePackSounds();
      soundEngine.setMusicDucking(false);
    };
  }, [highestRarity, cards]);

  // Helper to configure pre-flip aura for a given card index (supports Fake-Out lower aura!)
  const prepareCardSpotlight = (idx: number) => {
    const plan = cardPlans[idx];
    setActiveCardIdx(idx);
    setCurrentCardFlipped(false);
    setChargingPhase('IDLE');
    setUltraCeremonyState(null);
    const preRarity = plan?.initialAuraRarity ?? cards[idx]?.card.rarity ?? 'R';
    setDisplayedAuraRarity(preRarity);
    stage3dRef.current?.clearEmergingHologram();
    stage3dRef.current?.setRarityTheme(preRarity);
    stage3dRef.current?.setZipperCharge(0);
    soundEngine.playCardWhoosh(idx, preRarity);
  };

  // Complete unzip -> 3D EXPLOSIVE BREACH -> Card 1 / 5 Spotlight!
  const triggerExplosiveOpen = () => {
    if (stageRef.current !== 'SEALED') return;
    setZipProgress(100);
    setDraggingZip(false);
    setStage('BURSTING');
    setShakeCount((s) => s + 1);

    soundEngine.playPackExplosion(highestRarity);
    stage3dRef.current?.triggerPackBreach(highestRarity);

    schedule(() => {
      setStage('ONE_BY_ONE');
      prepareCardSpotlight(0);
    }, 340);
  };

  // Interactive Pointer Unzipper (velocity-reactive foil tear + 3D portal charge!)
  const updateZipFromPointer = (clientX: number) => {
    const track = zipTrackRef.current;
    if (!track || stageRef.current !== 'SEALED') return;
    const rect = track.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setZipProgress(pct);
    stage3dRef.current?.setZipperCharge(pct);

    const deltaPct = Math.abs(pct - lastZipTickPctRef.current);
    if (deltaPct >= 6) {
      const now = performance.now();
      const dtSec = Math.max(0.03, (now - lastZipTimeRef.current) / 1000);
      const velocity = Math.min(1.4, (deltaPct / dtSec) / 90);
      lastZipTickPctRef.current = pct;
      lastZipTimeRef.current = now;
      soundEngine.playZipperTick(pct, velocity);
    }

    if (pct >= 88) {
      triggerExplosiveOpen();
    }
  };

  const handleZipPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (stage !== 'SEALED') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingZip(true);
    lastZipTickPctRef.current = 0;
    lastZipTimeRef.current = performance.now();
    updateZipFromPointer(e.clientX);
  };

  const handleZipPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingZip || stage !== 'SEALED') return;
    updateZipFromPointer(e.clientX);
  };

  const handleZipPointerUp = () => {
    if (!draggingZip) return;
    setDraggingZip(false);
    if (zipProgress >= 62) {
      triggerExplosiveOpen();
    } else if (stage === 'SEALED') {
      setZipProgress(0);
      stage3dRef.current?.setZipperCharge(0);
      lastZipTickPctRef.current = 0;
    }
  };

  const handleAutoUnzip = () => {
    if (stageRef.current !== 'SEALED' || autoUnzippingRef.current) return;
    autoUnzippingRef.current = true;
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      schedule(() => {
        if (stageRef.current !== 'SEALED') return;
        const pct = (i / steps) * 100;
        setZipProgress(pct);
        stage3dRef.current?.setZipperCharge(pct);
        soundEngine.playZipperTick(pct, 1.15);
        if (i === steps) {
          triggerExplosiveOpen();
        }
      }, i * 38);
    }
  };

  // Finalize the flip of the active card with dynamic rarity sound + 3D effects + 3D monster hologram burst!
  const commitCardFlipNow = (idx: number, wasFakeOut: boolean) => {
    const item = cards[idx];
    const plan = cardPlans[idx];
    if (!item || !plan) return;

    clearTimers();
    setChargingPhase('IDLE');
    setUltraCeremonyState(null);
    setDisplayedAuraRarity(item.card.rarity);
    setCurrentCardFlipped(true);
    setRevealedIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));

    soundEngine.playPackReveal(item.card.rarity, idx);
    if (item.card.isEgyptianGod) {
      soundEngine.playDivineSummon(2);
    }

    stage3dRef.current?.triggerCardReveal(item.card, {
      shakeStrength: plan.cameraShakeStrength,
      fovWarp: plan.fovWarpDegrees,
      slowMo: plan.triggersSlowMo,
      spawn3DHologram: plan.spawns3DHologram,
    });

    if (
      item.card.rarity === 'SR' ||
      item.card.rarity === 'UR' ||
      item.card.rarity === 'SHR' ||
      item.card.rarity === 'FAN' ||
      item.card.isEgyptianGod
    ) {
      setJackpotBurst({ key: Date.now() + idx, rarity: item.card.rarity });
      if (item.card.rarity !== 'SR' || item.card.isEgyptianGod) {
        setShakeCount((s) => s + 1);
      }
    } else {
      setJackpotBurst(null);
    }

    setActiveVfxBanner({
      key: Date.now() + idx,
      rarity: item.card.rarity,
      cardName: item.card.name,
      wasFakeOut,
    });
  };

  // Flip active card: fast & crisp on N/R/SR; tension riser + Evolutive Fake-Out Upgrade on UR/SHR/FAN!
  const flipCurrentSpotlightCard = () => {
    if (stageRef.current !== 'ONE_BY_ONE' || currentCardFlipped) return;
    const idx = activeCardIdx;
    const item = cards[idx];
    const plan = cardPlans[idx];
    if (!item || !plan) return;

    // If user clicks again mid-riser, snap straight to the reveal cleanly!
    if (chargingPhaseRef.current !== 'IDLE') {
      commitCardFlipNow(idx, plan.isFakeOutUpgrade);
      return;
    }

    if (plan.riserDurationMs <= 0) {
      // Fast, agile N / R / SR reveal
      commitCardFlipNow(idx, false);
      return;
    }

    // Grand Spectacle UR / SHR / FAN Reveal with Progressive Tension Riser + Optional Surprise Fake-Out!
    setChargingPhase('RISING');
    const riserTarget: 'UR' | 'SHR' | 'FAN' =
      item.card.rarity === 'FAN' ? 'FAN' : item.card.rarity === 'SHR' ? 'SHR' : 'UR';

    if (item.card.rarity === 'SHR' || item.card.rarity === 'FAN') {
      const spec = item.card.rarity === 'FAN' ? FAN_CEREMONY_SPEC : SHR_CEREMONY_SPEC;
      setUltraCeremonyState({
        spec,
        card: item.card,
        actIndex: 0,
        cardIdx: idx,
        wasFakeOut: plan.isFakeOutUpgrade,
      });
      if (item.card.rarity === 'FAN') {
        soundEngine.playFanMultiverseCeremony();
      } else {
        soundEngine.playShrDimensionCeremony();
      }
      stage3dRef.current?.triggerTensionCharge(plan.initialAuraRarity);

      // Schedule Act 2, Act 3, Act 4 transitions
      spec.acts.forEach((act, actIdx) => {
        if (actIdx === 0) return;
        schedule(() => {
          if (stageRef.current !== 'ONE_BY_ONE') return;
          setUltraCeremonyState((prev) =>
            prev ? { ...prev, actIndex: actIdx as 0 | 1 | 2 | 3 } : null
          );
          setShakeCount((s) => s + 1);
          if (actIdx === 2) {
            setChargingPhase('FAKEOUT_BREAK');
            setDisplayedAuraRarity(item.card.rarity);
            stage3dRef.current?.triggerFakeOutFracture(riserTarget);
          }
        }, act.startMs);
      });

      schedule(() => {
        if (stageRef.current !== 'ONE_BY_ONE') return;
        commitCardFlipNow(idx, plan.isFakeOutUpgrade);
      }, spec.totalDurationMs);
      return;
    }

    soundEngine.playPackTensionRiser(riserTarget, plan.isFakeOutUpgrade);
    stage3dRef.current?.triggerTensionCharge(plan.initialAuraRarity);

    if (plan.isFakeOutUpgrade) {
      // Mid-charge: SHATTER lower aura and transform into UR / SHR!
      const breakMs = Math.round(plan.riserDurationMs * 0.56);
      schedule(() => {
        if (stageRef.current !== 'ONE_BY_ONE') return;
        setChargingPhase('FAKEOUT_BREAK');
        setDisplayedAuraRarity(item.card.rarity);
        setShakeCount((s) => s + 1);
        soundEngine.playPackFakeOutUpgrade(riserTarget);
        stage3dRef.current?.triggerFakeOutFracture(riserTarget);
      }, breakMs);
    }

    schedule(() => {
      if (stageRef.current !== 'ONE_BY_ONE') return;
      commitCardFlipNow(idx, plan.isFakeOutUpgrade);
    }, plan.riserDurationMs);
  };

  // Advance to the next card or Summary view
  const advanceToNextCard = () => {
    if (stageRef.current !== 'ONE_BY_ONE') return;
    if (!currentCardFlipped) {
      flipCurrentSpotlightCard();
      return;
    }
    clearTimers();
    setActiveVfxBanner(null);
    setJackpotBurst(null);
    if (activeCardIdx + 1 < cards.length) {
      prepareCardSpotlight(activeCardIdx + 1);
    } else {
      stage3dRef.current?.clearEmergingHologram();
      stage3dRef.current?.calmForSummary();
      stage3dRef.current?.setRarityTheme(highestRarity);
      soundEngine.stopActivePackSounds();
      soundEngine.playCardSlide(1.08);
      setStage('SUMMARY');
    }
  };

  // Fast-forward shortcut straight to all 5 cards in Summary
  const revealAllSummaryNow = () => {
    clearTimers();
    setChargingPhase('IDLE');
    setRevealedIndices(cards.map((_, i) => i));
    setCurrentCardFlipped(true);
    setActiveVfxBanner(null);
    setJackpotBurst(null);
    stage3dRef.current?.clearEmergingHologram();
    stage3dRef.current?.calmForSummary();
    stage3dRef.current?.setRarityTheme(highestRarity);
    soundEngine.playPackReveal(highestRarity, 2);
    setStage('SUMMARY');
  };

  // Keyboard support (Space / Enter / ArrowRight)
  useEffect(() => {
    if (stage !== 'ONE_BY_ONE') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (!currentCardFlipped) flipCurrentSpotlightCard();
        else advanceToNextCard();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handlePackHoverMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingZip || stage !== 'SEALED') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 20, ry: nx * 24 });
  };

  const coverCard = getCard(pack.coverCardId);
  const currentItem = cards[activeCardIdx] ?? cards[0];
  const currentPlan = cardPlans[activeCardIdx] ?? cardPlans[0];
  const currentTheme = getRarityTheme(currentItem.card.rarity);
  const displayedAuraTheme = getRarityTheme(displayedAuraRarity);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 bg-[#04060d] flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Dedicated Real-Time Three.js WebGL 3D Booster Portal, Rays, Lightning, Shards & UR/SHR Monster Hologram Stage */}
      <div
        ref={stage3dMountRef}
        data-testid="pack-3d-stage"
        className="pointer-events-none fixed inset-0 z-10"
        aria-hidden="true"
      />

      {/* Screen-Shake Wrapper */}
      <motion.div
        animate={
          shakeCount > 0
            ? {
                x: shakeCount % 2 === 0 ? [0, -10, 10, -7, 6, -3, 0] : [0, 10, -10, 7, -6, 3, 0],
                y: shakeCount % 2 === 0 ? [0, 6, -7, 5, -3, 0] : [0, -6, 7, -5, 3, 0],
              }
            : { x: 0, y: 0 }
        }
        transition={{ duration: 0.36, ease: 'easeOut' }}
        className="relative z-40 flex-1 flex flex-col justify-between p-5 sm:p-8 max-w-[1440px] w-full mx-auto"
      >
        {/* Top Cinema HUD Bar */}
        <header className="flex items-center justify-between gap-4">
          <div className="px-3.5 py-2 rounded-xl bg-slate-950/85 border border-cyan-400/25 shadow-lg">
            <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-[0.22em] text-amber-300">
              <Zap className="w-4 h-4 text-cyan-300" />
              {stage === 'SEALED'
                ? 'ÉTAPE 1 · DÉZIPPEZ LE BOOSTER'
                : stage === 'BURSTING'
                  ? 'OUVERTURE PORTAIL 3D !'
                  : stage === 'ONE_BY_ONE'
                    ? `ÉTAPE 2 · CARTE ${activeCardIdx + 1} / ${cards.length}`
                    : 'RÉCAPITULATIF DU BOOSTER (5 CARTES)'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5">
              {pack.name}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {stage === 'ONE_BY_ONE' && (
              <span
                data-testid="booster-card-counter"
                className="px-3 py-1 rounded-lg bg-slate-950/90 border border-cyan-400/70 font-mono-num text-xs font-black text-cyan-200"
              >
                Carte {activeCardIdx + 1} / {cards.length}
              </span>
            )}
            {triggeredPity && (
              <span className="px-3 py-1 rounded-lg bg-amber-950/90 border border-amber-400 text-xs font-display font-bold text-amber-200">
                PITY UR/SHR ACTIF !
              </span>
            )}
            <motion.button
              type="button"
              whileHover={{ scale: 1.08, rotate: 90 }}
              whileTap={{ scale: 0.92 }}
              onClick={onClose}
              aria-label="Fermer la cérémonie d'ouverture"
              className="p-2.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </motion.button>
          </div>
        </header>

        {/* CENTER STAGE */}
        <div className="relative flex-1 flex flex-col items-center justify-center my-2">
          {/* Dynamic Rarity / Fake-Out Surprise Banner Callout */}
          <AnimatePresence>
            {stage === 'ONE_BY_ONE' && chargingPhase === 'FAKEOUT_BREAK' && (
              <motion.div
                key="fakeout-banner"
                initial={{ opacity: 0, scale: 0.65, y: -14 }}
                animate={{ opacity: 1, scale: 1.08, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.22 }}
                className="mb-3 px-6 py-1.5 rounded-xl bg-slate-950/95 border-2 border-fuchsia-400 text-center shadow-[0_0_36px_rgba(232,121,249,0.75)]"
              >
                <div className="font-display text-sm sm:text-base font-black tracking-[0.22em] text-amber-300">
                  ⚡ SURCHARGE ! TRANSFORMATION {currentItem.card.rarity} ! ⚡
                </div>
              </motion.div>
            )}
            {activeVfxBanner && stage === 'ONE_BY_ONE' && currentCardFlipped && (
              <motion.div
                key={activeVfxBanner.key}
                initial={{ opacity: 0, y: -26, scale: 0.72 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="mb-3 px-6 py-1.5 rounded-xl bg-slate-950/95 border border-amber-400/75 text-center shadow-[0_0_32px_rgba(250,204,21,0.38)]"
              >
                <div
                  className={`font-display text-sm sm:text-base font-black tracking-[0.2em] ${getRarityTheme(activeVfxBanner.rarity).textClass}`}
                >
                  ★ {getRarityTheme(activeVfxBanner.rarity).label} ★
                  {activeVfxBanner.wasFakeOut ? ' (UPGRADE SURPRISE !)' : ''}
                </div>
                <div className="text-xs font-display font-bold text-white">
                  {activeVfxBanner.cardName}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* =============================================================== */}
          {/* STAGE 1 & 2: BOOSTER DROP-IN + INTERACTIVE ZIPPER + 3D BREACH   */}
          {/* =============================================================== */}
          {stage === 'SEALED' || stage === 'BURSTING' ? (
            <div className="relative flex flex-col items-center justify-center gap-6 w-full">
              {/* Intense Energy Slit Light Leak when Unzipping */}
              {zipProgress > 4 && stage === 'SEALED' && (
                <div
                  className="pointer-events-none absolute top-[calc(50%-190px)] h-16 rounded-full"
                  style={{
                    width: `${110 + zipProgress * 3.1}px`,
                    background: `radial-gradient(ellipse at center, #ffffff 0%, ${highestTheme.primary}cc 38%, transparent 74%)`,
                    opacity: 0.45 + zipProgress * 0.0055,
                  }}
                />
              )}

              {/* 3D Interactive Tilting Booster Pack */}
              <div
                style={{ perspective: '1100px' }}
                onPointerMove={handlePackHoverMove}
                onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
                className="relative z-10"
              >
                <motion.div
                  initial={{ y: -90, scale: 0.88, rotateZ: -4, opacity: 0 }}
                  animate={
                    stage === 'BURSTING'
                      ? { y: 0, scale: 1.1, rotateX: 0, rotateY: 0, rotateZ: 0, opacity: 1 }
                      : {
                          y: 0,
                          scale: 1 + zipProgress * 0.0014,
                          rotateX: tilt.rx,
                          rotateY: tilt.ry,
                          rotateZ: draggingZip
                            ? Math.sin(zipProgress * 0.8) * (1.2 + zipProgress * 0.035)
                            : 0,
                          opacity: 1,
                        }
                  }
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`relative w-[290px] sm:w-[310px] h-[430px] flex flex-col ${
                    stage === 'SEALED' && !draggingZip ? 'animate-levitate' : ''
                  }`}
                >
                  {/* TOP METALLIC FOIL CAP + INTERACTIVE ZIPPER TRACK */}
                  <motion.div
                    animate={
                      stage === 'BURSTING'
                        ? { y: -210, x: 140, rotate: 38, opacity: 0, scale: 0.85 }
                        : {
                            y: -zipProgress * 0.14,
                            rotate: zipProgress * 0.07,
                            opacity: 1,
                          }
                    }
                    transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1] }}
                    className="relative rounded-t-xl border-x-2 border-t-2 overflow-visible shadow-2xl"
                    style={{
                      borderColor: pack.accentHex,
                      background: `linear-gradient(180deg, #1b2438 0%, ${pack.accentHex}44 100%)`,
                    }}
                  >
                    <div className="booster-crimp-top h-4 w-full border-b border-white/15 rounded-t-lg" />

                    <div
                      ref={zipTrackRef}
                      onPointerDown={handleZipPointerDown}
                      onPointerMove={handleZipPointerMove}
                      onPointerUp={handleZipPointerUp}
                      role="slider"
                      aria-label="Glissez pour dézipper le booster"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(zipProgress)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          handleAutoUnzip();
                        }
                      }}
                      className="relative h-14 px-3 flex items-center cursor-ew-resize touch-none"
                    >
                      <div className="relative w-full h-3.5 rounded-full bg-[#090d18] border border-amber-400/50 overflow-hidden shadow-inner">
                        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,rgba(250,204,21,0.45)_0px,rgba(250,204,21,0.45)_3px,transparent_3px,transparent_7px)]" />
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-amber-300 via-white to-cyan-300 shadow-[0_0_24px_#ffffff]"
                          style={{ width: `${zipProgress}%` }}
                        />
                      </div>

                      <div
                        className="absolute top-1/2 -translate-y-1/2 z-20 flex items-center pointer-events-none"
                        style={{ left: `calc(${Math.min(92, Math.max(4, zipProgress))}% - 18px)` }}
                      >
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-700 border-2 border-white shadow-[0_0_26px_rgba(250,204,21,0.95)] flex items-center justify-center text-slate-950">
                          <Scissors className="w-5 h-5" />
                        </div>
                      </div>

                      {zipProgress < 18 && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-end pr-4">
                          <span className="font-display text-[11px] font-black tracking-wider text-amber-100 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                            DÉZIPPEZ VERS LA DROITE →
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>

                  {/* Glowing Crack Line Between Cap & Pack Body */}
                  <div
                    className="h-[3px] w-full transition-all"
                    style={{
                      background:
                        zipProgress > 0
                          ? `linear-gradient(90deg, #ffffff ${zipProgress}%, ${highestTheme.primary} ${Math.min(100, zipProgress + 12)}%, transparent 100%)`
                          : 'rgba(250,204,21,0.35)',
                      boxShadow: zipProgress > 5 ? `0 0 22px ${highestTheme.primary}` : 'none',
                    }}
                  />

                  {/* BOTTOM METALLIC BOOSTER SACHET BODY */}
                  <motion.div
                    animate={
                      stage === 'BURSTING'
                        ? { y: 90, scale: 0.78, opacity: 0, filter: 'brightness(2.8)' }
                        : { y: 0, scale: 1, opacity: 1, filter: 'brightness(1)' }
                    }
                    transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
                    className="relative flex-1 rounded-b-xl border-x-2 border-b-2 p-5 flex flex-col items-center justify-between overflow-hidden foil-shr"
                    style={{
                      borderColor: pack.accentHex,
                      boxShadow: highestTheme.glow,
                      background: `linear-gradient(155deg, ${pack.accentHex}66 0%, #090e1d 55%, #1c1205 100%)`,
                    }}
                  >
                    <div className="relative z-10 w-full flex items-center justify-between text-[10px] font-display font-bold tracking-widest text-amber-200">
                      <span>YU-GI-OH!</span>
                      <span>5 CARTES HOLO</span>
                    </div>

                    <div className="relative z-10 w-48 h-48 rounded-lg overflow-hidden border-2 border-amber-300 shadow-[0_0_30px_rgba(250,204,21,0.5)]">
                      <CardArtwork card={coverCard} className="w-full h-full" />
                    </div>

                    <div className="relative z-10 text-center">
                      <div className="font-display text-base font-black text-white tracking-wide">
                        {pack.name}
                      </div>
                      <div className={`text-[11px] font-display font-bold mt-1 ${highestTheme.textClass}`}>
                        ★ {highestTheme.sublabel} ★
                      </div>
                    </div>
                    <div className="booster-foil-crease pointer-events-none absolute inset-0" />
                    <div className="booster-crimp-bottom pointer-events-none absolute bottom-0 inset-x-0 h-3 border-t border-white/15" />
                  </motion.div>
                </motion.div>
              </div>

              {/* Quick Auto-Unzip Button */}
              {stage === 'SEALED' && (
                <div className="relative z-10 flex flex-col items-center gap-2">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleAutoUnzip}
                    className="btn-holo-sheen px-7 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-display text-sm font-black flex items-center gap-2 cursor-pointer shadow-[0_0_30px_rgba(250,204,21,0.5)]"
                  >
                    <Scissors className="w-4 h-4" />
                    Dézipper le Booster Maintenant
                  </motion.button>
                  <span className="text-xs text-slate-300 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                    Faites glisser la fermeture éclair dorée ou cliquez pour ouvrir
                  </span>
                </div>
              )}
            </div>
          ) : stage === 'ONE_BY_ONE' ? (
            /* =============================================================== */
            /* STAGE 3: ONE-BY-ONE CENTERPIECE CARD REVEAL + 3D HOLOGRAM STAGE */
            /* =============================================================== */
            <div className="relative z-10 w-full flex flex-col items-center justify-center gap-4">
              <AnimatePresence mode="popLayout">
                <motion.div
                  key={`spotlight_${activeCardIdx}`}
                  initial={{ opacity: 0, y: 36, scale: 0.86, rotateZ: -2 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotateZ: 0 }}
                  exit={{ opacity: 0, x: -72, scale: 0.9, transition: { duration: 0.1, ease: 'easeIn' } }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={`relative z-10 flex flex-col items-center gap-3 transition-transform duration-200 ${
                    currentCardFlipped && currentPlan.spawns3DHologram ? 'md:-translate-x-28' : ''
                  }`}
                >
                  {/* Large 3D Flip Spotlight Card with Celestial Pillar, Fissures, Jackpot Climax & 3D Levitation */}
                  <motion.div
                    animate={
                      chargingPhase === 'RISING'
                        ? {
                            scale: [1, 1.06, 1.03, 1.1],
                            y: [0, -8, -4, -12],
                            x: [0, -5, 5, -6, 6, 0],
                            rotateZ: [-1.8, 1.8, -2.8, 2.8, 0],
                          }
                        : chargingPhase === 'FAKEOUT_BREAK'
                          ? {
                              scale: [1.1, 1.24, 1.06],
                              y: [-10, -16, -6],
                              x: [-10, 10, -7, 7, 0],
                            }
                          : currentCardFlipped &&
                              (currentItem.card.rarity === 'SR' ||
                                currentItem.card.rarity === 'UR' ||
                                currentItem.card.rarity === 'SHR' ||
                                currentItem.card.rarity === 'FAN')
                            ? {
                                scale: 1.04,
                                y: [0, -9, 0],
                                rotateY: [-4, 4, -4],
                                x: 0,
                                rotateZ: 0,
                              }
                            : { scale: 1, y: 0, x: 0, rotateZ: 0, rotateY: 0 }
                    }
                    transition={
                      currentCardFlipped &&
                      (currentItem.card.rarity === 'SR' ||
                        currentItem.card.rarity === 'UR' ||
                        currentItem.card.rarity === 'SHR' ||
                        currentItem.card.rarity === 'FAN')
                        ? {
                            y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                            rotateY: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
                            scale: { duration: 0.25 },
                          }
                        : { duration: chargingPhase === 'RISING' ? 0.55 : 0.24 }
                    }
                    style={{ perspective: '1000px' }}
                    className="w-[238px] h-[346px] relative"
                  >
                    {/* Pre-Flip Celestial Vertical Light Beam & Aura Fracture Lines on RISING / FAKEOUT_BREAK */}
                    {(chargingPhase === 'RISING' || chargingPhase === 'FAKEOUT_BREAK') && (
                      <>
                        <motion.div
                          initial={{ opacity: 0, scaleX: 0.2 }}
                          animate={{
                            opacity: chargingPhase === 'FAKEOUT_BREAK' ? [0.6, 1, 0.7] : [0.25, 0.85, 0.55],
                            scaleX: chargingPhase === 'FAKEOUT_BREAK' ? [0.6, 2.1, 1.4] : [0.3, 1.15, 0.85],
                          }}
                          transition={{ duration: 0.5, ease: 'easeOut' }}
                          className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-44 -bottom-44 w-48 -z-10"
                          style={{
                            background: `linear-gradient(90deg, transparent 0%, ${displayedAuraTheme.primary}66 32%, #ffffffcc 50%, ${displayedAuraTheme.secondary}66 68%, transparent 100%)`,
                          }}
                        />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.65 }}
                          animate={{ opacity: [0.4, 1, 0.6], scale: [0.8, 1.32, 1.12], rotate: [0, 35, 70] }}
                          transition={{ duration: 0.55, ease: 'easeOut' }}
                          className="pointer-events-none absolute -inset-12 rounded-full border-2 border-dashed -z-10"
                          style={{ borderColor: displayedAuraTheme.primary }}
                        />
                      </>
                    )}

                    {/* Revealed High-Rarity (SR / UR / SHR / FAN) Spinning Prismatic Halo + Impact Shockwave + 20 Radiating Spark Shards */}
                    {currentCardFlipped &&
                      (currentItem.card.rarity === 'SR' ||
                        currentItem.card.rarity === 'UR' ||
                        currentItem.card.rarity === 'SHR' ||
                        currentItem.card.rarity === 'FAN') && (
                        <>
                          {/* Continuous Rotating Prismatic Conic Halo Behind Revealed Good Card */}
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                            className="pointer-events-none absolute -inset-12 rounded-full -z-10 opacity-70"
                            style={{
                              background: `conic-gradient(from 0deg, transparent 0deg, ${currentTheme.primary}88 45deg, transparent 90deg, ${currentTheme.secondary}88 180deg, transparent 225deg, #ffffff66 290deg, transparent 360deg)`,
                              maskImage: 'radial-gradient(circle, transparent 42%, black 62%, transparent 74%)',
                              WebkitMaskImage: 'radial-gradient(circle, transparent 42%, black 62%, transparent 74%)',
                            }}
                          />
                          {/* One-Shot Jackpot Impact Climax: Dual Expanding Shockwave Rings + Radiating Flash + 20 Prismatic Spark Shards */}
                          {jackpotBurst && (
                            <div key={jackpotBurst.key} className="pointer-events-none absolute inset-0 -z-10">
                              {/* Radial Climax Flash */}
                              <motion.div
                                initial={{ opacity: currentItem.card.rarity === 'SR' ? 0.55 : 0.92, scale: 0.5 }}
                                animate={{ opacity: 0, scale: currentItem.card.rarity === 'SR' ? 2.4 : 3.6 }}
                                transition={{ duration: currentItem.card.rarity === 'SR' ? 0.42 : 0.68, ease: 'easeOut' }}
                                className="absolute -inset-24 rounded-full"
                                style={{
                                  background: `radial-gradient(circle, #ffffff 0%, ${currentTheme.primary}cc 35%, ${currentTheme.secondary}55 62%, transparent 78%)`,
                                }}
                              />
                              {/* Expanding Shockwave Ring 1 */}
                              <motion.div
                                initial={{ opacity: 0.95, scale: 0.55 }}
                                animate={{ opacity: 0, scale: 2.35 }}
                                transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
                                className="absolute -inset-10 rounded-full border-4"
                                style={{ borderColor: currentTheme.primary }}
                              />
                              {/* Expanding Shockwave Ring 2 */}
                              <motion.div
                                initial={{ opacity: 0.85, scale: 0.45 }}
                                animate={{ opacity: 0, scale: 2.95 }}
                                transition={{ duration: 0.72, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                                className="absolute -inset-10 rounded-full border-2"
                                style={{ borderColor: currentTheme.secondary }}
                              />
                              {/* 20 Radiating Prismatic Sparkle / Diamond Shards */}
                              {Array.from({ length: currentItem.card.rarity === 'SR' ? 12 : 20 }).map((_, sIdx, arr) => {
                                const angle = (sIdx / arr.length) * Math.PI * 2;
                                const dist = (currentItem.card.rarity === 'SR' ? 145 : 225) + (sIdx % 3) * 38;
                                const tx = Math.cos(angle) * dist;
                                const ty = Math.sin(angle) * dist;
                                return (
                                  <motion.div
                                    key={sIdx}
                                    initial={{ opacity: 1, x: 0, y: 0, scale: 1.2, rotate: 0 }}
                                    animate={{ opacity: 0, x: tx, y: ty, scale: 0.2, rotate: sIdx % 2 === 0 ? 180 : -180 }}
                                    transition={{
                                      duration: 0.62 + (sIdx % 4) * 0.1,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    className="absolute left-1/2 top-1/2 w-2.5 h-2.5 -ml-1 -mt-1 rotate-45"
                                    style={{
                                      backgroundColor:
                                        sIdx % 3 === 0
                                          ? '#ffffff'
                                          : sIdx % 2 === 0
                                            ? currentTheme.primary
                                            : currentTheme.secondary,
                                      boxShadow: `0 0 12px ${currentTheme.primary}`,
                                    }}
                                  />
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}

                    <div
                      className="pointer-events-none absolute -inset-2.5 rounded-xl transition-all duration-200"
                      style={{
                        boxShadow: displayedAuraTheme.glow,
                        border: `2px solid ${displayedAuraTheme.primary}`,
                      }}
                    />
                    <motion.div
                      key={currentCardFlipped ? `front_${activeCardIdx}` : `back_${activeCardIdx}`}
                      initial={{ rotateY: currentCardFlipped ? -90 : 0, scale: 0.92 }}
                      animate={{ rotateY: 0, scale: 1 }}
                      transition={{
                        duration: currentPlan.flipDurationMs / 1000,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="relative w-full h-full"
                    >
                      {!currentCardFlipped ? (
                        <CardVisual
                          card={currentItem.card}
                          faceDown
                          sleeve={sleeve}
                          size="lg"
                          playable
                          ariaLabel={`Retourner la carte ${activeCardIdx + 1} sur ${cards.length}`}
                          onClick={flipCurrentSpotlightCard}
                        />
                      ) : (
                        <CardVisual
                          card={currentItem.card}
                          faceDown={false}
                          size="lg"
                          selected={
                            currentItem.card.rarity === 'UR' ||
                            currentItem.card.rarity === 'SHR' ||
                            currentItem.card.rarity === 'FAN'
                          }
                          ariaLabel={`${currentItem.card.name} — cliquez pour passer à la carte suivante`}
                          onClick={advanceToNextCard}
                        />
                      )}
                    </motion.div>
                  </motion.div>

                  {/* Card Status Bar */}
                  <div className="h-7 flex items-center justify-center">
                    {currentCardFlipped ? (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-2.5 px-4 py-1 rounded-lg bg-slate-950/95 border border-amber-400/50 font-display text-xs font-black"
                      >
                        <span className={currentTheme.textClass}>{currentItem.card.rarity}</span>
                        <span className="text-white">{currentItem.card.name}</span>
                        {currentItem.card.isFanCard && currentItem.card.fanCreator && (
                          <span className="text-emerald-300 text-[10px] font-bold">
                            Par {currentItem.card.fanCreator}
                          </span>
                        )}
                        {currentPlan.spawns3DHologram && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 text-[10px]">
                            HOLOGRAMME 3D
                          </span>
                        )}
                        {currentItem.isNew ? (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 text-[10px]">
                            NOUVELLE
                          </span>
                        ) : currentItem.convertedToDust > 0 ? (
                          <span className="font-mono-num text-[11px] text-emerald-300">
                            +{currentItem.convertedToDust} Éclats
                          </span>
                        ) : null}
                      </motion.div>
                    ) : chargingPhase !== 'IDLE' ? (
                      <span className="px-4 py-1 rounded-lg bg-slate-950/95 border border-amber-400 text-xs font-display font-black text-amber-200">
                        {chargingPhase === 'FAKEOUT_BREAK'
                          ? '⚡ AURA BRISÉE ! RÉVÉLATION IMMINENTE !'
                          : 'Surcharge d’énergie Solid-Vision…'}
                      </span>
                    ) : (
                      <span className="px-4 py-1 rounded-lg bg-slate-950/90 border border-amber-400/50 text-xs font-display font-bold text-amber-200">
                        Cliquez sur la carte ou appuyez sur Espace pour la retourner !
                      </span>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Bottom 5-Slot Revealed Mini-Tray */}
              <div className="relative z-10 flex items-center justify-center gap-2.5 mt-1">
                {cards.map((res, idx) => {
                  const isDone = revealedIndices.includes(idx);
                  const isCurrent = idx === activeCardIdx;
                  const slotTheme = getRarityTheme(res.card.rarity);
                  return (
                    <div
                      key={`tray_${idx}`}
                      className={`w-[54px] h-[74px] rounded border flex items-center justify-center overflow-hidden transition-all ${
                        isCurrent
                          ? 'border-2 border-amber-300 scale-110 shadow-[0_0_16px_rgba(250,204,21,0.6)] bg-amber-950/80'
                          : isDone
                            ? 'border-cyan-400/70 bg-slate-900/95'
                            : 'border-slate-700/80 bg-slate-950/85 opacity-75'
                      }`}
                    >
                      {isDone ? (
                        <div className="relative w-full h-full">
                          <CardArtwork card={res.card} className="w-full h-full" />
                          <span
                            className={`absolute bottom-0 inset-x-0 bg-black/85 text-center font-display text-[8px] font-black ${slotTheme.textClass}`}
                          >
                            {res.card.rarity}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono-num text-xs font-bold text-slate-400">
                          {idx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* =============================================================== */
            /* STAGE 4: 5-CARD FINAL SUMMARY SHOWCASE */
            /* =============================================================== */
            <div className="relative z-10 w-full flex flex-col items-center gap-6">
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-5 sm:gap-6 py-4">
                {cards.map((res, idx) => {
                  const theme = getRarityTheme(res.card.rarity);
                  const isHighRarity =
                    res.card.rarity === 'SR' ||
                    res.card.rarity === 'UR' ||
                    res.card.rarity === 'SHR' ||
                    res.card.rarity === 'FAN';

                  return (
                    <motion.div
                      key={`${pack.id}_summary_${idx}`}
                      initial={{ opacity: 0, y: 18, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: idx * 0.03, duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      whileHover={{ y: -12, scale: 1.07 }}
                      className="relative flex flex-col items-center gap-2"
                    >
                      {isHighRarity && (
                        <div
                          className="pointer-events-none absolute -inset-1.5 rounded-lg"
                          style={{ boxShadow: theme.glow }}
                        />
                      )}
                      <CardVisual
                        card={res.card}
                        faceDown={false}
                        size="md"
                        selected={
                          res.card.rarity === 'UR' ||
                          res.card.rarity === 'SHR' ||
                          res.card.rarity === 'FAN'
                        }
                        ariaLabel={`Inspecter ${res.card.name}`}
                        onMouseEnter={() => setHoveredCard(res.card)}
                        onMouseLeave={() => setHoveredCard(null)}
                        onClick={() => {
                          soundEngine.playMechanicalClick(1.1);
                          setInspectedCard(res);
                        }}
                      />
                      <div className="flex items-center gap-1.5 font-display text-xs font-black">
                        <span className={theme.textClass} data-testid={`summary-rarity-${idx}`}>
                          {res.card.rarity}
                        </span>
                        {res.card.isFanCard && res.card.fanCreator && (
                          <span className="text-[9.5px] text-emerald-300 font-bold">
                            {res.card.fanCreator}
                          </span>
                        )}
                        {res.isNew ? (
                          <span className="text-[10px] text-cyan-300">NOUVELLE</span>
                        ) : res.convertedToDust > 0 ? (
                          <span className="font-mono-num text-[10px] text-emerald-300">
                            +{res.convertedToDust} Éclats
                          </span>
                        ) : null}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              {!inspectedCard && <CardHoverPreview card={hoveredCard} side="left" />}
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <footer className="relative z-10 flex flex-wrap items-center justify-center gap-3.5 pb-2">
          {stage === 'ONE_BY_ONE' && (
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={currentCardFlipped ? advanceToNextCard : flipCurrentSpotlightCard}
                className="btn-holo-sheen px-8 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-display text-sm font-black flex items-center gap-2 cursor-pointer shadow-[0_0_28px_rgba(250,204,21,0.5)]"
              >
                {!currentCardFlipped ? (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Retourner la carte ({activeCardIdx + 1}/{cards.length})
                  </>
                ) : activeCardIdx + 1 < cards.length ? (
                  <>
                    Carte suivante ({activeCardIdx + 2}/{cards.length})
                    <ChevronRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    Voir le récapitulatif (5 cartes)
                    <ChevronRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
              <button
                type="button"
                onClick={revealAllSummaryNow}
                className="px-4 py-3 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-300 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5 text-cyan-300" />
                Tout révéler
              </button>
            </>
          )}

          {stage === 'SUMMARY' && (
            <>
              {canReopen && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={onReopen}
                  className="btn-holo-sheen px-7 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-display text-sm font-black flex items-center gap-2 cursor-pointer shadow-[0_0_26px_rgba(250,204,21,0.45)]"
                >
                  <Coins className="w-4 h-4" />
                  Ouvrir un autre Booster ({pack.costGems} Gemmes)
                </motion.button>
              )}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={onClose}
                className="px-7 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-black cursor-pointer shadow-lg"
              >
                Ajouter à la Collection
              </motion.button>
            </>
          )}
        </footer>
      </motion.div>

      {/* 4-ACT MONUMENTAL CEREMONY OVERLAY FOR SECRET HOLO RARE (SHR ~6.5s) & FANCARD (FAN ~7.5s) */}
      <AnimatePresence>
        {ultraCeremonyState && (
          <motion.div
            key={`ultra_ceremony_${ultraCeremonyState.card.id}`}
            data-testid="ultra-rare-ceremony-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="fixed inset-0 z-[65] flex flex-col items-center justify-between p-6 sm:p-10 overflow-hidden"
            style={{
              background:
                ultraCeremonyState.spec.rarity === 'FAN'
                  ? 'radial-gradient(circle at 50% 50%, rgba(6, 78, 59, 0.88) 0%, rgba(2, 6, 23, 0.96) 72%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(74, 4, 78, 0.88) 0%, rgba(3, 7, 18, 0.97) 72%)',
            }}
          >
            {/* Top Act Progress Indicator & Skip Button */}
            <div className="relative z-20 w-full max-w-4xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {ultraCeremonyState.spec.acts.map((act, idx) => {
                  const isActive = idx === ultraCeremonyState.actIndex;
                  const isPast = idx < ultraCeremonyState.actIndex;
                  return (
                    <div
                      key={act.actNumber}
                      className={`px-3 py-1.5 rounded-lg border font-display text-[10px] font-black tracking-widest transition-all ${
                        isActive
                          ? ultraCeremonyState.spec.rarity === 'FAN'
                            ? 'bg-emerald-500/25 border-emerald-300 text-emerald-200 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.65)]'
                            : 'bg-fuchsia-500/25 border-fuchsia-300 text-fuchsia-200 scale-105 shadow-[0_0_20px_rgba(232,121,249,0.65)]'
                          : isPast
                            ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                            : 'bg-slate-950/70 border-slate-800 text-slate-500'
                      }`}
                    >
                      ACTE {act.actNumber}/4
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="skip-ultra-ceremony-btn"
                onClick={() =>
                  commitCardFlipNow(ultraCeremonyState.cardIdx, ultraCeremonyState.wasFakeOut)
                }
                className="px-4 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-amber-400/70 text-amber-200 font-display text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <FastForward className="w-4 h-4 text-cyan-300" />
                Passer l’animation ▸
              </button>
            </div>

            {/* Central 4-Act Bespoke SVG Choreography */}
            <div className="relative z-10 flex-1 w-full flex flex-col items-center justify-center">
              {ultraCeremonyState.spec.rarity === 'SHR' ? (
                /* ========================================================= */
                /* SHR CEREMONY: LA BRISURE DU SCEAU DIMENSIONNEL (~6.5s)    */
                /* ========================================================= */
                <div className="relative w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] flex items-center justify-center">
                  {/* Rotating Horus Solar Eclipse & 7 Millennium Relics Ring */}
                  <motion.svg
                    viewBox="0 0 400 400"
                    className="w-full h-full"
                    animate={{
                      rotate: ultraCeremonyState.actIndex >= 1 ? 360 : 90,
                      scale:
                        ultraCeremonyState.actIndex === 2
                          ? [1, 1.24, 0.94, 1.12]
                          : ultraCeremonyState.actIndex === 3
                            ? 1.18
                            : 1,
                    }}
                    transition={{
                      rotate: { duration: 10, repeat: Infinity, ease: 'linear' },
                      scale: { duration: 0.65, ease: 'easeOut' },
                    }}
                  >
                    <defs>
                      <radialGradient id="shr_eclipse_glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
                        <stop offset="45%" stopColor="#e879f9" stopOpacity="0.65" />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="200" cy="200" r="185" fill="url(#shr_eclipse_glow)" />
                    <circle
                      cx="200"
                      cy="200"
                      r="165"
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="2.5"
                      strokeDasharray="10 6"
                    />
                    <circle
                      cx="200"
                      cy="200"
                      r="134"
                      fill="none"
                      stroke="#e879f9"
                      strokeWidth="3"
                      strokeDasharray="18 8"
                    />
                    <polygon
                      points="200,28 352,292 48,292"
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2.5"
                    />
                    <polygon
                      points="200,372 352,108 48,108"
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="2.5"
                    />

                    {/* Act 2+: 7 Millennium Relics Nodes Orbiting */}
                    {ultraCeremonyState.actIndex >= 1 &&
                      Array.from({ length: 7 }).map((_, rIdx) => {
                        const angle = (rIdx / 7) * Math.PI * 2 - Math.PI / 2;
                        const cx = 200 + Math.cos(angle) * 145;
                        const cy = 200 + Math.sin(angle) * 145;
                        return (
                          <g key={rIdx}>
                            <line
                              x1="200"
                              y1="200"
                              x2={cx}
                              y2={cy}
                              stroke="#fde047"
                              strokeWidth="2"
                              strokeOpacity="0.7"
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r="16"
                              fill="#090d18"
                              stroke="#facc15"
                              strokeWidth="3"
                            />
                            <polygon
                              points={`${cx},${cy - 9} ${cx + 8},${cy + 6} ${cx - 8},${cy + 6}`}
                              fill="#e879f9"
                            />
                          </g>
                        );
                      })}

                    {/* Act 3+: Dimensional Prismatic Fracture Lines */}
                    {ultraCeremonyState.actIndex >= 2 && (
                      <g stroke="#ffffff" strokeWidth="3.5">
                        <path d="M200,200 L65,55 M200,200 L345,75 M200,200 L360,265 M200,200 L195,380 M200,200 L42,240" />
                      </g>
                    )}

                    {/* Center Eye of Horus Core */}
                    <circle cx="200" cy="200" r="46" fill="#090d16" stroke="#fde047" strokeWidth="4" />
                    <ellipse cx="200" cy="200" rx="28" ry="15" fill="none" stroke="#22d3ee" strokeWidth="3" />
                    <circle cx="200" cy="200" r="9" fill="#e879f9" />
                  </motion.svg>

                  {/* Act 4: Starlight Epiphany Crown Burst */}
                  {ultraCeremonyState.actIndex >= 3 && (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: [0.8, 1.55, 1.25], opacity: [0.9, 1, 0.85] }}
                      transition={{ duration: 0.9 }}
                      className="pointer-events-none absolute inset-0 rounded-full border-4 border-fuchsia-300 shadow-[0_0_90px_rgba(232,121,249,0.95)]"
                    />
                  )}
                </div>
              ) : (
                /* ========================================================= */
                /* FAN CEREMONY: CONVERGENCE DE LA FORGE DU MULTIVERS (~7.5s)*/
                /* ========================================================= */
                <div className="relative w-[360px] h-[360px] sm:w-[460px] sm:h-[460px] flex items-center justify-center">
                  <motion.svg
                    viewBox="0 0 400 400"
                    className="w-full h-full"
                    animate={{
                      rotate: ultraCeremonyState.actIndex >= 1 ? -360 : -45,
                      scale:
                        ultraCeremonyState.actIndex === 2
                          ? [1, 1.2, 0.96, 1.15]
                          : ultraCeremonyState.actIndex === 3
                            ? 1.22
                            : 1,
                    }}
                    transition={{
                      rotate: { duration: 11, repeat: Infinity, ease: 'linear' },
                      scale: { duration: 0.7, ease: 'easeOut' },
                    }}
                  >
                    <defs>
                      <radialGradient id="fan_tesseract_glow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.95" />
                        <stop offset="50%" stopColor="#facc15" stopOpacity="0.6" />
                        <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="200" cy="200" r="185" fill="url(#fan_tesseract_glow)" />

                    {/* Outer 4D Tesseract Octagon & Hypercube Projections */}
                    <polygon
                      points="200,22 325,75 378,200 325,325 200,378 75,325 22,200 75,75"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="3"
                    />
                    <rect
                      x="82"
                      y="82"
                      width="236"
                      height="236"
                      fill="none"
                      stroke="#facc15"
                      strokeWidth="2.5"
                      strokeDasharray="12 6"
                    />
                    <rect
                      x="126"
                      y="126"
                      width="148"
                      height="148"
                      fill="none"
                      stroke="#2dd4bf"
                      strokeWidth="3"
                      transform="rotate(45 200 200)"
                    />

                    {/* Act 2+: 4D Hypercube Vertex Bridges */}
                    {ultraCeremonyState.actIndex >= 1 && (
                      <g stroke="#fde047" strokeWidth="2.2" opacity="0.85">
                        <line x1="82" y1="82" x2="200" y2="22" />
                        <line x1="318" y1="82" x2="378" y2="200" />
                        <line x1="318" y1="318" x2="200" y2="378" />
                        <line x1="82" y1="318" x2="22" y2="200" />
                        <circle cx="200" cy="200" r="110" fill="none" stroke="#34d399" strokeWidth="2.5" />
                      </g>
                    )}

                    {/* Act 3+: Creator's Forge Laser Beams Converging on Core */}
                    {ultraCeremonyState.actIndex >= 2 && (
                      <g stroke="#ffffff" strokeWidth="3.5">
                        <line x1="20" y1="20" x2="200" y2="200" />
                        <line x1="380" y1="20" x2="200" y2="200" />
                        <line x1="380" y1="380" x2="200" y2="200" />
                        <line x1="20" y1="380" x2="200" y2="200" />
                      </g>
                    )}

                    {/* Center Multiverse Forge Emblem */}
                    <polygon
                      points="200,142 258,200 200,258 142,200"
                      fill="#042f2e"
                      stroke="#fde047"
                      strokeWidth="4"
                    />
                    <circle cx="200" cy="200" r="18" fill="#10b981" />
                  </motion.svg>

                  {ultraCeremonyState.actIndex >= 3 && (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: [0.85, 1.6, 1.28], opacity: [0.9, 1, 0.9] }}
                      transition={{ duration: 0.9 }}
                      className="pointer-events-none absolute inset-0 rounded-full border-4 border-emerald-300 shadow-[0_0_95px_rgba(16,185,129,0.95)]"
                    />
                  )}
                </div>
              )}

              {/* Current Act Banner Title & Subtitle */}
              <motion.div
                key={`act_banner_${ultraCeremonyState.actIndex}`}
                initial={{ opacity: 0, y: 18, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.28 }}
                className="mt-4 px-8 py-4 rounded-2xl bg-slate-950/90 border-2 border-amber-400/80 text-center max-w-xl shadow-[0_0_45px_rgba(250,204,21,0.45)]"
              >
                <div className="font-display text-xs font-black tracking-[0.28em] text-amber-300 uppercase">
                  {ultraCeremonyState.spec.rarity === 'FAN'
                    ? '★ CÉRÉMONIE RELIQUE DU MULTIVERS (FAN) ★'
                    : '★ CÉRÉMONIE SECRET HOLO RARE (SHR) ★'}
                </div>
                <div className="font-display text-xl sm:text-2xl font-black text-white mt-1">
                  {ultraCeremonyState.spec.acts[ultraCeremonyState.actIndex].title}
                </div>
                <div className="text-xs sm:text-sm text-cyan-200 font-semibold mt-1">
                  {ultraCeremonyState.spec.acts[ultraCeremonyState.actIndex].subtitle}
                </div>
                {ultraCeremonyState.card.fanCreator && (
                  <div className="mt-2 inline-block px-3 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-400/60 font-mono-num text-xs text-emerald-300">
                     Archive Créateur : {ultraCeremonyState.card.fanCreator}
                  </div>
                )}
              </motion.div>
            </div>

            {/* Bottom Hint */}
            <div className="relative z-20 text-xs font-display font-bold text-slate-300">
              Animation cinématique 4 actes ({ (ultraCeremonyState.spec.totalDurationMs / 1000).toFixed(1) }s) — Cliquez sur « Passer l’animation » à tout moment
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spotlight Full-Size Card Zoom Inspector */}
      <AnimatePresence>
        {inspectedCard && (
          <motion.div
            key="spotlight-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedCard(null)}
            className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
          >
            <motion.div
              initial={{ scale: 0.72, rotateY: -20 }}
              animate={{ scale: 1, rotateY: 0 }}
              exit={{ scale: 0.82, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="flex flex-col items-center gap-4"
            >
              <CardVisual card={inspectedCard.card} size="lg" selected />
              <div className="text-center max-w-sm">
                <div className={`font-display text-sm font-black ${getRarityTheme(inspectedCard.card.rarity).textClass}`}>
                  {getRarityTheme(inspectedCard.card.rarity).label} · {inspectedCard.card.name}
                </div>
                <p className="text-xs text-slate-300 italic mt-1">
                  « {inspectedCard.card.loreText} »
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="px-5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-display font-bold text-slate-200 cursor-pointer"
              >
                Fermer l’aperçu
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
