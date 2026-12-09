import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Coins, FastForward, Scissors, Sparkles, Volume2, X, Zap } from 'lucide-react';
import { getCard } from '../game/cardDatabase';
import { OpenedCardResult } from '../game/economy';
import { planPackCardReveal } from '../game/packCeremonyLogic';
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
  const [inspectedCard, setInspectedCard] = useState<OpenedCardResult | null>(null);
  const [hoveredCard, setHoveredCard] = useState<CardDefinition | null>(null);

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

  // Play booster arrival sound & preload pulled card art on mount
  useEffect(() => {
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
    };
  }, [highestRarity, cards]);

  // Helper to configure pre-flip aura for a given card index (supports Fake-Out lower aura!)
  const prepareCardSpotlight = (idx: number) => {
    const plan = cardPlans[idx];
    setActiveCardIdx(idx);
    setCurrentCardFlipped(false);
    setChargingPhase('IDLE');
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
    }, 640);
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
      item.card.rarity === 'UR' ||
      item.card.rarity === 'SHR' ||
      item.card.rarity === 'FAN' ||
      item.card.isEgyptianGod
    ) {
      setShakeCount((s) => s + 1);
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
    if (activeCardIdx + 1 < cards.length) {
      prepareCardSpotlight(activeCardIdx + 1);
    } else {
      stage3dRef.current?.clearEmergingHologram();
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
    stage3dRef.current?.clearEmergingHologram();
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
                  initial={{ y: -260, scale: 0.65, rotateZ: -12, opacity: 0 }}
                  animate={
                    stage === 'BURSTING'
                      ? { y: 0, scale: 1.12, rotateX: 0, rotateY: 0, rotateZ: 0, opacity: 1 }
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
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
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
                    <div className="h-4 w-full bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.2)_0px,rgba(255,255,255,0.2)_2px,transparent_2px,transparent_6px)] border-b border-white/15 rounded-t-lg" />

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
              <AnimatePresence mode="wait">
                <motion.div
                  key={`spotlight_${activeCardIdx}`}
                  initial={{ opacity: 0, y: 180, scale: 0.48, rotateZ: -10 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotateZ: 0 }}
                  exit={{ opacity: 0, y: -70, x: -160, scale: 0.55 }}
                  transition={{ type: 'spring', stiffness: 250, damping: 20 }}
                  className={`relative z-10 flex flex-col items-center gap-3 transition-transform duration-500 ${
                    currentCardFlipped && currentPlan.spawns3DHologram ? 'md:-translate-x-28' : ''
                  }`}
                >
                  {/* Large 3D Flip Spotlight Card with Evolutive Aura & Tension Vibration */}
                  <motion.div
                    animate={
                      chargingPhase === 'RISING'
                        ? {
                            scale: [1, 1.05, 1.02, 1.08],
                            x: [0, -4, 4, -5, 5, 0],
                            rotateZ: [-1.5, 1.5, -2.5, 2.5, 0],
                          }
                        : chargingPhase === 'FAKEOUT_BREAK'
                          ? {
                              scale: [1.08, 1.18, 1.04],
                              x: [-8, 8, -6, 6, 0],
                            }
                          : { scale: 1, x: 0, rotateZ: 0 }
                    }
                    transition={{ duration: chargingPhase === 'RISING' ? 0.55 : 0.25 }}
                    className="w-[238px] h-[346px] relative"
                  >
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
                      initial={{ opacity: 0, y: 28, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: idx * 0.06, type: 'spring', stiffness: 280, damping: 22 }}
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
