import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { ALL_CARDS, getCard } from '../game/cardDatabase';
import { HOLO_RENDER_MODES, HoloRenderModeId } from '../game/holoMaterials3D';
import { getHoloSculptBlueprint } from '../game/holoSculptures3D';
import {
  HoloShowcase3D,
  ShowcaseAtmosphere,
  ShowcaseCameraPreset,
  ShowcasePose,
} from '../game/HoloShowcase3D';
import { soundEngine } from '../game/soundEngine';

interface HoloStudio3DModalProps {
  initialCardId: string;
  onClose: () => void;
}

const SHOWCASE_FEATURED_IDS = [
  'dragon_blanc_yeux_bleus',
  'magicien_sombre',
  'slifer_dragon_ciel',
  'obelisk_tourmenteur',
  'dragon_aile_ra',
  'dragon_ultime_yeux_bleus',
  'dragon_noir_yeux_rouges',
  'exodia_tete',
  'dragon_poussiere_etoile',
  'numero_39_utopie',
  'kuriboh',
  'magicien_du_temps',
  'epees_revelation',
  'force_de_miroir',
];

const ATMOSPHERE_SWATCHES: Array<{
  id: ShowcaseAtmosphere;
  label: string;
  swatch: string;
}> = [
  { id: 'kaibacorp', label: 'KaibaCorp', swatch: 'bg-cyan-400' },
  { id: 'pharaoh', label: 'Pharaon', swatch: 'bg-amber-400' },
  { id: 'shadow', label: 'Ombres', swatch: 'bg-purple-400' },
  { id: 'nordic', label: 'Nordique', swatch: 'bg-sky-300' },
];

const CAMERA_PRESET_BUTTONS: Array<{ id: ShowcaseCameraPreset; label: string }> = [
  { id: 'hero', label: 'Héros' },
  { id: 'side', label: 'Profil' },
  { id: 'top', label: 'Haut' },
  { id: 'closeup', label: 'Zoom' },
];

const POSE_BUTTONS: Array<{ id: ShowcasePose; label: string; icon: typeof Sparkles }> = [
  { id: 'IDLE', label: 'Veille', icon: Box },
  { id: 'ATTACK', label: 'Attaque', icon: Swords },
  { id: 'SUMMON', label: 'Appel', icon: Sparkles },
  { id: 'GUARD', label: 'Garde', icon: Shield },
];

export function HoloStudio3DModal({ initialCardId, onClose }: HoloStudio3DModalProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HoloShowcase3D | null>(null);

  const [selectedCardId, setSelectedCardId] = useState<string>(initialCardId);
  const [explodePct, setExplodePct] = useState<number>(0);
  const [pose, setPose] = useState<ShowcasePose>('IDLE');
  const [cameraPreset, setCameraPreset] = useState<ShowcaseCameraPreset>('hero');
  const [atmosphere, setAtmosphere] = useState<ShowcaseAtmosphere>('kaibacorp');
  const [renderMode, setRenderMode] = useState<HoloRenderModeId>('solid_vision_hd');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  const activeCard = useMemo(() => getCard(selectedCardId), [selectedCardId]);
  const blueprint = useMemo(() => getHoloSculptBlueprint(activeCard), [activeCard]);

  const cardOptions = useMemo(() => {
    const featured = SHOWCASE_FEATURED_IDS.map((id) => getCard(id));
    const featuredSet = new Set(SHOWCASE_FEATURED_IDS);
    const others = ALL_CARDS.filter((c) => !featuredSet.has(c.id));
    return [...featured, ...others];
  }, []);

  // Mount Three.js engine once cleanly; destroy on unmount
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new HoloShowcase3D(host, initialCardId);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialCardId]);

  // Sync interactive controls to engine without recreating renderer
  useEffect(() => {
    engineRef.current?.setCard(selectedCardId);
    setExplodePct(0);
  }, [selectedCardId]);

  useEffect(() => {
    engineRef.current?.setExplodeAmount(explodePct / 100);
  }, [explodePct]);

  useEffect(() => {
    engineRef.current?.setPose(pose);
  }, [pose]);

  useEffect(() => {
    engineRef.current?.setAtmosphere(atmosphere);
  }, [atmosphere]);

  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    engineRef.current?.setRenderMode(renderMode);
  }, [renderMode]);

  // Keyboard shortcuts: H toggles bottom control dock, Escape closes studio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setDockOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectCamera = (preset: ShowcaseCameraPreset) => {
    soundEngine.playMechanicalClick(1.06);
    setCameraPreset(preset);
    engineRef.current?.setCameraPreset(preset);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Studio Hologramme 3D — ${activeCard.name}`}
      data-testid="holo-studio-3d-modal"
      className="fixed inset-0 z-50 bg-[#050b16] overflow-hidden select-none"
    >
      {/* Full-bleed isolated Three.js WebGL host */}
      <div
        ref={canvasHostRef}
        data-testid="holo-studio-canvas-host"
        className="absolute inset-0 w-full h-full"
      />

      {/* Minimal Top-Left Identity Badge (solid translucent tint — zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex items-start justify-between gap-3">
        <div className="pointer-events-auto max-w-md rounded-xl bg-[#070d1b]/92 border border-amber-400/50 px-4 py-2.5 shadow-2xl">
          <div className="flex items-center gap-2 text-[10px] font-mono-num uppercase tracking-widest text-cyan-300">
            <span>STUDIO SOLID-VISION 3D</span>
            <span className="text-slate-600">•</span>
            <span className="text-amber-300">{activeCard.rarity}</span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-black text-white leading-snug mt-0.5">
            {activeCard.name}
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs font-mono-num">
            {typeof activeCard.atk === 'number' && (
              <span className="text-amber-300 font-bold">ATK {activeCard.atk}</span>
            )}
            {typeof activeCard.def === 'number' && (
              <span className="text-cyan-300 font-bold">DEF {activeCard.def}</span>
            )}
            <span className="text-slate-400">·</span>
            <span className="text-slate-200 font-sans text-[11px]">{blueprint.sculptTitle}</span>
          </div>
        </div>

        <button
          type="button"
          data-testid="holo-studio-close-btn"
          onClick={() => {
            soundEngine.playMechanicalClick(0.92);
            onClose();
          }}
          aria-label="Fermer le Studio Hologramme 3D"
          className="pointer-events-auto px-3.5 py-2 rounded-xl bg-[#070d1b]/92 hover:bg-slate-800 border border-slate-600 text-slate-100 font-display text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xl"
        >
          <X className="w-4 h-4 text-amber-300" />
          Fermer
        </button>
      </div>

      {/* Single Collapsible Bottom Control Dock (solid dark surface, zero backdrop-filter) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3 sm:px-6">
        <div className="pointer-events-auto flex flex-col items-center w-full max-w-6xl">
          <button
            type="button"
            data-testid="holo-studio-dock-toggle"
            aria-expanded={dockOpen}
            onClick={() => {
              soundEngine.playMechanicalClick(1.04);
              setDockOpen((prev) => !prev);
            }}
            className="mb-1.5 px-3.5 py-1 rounded-t-lg rounded-b-md bg-[#070d1b]/95 hover:bg-[#0e1a33] border border-cyan-400/50 text-[11px] font-display font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
                Masquer Contrôles (H)
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
                Afficher Contrôles (H)
              </>
            )}
          </button>

          {dockOpen && (
            <div
              data-testid="holo-studio-dock"
              className="w-full rounded-2xl bg-[#070d1b]/95 border border-amber-400/45 px-4 py-3 shadow-2xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.25fr_0.95fr_1fr_1fr] gap-3 items-center"
            >
              {/* Card Selector + Auto-Rotate */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="holo-studio-card-select"
                  className="text-[10px] font-display font-bold uppercase tracking-wider text-amber-300 flex items-center justify-between"
                >
                  <span>Hologramme Projeté</span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playMechanicalClick(1.02);
                      setAutoRotate((prev) => !prev);
                    }}
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono-num flex items-center gap-1 cursor-pointer ${
                      autoRotate
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    {autoRotate ? 'Rotation ON' : 'Rotation OFF'}
                  </button>
                </label>
                <select
                  id="holo-studio-card-select"
                  data-testid="holo-studio-card-select"
                  value={selectedCardId}
                  onChange={(e) => {
                    soundEngine.playHoloSummon(7, false);
                    setSelectedCardId(e.target.value);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0c1528] border border-slate-700 text-xs font-display text-white focus:outline-none focus:border-amber-400"
                >
                  {cardOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.rarity})
                    </option>
                  ))}
                </select>
              </div>

              {/* Exploded View Slider + Live 3D Render Mode */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-wider text-cyan-200">
                  <span className="flex items-center gap-1">
                    <Layers className="w-3 h-3 text-cyan-300" />
                    Vue Éclatée 3D
                  </span>
                  <span className="font-mono-num text-amber-300">{explodePct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={explodePct}
                  data-testid="holo-studio-explode-slider"
                  aria-label="Vue éclatée de l'hologramme 3D"
                  onChange={(e) => setExplodePct(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-1">
                  {Object.values(HOLO_RENDER_MODES).map((m) => {
                    const active = renderMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`holo-render-mode-${m.id}`}
                        onClick={() => {
                          soundEngine.playMechanicalClick(1.12);
                          setRenderMode(m.id);
                        }}
                        className={`px-1 py-0.5 rounded border text-[9px] font-display font-bold truncate cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'bg-[#0c1528] text-slate-300 border-slate-700 hover:border-amber-400/60'
                        }`}
                        title={m.label}
                      >
                        {m.id === 'solid_vision_hd'
                          ? 'Holo HD'
                          : m.id === 'museum_pbr'
                            ? 'Musée PBR'
                            : 'Maillage'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animation Pose Controls */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-display font-bold uppercase tracking-wider text-slate-300">
                  Posture & Animation
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {POSE_BUTTONS.map((btn) => {
                    const Icon = btn.icon;
                    const active = pose === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playMechanicalClick(1.08);
                          setPose(btn.id);
                        }}
                        className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-display font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-amber-200'
                            : 'bg-[#0c1528] text-slate-200 border-slate-700 hover:border-amber-400/60'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera Presets + Atmosphere Swatches */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-display font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1">
                    <Camera className="w-3 h-3 text-cyan-300" />
                    Caméra & Ambiance
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ATMOSPHERE_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        aria-label={`Ambiance ${sw.label}`}
                        title={`Ambiance ${sw.label}`}
                        onClick={() => {
                          soundEngine.playMechanicalClick(1.1);
                          setAtmosphere(sw.id);
                        }}
                        className={`w-4 h-4 rounded-full cursor-pointer border-2 transition-transform ${sw.swatch} ${
                          atmosphere === sw.id
                            ? 'border-white scale-115'
                            : 'border-slate-800 opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {CAMERA_PRESET_BUTTONS.map((cam) => {
                    const active = cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => handleSelectCamera(cam.id)}
                        className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-display font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                            : 'bg-[#0c1528] text-slate-200 border-slate-700 hover:border-cyan-400/60'
                        }`}
                      >
                        {cam.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
