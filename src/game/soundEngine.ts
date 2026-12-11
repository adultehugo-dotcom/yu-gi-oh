// 100% Web-Asset Classic Anime Yu-Gi-Oh! Audio Engine (Zero Generated Oscillators, Zero AI Voice, Zero Trumpets)
// - Eagerly prefetches real web MP3 audio assets via /api/audio-asset/:soundKey on page load
// - Unlocks AudioContext automatically on the very first user gesture (pointerdown / keydown)
// - Uses decoded Web Audio buffers with 3D Stereo Spatialization (StereoPannerNode) by zone (0..4)
// - Instant HTMLAudioElement pooled playback fallback if AudioContext is still unlocking/decoding
// - Classic Yu-Gi-Oh! anime signature: electric lightning surges, pure energy discharges, mystic summon rumble,
//   realistic foil tear + crystalline chime, LP decompression cascade + critical <2000 LP alert beep,
//   metallic sword slashes + heavy explosions, and KaibaCorp mechanical clicks + real paper card slide.

import {
  computeExtraSummonAudioPlan,
  computeImpactDuckingEnvelope,
  computeMobPsychoCounterTickParams,
  EPIC_COMBAT_MUSIC_TRACKS,
  getArenaAcousticProfile,
  getAudioMasteringPreset,
  type ArenaAcousticProfile,
  type AudioMasteringPresetId,
  type BackgroundMusicMood,
  type CombatAudioPlan,
  type DefeatedMonsterCryPlan,
  type EpicCombatTrackId,
  type ExtraSummonCategory,
  type ImpactDuckSeverity,
} from './combatAudioLogic';

export type MusicIntensity =
  | BackgroundMusicMood
  | 'calm'
  | 'battle'
  | 'clutch';

const ALL_MUSIC_MOODS: BackgroundMusicMood[] = [
  'menu_egyptian',
  'player_turn',
  'opponent_turn',
  'battle_phase',
  'critical_boss',
];

function normalizeMusicMood(intensity: MusicIntensity): BackgroundMusicMood {
  if (intensity === 'calm') return 'player_turn';
  if (intensity === 'battle') return 'battle_phase';
  if (intensity === 'clutch') return 'critical_boss';
  return intensity;
}

export type SfxAssetKey =
  | 'sfx_ui_click'
  | 'sfx_turn_shift'
  | 'sfx_zipper'
  | 'sfx_power_up'
  | 'sfx_pack_tear'
  | 'sfx_card_slam'
  | 'sfx_clash'
  | 'sfx_heavy_punch'
  | 'sfx_lp_tick'
  | 'sfx_sword'
  | 'sfx_explosion'
  | 'sfx_lightning'
  | 'sfx_glass'
  | 'sfx_magic'
  | 'sfx_laser'
  | 'sfx_cinematic_hit'
  | 'sfx_card_flip'
  | 'sfx_card_draw'
  | 'sfx_trap_alert'
  | 'sfx_pack_boom'
  | 'sfx_victory'
  | 'sfx_defeat'
  | 'sfx_crystal_chime'
  | 'sfx_critical_beep'
  | 'sfx_mystic_rumble'
  | 'sfx_card_slide'
  | 'sfx_electric_surge'
  | 'sfx_holo_curtain'
  | 'sfx_lightning_blast'
  | 'sfx_magic_sweep'
  | 'sfx_mob_counter_tick';

const PRELOAD_SFX_KEYS: SfxAssetKey[] = [
  'sfx_mob_counter_tick',
  'sfx_ui_click',
  'sfx_card_flip',
  'sfx_card_draw',
  'sfx_card_slide',
  'sfx_card_slam',
  'sfx_turn_shift',
  'sfx_power_up',
  'sfx_magic',
  'sfx_sword',
  'sfx_laser',
  'sfx_heavy_punch',
  'sfx_clash',
  'sfx_lightning',
  'sfx_electric_surge',
  'sfx_mystic_rumble',
  'sfx_explosion',
  'sfx_glass',
  'sfx_cinematic_hit',
  'sfx_trap_alert',
  'sfx_zipper',
  'sfx_pack_tear',
  'sfx_pack_boom',
  'sfx_crystal_chime',
  'sfx_lp_tick',
  'sfx_critical_beep',
  'sfx_holo_curtain',
  'sfx_victory',
  'sfx_defeat',
  'sfx_lightning_blast',
  'sfx_magic_sweep',
];

const MUSIC_KEY_BY_MOOD: Record<BackgroundMusicMood, string> = {
  menu_egyptian: 'music_menu',
  player_turn: 'music_player_turn',
  opponent_turn: 'music_opponent_turn',
  battle_phase: 'music_battle',
  critical_boss: 'music_clutch',
};

const MUSIC_BASE_VOLUME_BY_MOOD: Record<BackgroundMusicMood, number> = {
  menu_egyptian: 0.24,
  player_turn: 0.4,
  opponent_turn: 0.42,
  battle_phase: 0.48,
  critical_boss: 0.52,
};

const MUSIC_PLAYBACK_RATE_BY_MOOD: Record<BackgroundMusicMood, number> = {
  menu_egyptian: 0.96,
  player_turn: 1.02,
  opponent_turn: 1.0,
  battle_phase: 1.06,
  critical_boss: 1.08,
};

const PRIORITY_SFX_KEYS: SfxAssetKey[] = [
  'sfx_ui_click',
  'sfx_card_flip',
  'sfx_card_slam',
  'sfx_heavy_punch',
  'sfx_electric_surge',
  'sfx_mystic_rumble',
  'sfx_crystal_chime',
  'sfx_sword',
  'sfx_clash',
  'sfx_explosion',
  'sfx_glass',
  'sfx_laser',
  'sfx_power_up',
  'sfx_mob_counter_tick',
];

function makeWarmSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const k = Math.max(0.01, drive) * 4.2;
  const norm = Math.tanh(k) || 1;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * k) / norm;
  }
  return curve;
}

function buildArenaImpulseResponse(
  ctx: AudioContext,
  profile: ArenaAcousticProfile
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(
    Math.floor(sampleRate * 0.35),
    Math.min(Math.floor(sampleRate * 2.6), Math.floor(sampleRate * profile.decaySec))
  );
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const preDelaySamples = Math.min(
    Math.floor(length * 0.2),
    Math.floor((profile.preDelayMs / 1000) * sampleRate)
  );
  const earlyEnd = Math.min(length, preDelaySamples + Math.floor(sampleRate * 0.095));

  // Deterministic LCG PRNG so every arena impulse is ultra-clean & reproducible
  let seed = 1337 + profile.label.length * 97 + Math.round(profile.decaySec * 1000);
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lpState = 0;
    const dampAlpha = Math.max(0.12, Math.min(0.88, profile.highCutHz / 11000));
    const shimmerGain = profile.shimmer * 0.24;

    for (let i = preDelaySamples; i < length; i++) {
      const t = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
      // Dual-slope room decay (crisp early body + lush late hall tail)
      const env = Math.pow(1 - t, 2.35) * 0.78 + Math.pow(1 - t, 4.8) * 0.34;
      let sample = nextRand();

      // Sculpted early reflections cluster for authentic architectural space
      if (i < earlyEnd) {
        const tapGate = ((i + ch * 173) % 211) < Math.round(32 * profile.earlyReflectionDensity) ? 1.55 : 0.48;
        sample *= tapGate;
      }

      // Gentle stereo decorrelation & subtle crystal shimmer modulation on icy/quantum arenas
      if (shimmerGain > 0.01) {
        const mod = Math.sin(t * Math.PI * (ch === 0 ? 18 : 23) + ch * 1.4);
        sample += mod * shimmerGain * Math.pow(1 - t, 2.0);
      }

      // One-pole lowpass progressive air absorption over the tail
      const alpha = Math.max(0.06, dampAlpha * (1 - t * 0.55));
      lpState = lpState + alpha * (sample - lpState);
      data[i] = lpState * env * 0.52;
    }
  }
  return buffer;
}

class HoloSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private unlocked = false;
  private sfxVolumeScale = 1.0;
  private musicVolumeScale = 1.0;
  private musicDuckScale = 1.0;
  private impactDuckScale = 1.0;
  private impactDuckTimer: number | null = null;
  private impactDuckReleaseInterval: number | null = null;
  private masteringPresetId: AudioMasteringPresetId = 'imax_stadium';
  private activeArenaSkin = 'pharaoh_sanctuary';
  private sfxPreloadTriggered = false;

  // Prefetched raw MP3 bytes (fetched immediately on load without requiring user gesture)
  private rawBytesCache = new Map<SfxAssetKey, ArrayBuffer>();
  private fetchingRaw = new Set<SfxAssetKey>();

  // Decoded Web Audio buffers for zero-latency spatialized playback
  private bufferCache = new Map<SfxAssetKey, AudioBuffer>();
  private decodingBuffers = new Set<SfxAssetKey>();

  // Pooled HTMLAudioElements as instant web-asset fallback before AudioContext finishes decoding
  private htmlAudioCache = new Map<SfxAssetKey, HTMLAudioElement>();

  // Exclusive pack sound channel so booster pack sounds never pile up or overlap across steps/flips
  private activePackSources = new Set<AudioBufferSourceNode>();
  private activePackHtmlAudios = new Set<HTMLAudioElement>();
  private activePackTimers = new Set<number>();

  // Streaming adaptive menu & duel music elements + smooth crossfade + anti-dropout watchdog
  private musicElements: Partial<Record<BackgroundMusicMood, HTMLAudioElement>> = {};
  private epicTrackElements: Partial<Record<Exclude<EpicCombatTrackId, 'auto_epic'>, HTMLAudioElement>> = {};
  private epicCombatTrackOverride: EpicCombatTrackId = 'auto_epic';
  private musicFadeInterval: number | null = null;
  private musicWatchdogInterval: number | null = null;
  private musicTransitionToken = 0;
  private musicIntensity: BackgroundMusicMood = 'menu_egyptian';
  private musicActive = false;

  // Throttle rapid ticks (LP drain / zipper / card slide / target lock hover)
  private lastLpTickTime = 0;
  private lastZipTickTime = 0;
  private lastCardSlideTime = 0;
  private lastTargetLockTime = 0;
  private lastCombatChoreographyTime = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      this.prefetchAllRawAssets();
      const handleFirstGesture = () => {
        this.unlockAudio();
      };
      window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
    }
  }

  /** Do not fire any network requests on initial page load; audio assets are fetched lazily on first user interaction */
  private prefetchAllRawAssets(): void {
    // Intentionally lazy to keep initial page load at 0 audio HTTP requests
  }

  private async fetchRawAsset(key: SfxAssetKey): Promise<ArrayBuffer | null> {
    if (this.rawBytesCache.has(key)) return this.rawBytesCache.get(key)!;
    if (this.fetchingRaw.has(key) || typeof window === 'undefined') return null;

    this.fetchingRaw.add(key);
    try {
      const res = await fetch(`/api/audio-asset/${key}`);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      this.rawBytesCache.set(key, arr);
      if (this.ctx) {
        void this.decodeBuffer(key);
      }
      return arr;
    } catch {
      return null;
    } finally {
      this.fetchingRaw.delete(key);
    }
  }

  private async decodeBuffer(key: SfxAssetKey): Promise<AudioBuffer | null> {
    if (this.bufferCache.has(key)) return this.bufferCache.get(key)!;
    if (this.decodingBuffers.has(key) || !this.ctx) return null;

    const raw = this.rawBytesCache.get(key) ?? (await this.fetchRawAsset(key));
    if (!raw || !this.ctx) return null;

    this.decodingBuffers.add(key);
    try {
      const decoded = await this.ctx.decodeAudioData(raw.slice(0));
      this.bufferCache.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.decodingBuffers.delete(key);
    }
  }

  /** Unlocks Web Audio & HTML5 Audio on first user interaction and starts pending music */
  public unlockAudio(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      for (const key of this.rawBytesCache.keys()) {
        void this.decodeBuffer(key);
      }
      this.kickoffPrioritizedSfxPreload();
      this.getOrCreateMusicElement(this.musicIntensity);
    }
    this.ensureMusicWatchdog();
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  /** Eagerly preloads & decodes priority SFX after first gesture so 100% of cues use full Web Audio DSP */
  private kickoffPrioritizedSfxPreload(): void {
    if (this.sfxPreloadTriggered || typeof window === 'undefined') return;
    this.sfxPreloadTriggered = true;
    for (const key of PRIORITY_SFX_KEYS) {
      void this.decodeBuffer(key);
    }
    const remaining = PRELOAD_SFX_KEYS.filter((k) => !PRIORITY_SFX_KEYS.includes(k));
    window.setTimeout(() => {
      for (const key of remaining) {
        void this.decodeBuffer(key);
      }
    }, 450);
  }

  private masterBus: AudioNode | null = null;
  private eqSubBass: BiquadFilterNode | null = null;
  private eqClarityScoop: BiquadFilterNode | null = null;
  private eqAirPresence: BiquadFilterNode | null = null;
  private masterSaturator: WaveShaperNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbLowCut: BiquadFilterNode | null = null;
  private reverbHighCut: BiquadFilterNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private reverbIrCache = new Map<string, AudioBuffer>();
  private lastRiserTriggerTime = 0;
  private criticalLowLpActive = false;
  private criticalHeartbeatInterval: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.masterBus && this.ctx) {
      try {
        const preset = getAudioMasteringPreset(this.masteringPresetId);
        const arenaProfile = getArenaAcousticProfile(this.activeArenaSkin);

        // 1. 3-Band Studio Mastering Console EQ (Sub Punch + Mud Scoop + Crisp Air)
        const subBass = this.ctx.createBiquadFilter();
        subBass.type = 'lowshelf';
        subBass.frequency.value = 78;
        subBass.gain.value = preset.subBassGainDb;

        const clarityScoop = this.ctx.createBiquadFilter();
        clarityScoop.type = 'peaking';
        clarityScoop.frequency.value = 320;
        clarityScoop.Q.value = 1.1;
        clarityScoop.gain.value = preset.clarityScoopDb;

        const airPresence = this.ctx.createBiquadFilter();
        airPresence.type = 'highshelf';
        airPresence.frequency.value = 6800;
        airPresence.gain.value = preset.airPresenceDb;

        // 2. Analog Cinema Warmth Soft-Clipper (WaveShaper)
        const saturator = this.ctx.createWaveShaper();
        saturator.curve = makeWarmSaturationCurve(preset.saturationDrive);
        saturator.oversample = '2x';

        // 3. Dual-Stage Dynamics (Glue Compressor -> Brickwall Safety Limiter)
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = preset.compressorThresholdDb;
        compressor.knee.value = 14;
        compressor.ratio.value = preset.compressorRatio;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.19;

        const brickwallLimiter = this.ctx.createDynamicsCompressor();
        brickwallLimiter.threshold.value = -1.5;
        brickwallLimiter.knee.value = 2;
        brickwallLimiter.ratio.value = 20;
        brickwallLimiter.attack.value = 0.001;
        brickwallLimiter.release.value = 0.08;

        // 4. Parallel Stereo Procedural Convolution Reverb (6-Arena Acoustic Space)
        const convolver = this.ctx.createConvolver();
        let irBuf = this.reverbIrCache.get(arenaProfile.skinId);
        if (!irBuf) {
          irBuf = buildArenaImpulseResponse(this.ctx, arenaProfile);
          this.reverbIrCache.set(arenaProfile.skinId, irBuf);
        }
        convolver.buffer = irBuf;

        const reverbLowCut = this.ctx.createBiquadFilter();
        reverbLowCut.type = 'highpass';
        reverbLowCut.frequency.value = arenaProfile.lowCutHz;

        const reverbHighCut = this.ctx.createBiquadFilter();
        reverbHighCut.type = 'lowpass';
        reverbHighCut.frequency.value = arenaProfile.highCutHz;

        const reverbWetGain = this.ctx.createGain();
        reverbWetGain.gain.value = Math.min(0.45, arenaProfile.wetMix * preset.reverbWetScale);

        // Dry path: subBass -> clarityScoop -> airPresence -> saturator -> compressor -> limiter -> out
        subBass.connect(clarityScoop);
        clarityScoop.connect(airPresence);
        airPresence.connect(saturator);
        saturator.connect(compressor);

        // Wet parallel send: airPresence -> lowCut -> convolver -> highCut -> wetGain -> compressor
        airPresence.connect(reverbLowCut);
        reverbLowCut.connect(convolver);
        convolver.connect(reverbHighCut);
        reverbHighCut.connect(reverbWetGain);
        reverbWetGain.connect(compressor);

        compressor.connect(brickwallLimiter);
        brickwallLimiter.connect(this.ctx.destination);

        this.eqSubBass = subBass;
        this.eqClarityScoop = clarityScoop;
        this.eqAirPresence = airPresence;
        this.masterSaturator = saturator;
        this.masterCompressor = compressor;
        this.reverbConvolver = convolver;
        this.reverbLowCut = reverbLowCut;
        this.reverbHighCut = reverbHighCut;
        this.reverbWetGain = reverbWetGain;
        this.masterBus = subBass;
      } catch {
        this.masterBus = this.ctx.destination;
      }
    }
    return this.ctx;
  }

  public getMasteringPreset(): AudioMasteringPresetId {
    return this.masteringPresetId;
  }

  public setMasteringPreset(presetId: AudioMasteringPresetId): void {
    this.masteringPresetId = presetId;
    const preset = getAudioMasteringPreset(presetId);
    const arenaProfile = getArenaAcousticProfile(this.activeArenaSkin);
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.eqSubBass) this.eqSubBass.gain.setTargetAtTime(preset.subBassGainDb, now, 0.04);
      if (this.eqClarityScoop) {
        this.eqClarityScoop.gain.setTargetAtTime(preset.clarityScoopDb, now, 0.04);
      }
      if (this.eqAirPresence) {
        this.eqAirPresence.gain.setTargetAtTime(preset.airPresenceDb, now, 0.04);
      }
      if (this.masterSaturator) {
        this.masterSaturator.curve = makeWarmSaturationCurve(preset.saturationDrive);
      }
      if (this.masterCompressor) {
        this.masterCompressor.threshold.setTargetAtTime(preset.compressorThresholdDb, now, 0.04);
        this.masterCompressor.ratio.setTargetAtTime(preset.compressorRatio, now, 0.04);
      }
      if (this.reverbWetGain) {
        this.reverbWetGain.gain.setTargetAtTime(
          Math.min(0.45, arenaProfile.wetMix * preset.reverbWetScale),
          now,
          0.06
        );
      }
    }
  }

  public getActiveArenaAcoustics(): ArenaAcousticProfile {
    return getArenaAcousticProfile(this.activeArenaSkin);
  }

  /** Adapts the live stereo convolution reverb hall to match the active 3D Arena Universe */
  public setArenaAcoustics(skinId: string, playShiftCue = false): void {
    const changed = this.activeArenaSkin !== skinId;
    this.activeArenaSkin = skinId;
    const profile = getArenaAcousticProfile(skinId);
    const preset = getAudioMasteringPreset(this.masteringPresetId);

    if (this.ctx && this.reverbConvolver) {
      try {
        let irBuf = this.reverbIrCache.get(profile.skinId);
        if (!irBuf) {
          irBuf = buildArenaImpulseResponse(this.ctx, profile);
          this.reverbIrCache.set(profile.skinId, irBuf);
        }
        this.reverbConvolver.buffer = irBuf;
        const now = this.ctx.currentTime;
        this.reverbLowCut?.frequency.setTargetAtTime(profile.lowCutHz, now, 0.05);
        this.reverbHighCut?.frequency.setTargetAtTime(profile.highCutHz, now, 0.05);
        this.reverbWetGain?.gain.setTargetAtTime(
          Math.min(0.45, profile.wetMix * preset.reverbWetScale),
          now,
          0.08
        );
      } catch {
        // ignore if context not ready
      }
    }

    if (playShiftCue && changed) {
      this.playHoloCurtain();
    }
  }

  /**
   * Cinema BGM Sidechain Impact Ducking:
   * Dips background music instantaneously on Boss / God / Lethal / Millennium impacts,
   * then swells smoothly back to 100% so every climax hits with theatrical punch!
   */
  public triggerImpactDucking(severity: ImpactDuckSeverity): void {
    if (typeof window === 'undefined' || this.muted || !this.musicActive) return;
    const env = computeImpactDuckingEnvelope(severity);
    // Keep the deeper duck if a bigger impact is already holding
    this.impactDuckScale = Math.min(this.impactDuckScale, env.duckScale);
    this.syncLiveMusicVolumeImmediate();

    if (this.impactDuckTimer !== null) {
      window.clearTimeout(this.impactDuckTimer);
      this.impactDuckTimer = null;
    }
    if (this.impactDuckReleaseInterval !== null) {
      window.clearInterval(this.impactDuckReleaseInterval);
      this.impactDuckReleaseInterval = null;
    }

    this.impactDuckTimer = window.setTimeout(() => {
      this.impactDuckTimer = null;
      const startScale = this.impactDuckScale;
      const startAt = performance.now();
      this.impactDuckReleaseInterval = window.setInterval(() => {
        const t = Math.min(1, (performance.now() - startAt) / Math.max(120, env.releaseMs));
        const eased = 1 - Math.pow(1 - t, 3);
        this.impactDuckScale = startScale + (1 - startScale) * eased;
        this.syncLiveMusicVolumeImmediate();
        if (t >= 1 && this.impactDuckReleaseInterval !== null) {
          window.clearInterval(this.impactDuckReleaseInterval);
          this.impactDuckReleaseInterval = null;
          this.impactDuckScale = 1.0;
        }
      }, 35);
    }, env.holdMs);
  }

  private syncLiveMusicVolumeImmediate(): void {
    if (!this.musicActive || !this.musicEnabled || this.muted) return;
    const useOverride =
      this.musicIntensity !== 'menu_egyptian' && this.epicCombatTrackOverride !== 'auto_epic';
    const overrideKey = useOverride
      ? (this.epicCombatTrackOverride as Exclude<EpicCombatTrackId, 'auto_epic'>)
      : null;
    const activeEl = overrideKey
      ? this.epicTrackElements[overrideKey]
      : this.musicElements[this.musicIntensity];
    if (!activeEl || activeEl.paused) return;
    const baseVol = overrideKey
      ? EPIC_COMBAT_MUSIC_TRACKS[overrideKey].baseVolume
      : (MUSIC_BASE_VOLUME_BY_MOOD[this.musicIntensity] ?? 0.4);
    activeEl.volume = Math.max(
      0,
      Math.min(0.92, baseVol * this.musicVolumeScale * this.musicDuckScale * this.impactDuckScale)
    );
  }

  private connectWithPan(ctx: AudioContext, source: AudioNode, zoneIndex?: number): void {
    const dest = this.masterBus ?? ctx.destination;
    if (zoneIndex !== undefined && typeof ctx.createStereoPanner === 'function') {
      const preset = getAudioMasteringPreset(this.masteringPresetId);
      const panner = ctx.createStereoPanner();
      const rawPan = (zoneIndex - 2) * 0.42 * preset.stereoWidthScale;
      const pan = Math.max(-0.92, Math.min(0.92, rawPan));
      panner.pan.setValueAtTime(pan, ctx.currentTime);
      source.connect(panner);
      panner.connect(dest);
    } else {
      source.connect(dest);
    }
  }

  /**
   * Immediately stops any currently playing or pending booster pack sound
   * so pack steps and card flips never overlap or pile up simultaneously.
   */
  public stopActivePackSounds(): void {
    for (const timerId of this.activePackTimers) {
      window.clearTimeout(timerId);
    }
    this.activePackTimers.clear();

    for (const src of this.activePackSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore if already stopped
      }
    }
    this.activePackSources.clear();

    for (const audio of this.activePackHtmlAudios) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.activePackHtmlAudios.clear();
  }

  /**
   * Instant web-asset fallback using HTMLAudioElement when Web Audio buffer is still decoding
   * or AudioContext is mid-resume on the first gesture.
   */
  private playHtmlAssetFallback(
    key: SfxAssetKey,
    volume: number,
    rate: number,
    maxDuration?: number,
    packChannel = false
  ): void {
    if (this.muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    try {
      let base = this.htmlAudioCache.get(key);
      if (!base) {
        base = new Audio(`/api/audio-asset/${key}`);
        base.preload = 'auto';
        this.htmlAudioCache.set(key, base);
      }
      const instance = base.cloneNode(true) as HTMLAudioElement;
      instance.volume = Math.max(0, Math.min(1, volume));
      instance.playbackRate = Math.max(0.5, Math.min(2.0, rate));
      if (packChannel) {
        this.activePackHtmlAudios.add(instance);
        instance.addEventListener(
          'ended',
          () => {
            this.activePackHtmlAudios.delete(instance);
          },
          { once: true }
        );
      }
      const p = instance.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
      if (maxDuration && maxDuration > 0) {
        const t = window.setTimeout(() => {
          try {
            instance.pause();
          } catch {
            // ignore
          }
          if (packChannel) {
            this.activePackHtmlAudios.delete(instance);
            this.activePackTimers.delete(t);
          }
        }, Math.round(maxDuration * 1000));
        if (packChannel) {
          this.activePackTimers.add(t);
        }
      }
    } catch {
      // ignore
    }
  }

  /**
   * Plays a 100% real web audio asset from /api/audio-asset/:key with spatial stereo panning.
   * Never synthesizes oscillator tones.
   */
  private playWebSfx(
    key: SfxAssetKey,
    opts?: {
      volume?: number;
      rate?: number;
      jitter?: number;
      zoneIndex?: number;
      maxDuration?: number;
      delayMs?: number;
      packChannel?: boolean;
    }
  ): void {
    if (this.muted || typeof window === 'undefined') return;

    const trigger = () => {
      if (this.muted) return;
      const rawVol = (opts?.volume ?? 0.52) * this.sfxVolumeScale;
      const vol = Math.max(0, Math.min(1, rawVol));
      const jitter = opts?.jitter ?? 0.035;
      const baseRate = opts?.rate ?? 1.0;
      const finalRate = baseRate * (1 + (Math.random() * 2 - 1) * jitter);

      const ctx = this.ensureContext();
      const buffer = this.bufferCache.get(key);

      if (ctx && ctx.state === 'running' && buffer) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.playbackRate.setValueAtTime(finalRate, ctx.currentTime);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(vol, ctx.currentTime);

          if (opts?.maxDuration && opts.maxDuration < buffer.duration) {
            const fadeStart = Math.max(0.04, opts.maxDuration - 0.12);
            gain.gain.setValueAtTime(vol, ctx.currentTime + fadeStart);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + opts.maxDuration);
          }

          src.connect(gain);
          this.connectWithPan(ctx, gain, opts?.zoneIndex);
          if (opts?.packChannel) {
            this.activePackSources.add(src);
            src.onended = () => {
              this.activePackSources.delete(src);
            };
          }
          src.start(ctx.currentTime);
          if (opts?.maxDuration && opts.maxDuration < buffer.duration) {
            src.stop(ctx.currentTime + opts.maxDuration + 0.02);
          }
          return;
        } catch {
          // fall through to HTMLAudioElement
        }
      }

      // Kick off decode for next time and immediately play via HTMLAudioElement
      void this.decodeBuffer(key);
      this.playHtmlAssetFallback(key, vol, finalRate, opts?.maxDuration, opts?.packChannel ?? false);
    };

    if (opts?.delayMs && opts.delayMs > 0) {
      const t = window.setTimeout(() => {
        if (opts?.packChannel) {
          this.activePackTimers.delete(t);
        }
        trigger();
      }, opts.delayMs);
      if (opts?.packChannel) {
        this.activePackTimers.add(t);
      }
    } else {
      trigger();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.pauseAllMusic();
    } else if (this.musicActive && this.musicEnabled) {
      this.applyActiveMusicTrack();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.pauseAllMusic();
    } else if (this.musicActive && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  public getSfxVolumeScale(): number {
    return this.sfxVolumeScale;
  }

  public setSfxVolumeScale(scale: number): void {
    this.sfxVolumeScale = Math.max(0.1, Math.min(1.5, scale));
  }

  public getMusicVolumeScale(): number {
    return this.musicVolumeScale;
  }

  public setMusicVolumeScale(scale: number): void {
    this.musicVolumeScale = Math.max(0.1, Math.min(1.5, scale));
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  /** AI voice announcer permanently disabled per user request */
  public setAnnouncerEnabled(_enabled: boolean): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  /** No-op: AI voice removed completely */
  public announce(_text: string): void {
    // Intentionally silent — no AI voice announcer
  }

  // =========================================================================
  // ADAPTIVE CINEMATIC WEB SOUNDTRACK (MENU EGYPTIAN + 4 DYNAMIC TURN MOODS)
  // =========================================================================
  private getOrCreateMusicElement(mood: BackgroundMusicMood): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.musicElements[mood]) {
      const audio = new Audio(`/api/audio-asset/${MUSIC_KEY_BY_MOOD[mood]}`);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      try {
        audio.playbackRate = MUSIC_PLAYBACK_RATE_BY_MOOD[mood];
      } catch {
        // ignore
      }
      // Self-healing loop & error recovery so combat music never drops out mid-duel
      audio.addEventListener('ended', () => {
        if (this.musicActive && this.musicEnabled && !this.muted && this.musicIntensity === mood) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      });
      audio.addEventListener('error', () => {
        if (this.musicActive && this.musicEnabled && !this.muted && this.musicIntensity === mood) {
          window.setTimeout(() => {
            try {
              audio.load();
              audio.play().catch(() => {});
            } catch {
              // ignore
            }
          }, 600);
        }
      });
      this.musicElements[mood] = audio;
    }
    return this.musicElements[mood] ?? null;
  }

  private getOrCreateEpicTrackElement(
    trackId: Exclude<EpicCombatTrackId, 'auto_epic'>
  ): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.epicTrackElements[trackId]) {
      const meta = EPIC_COMBAT_MUSIC_TRACKS[trackId];
      const audio = new Audio(`/api/audio-asset/${meta.assetKey}`);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      try {
        audio.playbackRate = meta.playbackRate;
      } catch {
        // ignore
      }
      audio.addEventListener('ended', () => {
        if (
          this.musicActive &&
          this.musicEnabled &&
          !this.muted &&
          this.epicCombatTrackOverride === trackId
        ) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      });
      this.epicTrackElements[trackId] = audio;
    }
    return this.epicTrackElements[trackId] ?? null;
  }

  private ensureMusicWatchdog(): void {
    if (typeof window === 'undefined' || this.musicWatchdogInterval !== null) return;
    this.musicWatchdogInterval = window.setInterval(() => {
      if (!this.musicActive || !this.musicEnabled || this.muted || !this.unlocked) return;
      const useOverride =
        this.musicIntensity !== 'menu_egyptian' && this.epicCombatTrackOverride !== 'auto_epic';
      const activeEl = useOverride
        ? this.epicTrackElements[
            this.epicCombatTrackOverride as Exclude<EpicCombatTrackId, 'auto_epic'>
          ]
        : this.musicElements[this.musicIntensity];
      if (!activeEl || activeEl.paused || activeEl.ended || activeEl.volume < 0.02) {
        this.applyActiveMusicTrack();
      }
    }, 2200);
  }

  private pauseAllMusic(): void {
    this.musicTransitionToken += 1;
    if (this.musicFadeInterval !== null) {
      window.clearInterval(this.musicFadeInterval);
      this.musicFadeInterval = null;
    }
    for (const key of ALL_MUSIC_MOODS) {
      const el = this.musicElements[key];
      if (el) {
        try {
          el.pause();
          el.volume = 0;
        } catch {
          // ignore
        }
      }
    }
    for (const trackId of Object.keys(EPIC_COMBAT_MUSIC_TRACKS) as Array<
      Exclude<EpicCombatTrackId, 'auto_epic'>
    >) {
      const el = this.epicTrackElements[trackId];
      if (el) {
        try {
          el.pause();
          el.volume = 0;
        } catch {
          // ignore
        }
      }
    }
  }

  private applyActiveMusicTrack(): void {
    if (!this.musicActive || !this.musicEnabled || this.muted) return;
    this.ensureMusicWatchdog();
    const targetMood = this.musicIntensity;
    const useOverride =
      targetMood !== 'menu_egyptian' && this.epicCombatTrackOverride !== 'auto_epic';
    const overrideKey = useOverride
      ? (this.epicCombatTrackOverride as Exclude<EpicCombatTrackId, 'auto_epic'>)
      : null;

    const targetEl = overrideKey
      ? this.getOrCreateEpicTrackElement(overrideKey)
      : this.getOrCreateMusicElement(targetMood);
    if (!targetEl) return;

    const token = ++this.musicTransitionToken;
    const baseVol = overrideKey
      ? EPIC_COMBAT_MUSIC_TRACKS[overrideKey].baseVolume
      : (MUSIC_BASE_VOLUME_BY_MOOD[targetMood] ?? 0.4);
    const targetVol = Math.max(
      0,
      Math.min(0.92, baseVol * this.musicVolumeScale * this.musicDuckScale * this.impactDuckScale)
    );
    const baseRate = overrideKey
      ? EPIC_COMBAT_MUSIC_TRACKS[overrideKey].playbackRate
      : (MUSIC_PLAYBACK_RATE_BY_MOOD[targetMood] ?? 1.0);
    try {
      targetEl.playbackRate =
        this.criticalLowLpActive && targetMood !== 'menu_egyptian'
          ? Math.min(1.24, baseRate * 1.08)
          : baseRate;
    } catch {
      // ignore
    }

    if (!targetEl.paused && Math.abs(targetEl.volume - targetVol) <= 0.015) {
      return;
    }

    const playPromise = targetEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (token !== this.musicTransitionToken) return;
          this.crossfadeToElement(targetEl, targetVol, token);
        })
        .catch(() => {
          // Will automatically retry on next pointerdown/keydown or watchdog tick
        });
    } else {
      this.crossfadeToElement(targetEl, targetVol, token);
    }
  }

  private crossfadeToElement(
    activeEl: HTMLAudioElement,
    targetVol: number,
    token: number
  ): void {
    if (this.musicFadeInterval !== null) {
      window.clearInterval(this.musicFadeInterval);
    }
    this.musicFadeInterval = window.setInterval(() => {
      if (token !== this.musicTransitionToken) {
        if (this.musicFadeInterval !== null) {
          window.clearInterval(this.musicFadeInterval);
          this.musicFadeInterval = null;
        }
        return;
      }
      let done = true;
      const allElements: HTMLAudioElement[] = [];
      for (const key of ALL_MUSIC_MOODS) {
        if (this.musicElements[key]) allElements.push(this.musicElements[key]!);
      }
      for (const trackId of Object.keys(EPIC_COMBAT_MUSIC_TRACKS) as Array<
        Exclude<EpicCombatTrackId, 'auto_epic'>
      >) {
        if (this.epicTrackElements[trackId]) {
          allElements.push(this.epicTrackElements[trackId]!);
        }
      }

      for (const el of allElements) {
        const goal = el === activeEl ? targetVol : 0;
        const diff = goal - el.volume;
        if (Math.abs(diff) > 0.01) {
          el.volume = Math.max(0, Math.min(1, el.volume + diff * 0.24));
          done = false;
        } else {
          el.volume = goal;
          if (goal === 0 && !el.paused) {
            el.pause();
          }
        }
      }
      if (done && this.musicFadeInterval !== null) {
        window.clearInterval(this.musicFadeInterval);
        this.musicFadeInterval = null;
      }
    }, 50);
  }

  public setEpicCombatTrack(trackId: EpicCombatTrackId): void {
    if (this.epicCombatTrackOverride === trackId) return;
    this.epicCombatTrackOverride = trackId;
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  public getEpicCombatTrack(): EpicCombatTrackId {
    return this.epicCombatTrackOverride;
  }

  public startMenuMusic(): void {
    this.setMusicMood('menu_egyptian');
  }

  public setMusicMood(intensity: MusicIntensity): void {
    const mood = normalizeMusicMood(intensity);
    const changed = this.musicIntensity !== mood || !this.musicActive;
    this.musicIntensity = mood;
    this.musicActive = true;
    if (!this.musicEnabled || this.muted) return;
    if (changed) {
      this.applyActiveMusicTrack();
    }
  }

  public getMusicMood(): BackgroundMusicMood {
    return this.musicIntensity;
  }

  /** Smoothly ducks BGM during booster pack openings so tactile card SFX shine cleanly */
  public setMusicDucking(ducked: boolean): void {
    const next = ducked ? 0.26 : 1.0;
    if (Math.abs(this.musicDuckScale - next) < 0.01) return;
    this.musicDuckScale = next;
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  public startDuelMusic(intensity: MusicIntensity = 'player_turn'): void {
    this.setMusicMood(intensity);
  }

  public setMusicIntensity(intensity: MusicIntensity): void {
    const mood = normalizeMusicMood(intensity);
    if (this.musicIntensity === mood && this.musicActive) return;
    this.musicIntensity = mood;
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  public stopDuelMusic(): void {
    this.musicActive = false;
    this.pauseAllMusic();
  }

  // =========================================================================
  // 100% REAL WEB SFX METHODS (CLASSIC ANIME YU-GI-OH! ELECTRIC & ENERGY STYLE)
  // =========================================================================

  /** KaibaCorp high-tech mechanical button click */
  public playMechanicalClick(pitchScale = 1): void {
    this.playWebSfx('sfx_ui_click', {
      volume: 0.46,
      rate: Math.max(0.75, Math.min(1.45, pitchScale)),
      jitter: 0.04,
      maxDuration: 0.24,
    });
  }

  /** Crisp laminated paper card slide / glide (replaces harsh raw slide sample) */
  public playCardSlide(pitchScale = 1): void {
    const now = performance.now();
    if (now - this.lastCardSlideTime < 65) return;
    this.lastCardSlideTime = now;
    const rate = Math.max(0.9, Math.min(1.3, pitchScale * 1.18));
    this.playProcessedPackSfx('sfx_card_flip', {
      volume: 0.36,
      startRate: rate,
      endRate: rate * 0.88,
      maxDuration: 0.14,
      filterType: 'bandpass',
      startFreq: 1450,
      endFreq: 850,
      filterQ: 1.1,
    });
  }

  /** Crisp paper card draw + subtle tactile snap into hand */
  public playCardDraw(): void {
    this.playProcessedPackSfx('sfx_card_flip', {
      volume: 0.46,
      startRate: 1.24,
      endRate: 1.02,
      maxDuration: 0.16,
      filterType: 'bandpass',
      startFreq: 950,
      endFreq: 1850,
      filterQ: 1.0,
    });
    this.playProcessedPackSfx('sfx_card_slam', {
      volume: 0.24,
      startRate: 1.42,
      endRate: 1.18,
      maxDuration: 0.1,
      delayMs: 50,
      filterType: 'lowpass',
      startFreq: 1250,
    });
  }

  /**
   * Deep Solid-Vision Holographic Breath + KaibaCorp Console Boot Sequence (Game Launch).
   * Warm low-end air swell + crisp dual mechanical console lock-in + velvety sub-bass anchor.
   */
  public playGameLaunch(): void {
    this.unlockAudio();
    // 1. Deep Solid-Vision holographic air swell opening smoothly from 120Hz -> 480Hz
    this.playProcessedPackSfx('sfx_mystic_rumble', {
      volume: 0.42,
      startRate: 0.68,
      endRate: 0.94,
      maxDuration: 0.72,
      pan: 0,
      filterType: 'lowpass',
      startFreq: 140,
      endFreq: 520,
      filterQ: 0.9,
    });
    // 2. Soft filtered holographic projection breath
    this.playProcessedPackSfx('sfx_pack_tear', {
      volume: 0.24,
      startRate: 0.58,
      endRate: 0.88,
      maxDuration: 0.42,
      delayMs: 40,
      pan: -0.18,
      filterType: 'bandpass',
      startFreq: 320,
      endFreq: 920,
      filterQ: 1.0,
    });
    // 3. Crisp dual KaibaCorp console activation clicks
    this.playProcessedPackSfx('sfx_ui_click', {
      volume: 0.34,
      startRate: 0.88,
      maxDuration: 0.14,
      delayMs: 95,
      pan: -0.15,
      filterType: 'lowpass',
      startFreq: 2100,
    });
    this.playProcessedPackSfx('sfx_ui_click', {
      volume: 0.4,
      startRate: 1.16,
      maxDuration: 0.16,
      delayMs: 185,
      pan: 0.15,
      filterType: 'lowpass',
      startFreq: 2400,
    });
    // 4. Warm velvety sub-bass console lock-in
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.44,
      startRate: 0.62,
      endRate: 0.48,
      maxDuration: 0.34,
      delayMs: 175,
      pan: 0,
      filterType: 'lowpass',
      startFreq: 150,
    });
  }

  /** Clean KaibaCorp Holographic Shutter Menu Transition (velvety filtered sweep, zero screechy beeps) */
  public playHoloCurtain(): void {
    this.playProcessedPackSfx('sfx_card_flip', {
      volume: 0.28,
      startRate: 0.78,
      endRate: 1.12,
      maxDuration: 0.22,
      pan: 0,
      filterType: 'bandpass',
      startFreq: 420,
      endFreq: 1180,
      filterQ: 0.95,
    });
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.24,
      startRate: 0.68,
      endRate: 0.54,
      maxDuration: 0.18,
      delayMs: 25,
      pan: 0,
      filterType: 'lowpass',
      startFreq: 145,
    });
    this.playProcessedPackSfx('sfx_ui_click', {
      volume: 0.28,
      startRate: 1.06,
      maxDuration: 0.14,
      delayMs: 35,
      filterType: 'lowpass',
      startFreq: 1900,
    });
  }

  /** Diagonal Lightning Slash on Turn & Phase Changes (Classic Anime Electric Surge) */
  public playPhaseLightningSlash(isPlayerTurn = true): void {
    this.playWebSfx('sfx_electric_surge', {
      volume: 0.48,
      rate: isPlayerTurn ? 1.12 : 0.94,
      maxDuration: 0.72,
    });
    this.playWebSfx('sfx_turn_shift', {
      volume: 0.42,
      rate: isPlayerTurn ? 1.06 : 0.92,
      maxDuration: 0.65,
      delayMs: 35,
    });
  }

  /** Sleek non-trumpet anime electric impact + phase whoosh for the Master Duel Turn Banner */
  public playTurnBanner(isPlayerTurn: boolean): void {
    this.playWebSfx('sfx_turn_shift', {
      volume: 0.52,
      rate: isPlayerTurn ? 1.06 : 0.88,
      jitter: 0.02,
      maxDuration: 0.85,
    });
    this.playWebSfx('sfx_electric_surge', {
      volume: 0.48,
      rate: isPlayerTurn ? 1.08 : 0.9,
      maxDuration: 0.95,
      delayMs: 30,
    });
    this.playWebSfx('sfx_cinematic_hit', {
      volume: 0.38,
      rate: isPlayerTurn ? 1.08 : 0.86,
      jitter: 0.02,
      maxDuration: 0.9,
      delayMs: 60,
    });
  }

  /**
   * Mob Psycho 100 Percentage Counter Sound Signature during LP drain!
   * Rapid-fire high-tension psychic telemetry clicks (34ms–52ms cadence) with rising resonant frequency
   * (1780 Hz -> 3000 Hz) + telekinetic static tremor + psychic overtone as the counter rolls.
   */
  public playLpTick(progress01 = 0, isCritical = false): void {
    const now = performance.now();
    if (now - this.lastLpTickTime < 28) return;
    this.lastLpTickTime = now;

    const params = computeMobPsychoCounterTickParams(progress01, isCritical);

    // 1. Primary Mob Psycho 100 razor-sharp digital telemetry counter blip
    this.playProcessedPackSfx('sfx_mob_counter_tick', {
      volume: params.tickVolume,
      startRate: params.tickRate,
      endRate: params.tickRate * 1.07,
      maxDuration: 0.052,
      filterType: 'bandpass',
      startFreq: params.filterFreqHz,
      endFreq: params.filterFreqHz + 340,
      filterQ: params.filterQ,
    });

    // 2. Telekinetic psychic energy static crackling behind the spinning digits
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: params.psychicStaticVolume,
      startRate: 1.32 + Math.max(0, Math.min(1, progress01)) * 0.36,
      endRate: 1.48 + Math.max(0, Math.min(1, progress01)) * 0.36,
      maxDuration: 0.056,
      filterType: 'bandpass',
      startFreq: 1150 + Math.round(progress01 * 950),
      endFreq: 1850 + Math.round(progress01 * 950),
      filterQ: 2.1,
    });

    // 3. Piercing psychic tension overtone as the counter approaches 100% of the drop
    if (params.psychicOvertoneVolume > 0) {
      this.playWebSfx('sfx_critical_beep', {
        volume: params.psychicOvertoneVolume,
        rate: 1.24 + Math.max(0, Math.min(1, progress01)) * 0.32,
        jitter: 0.008,
        maxDuration: 0.054,
      });
    }
  }

  /**
   * Mob Psycho 100% Psychic Lock-In Impact when the LP counter locks onto the final number:
   * Heavy telekinetic sub-bass drop + psychic electric fracture + high-tension resonance lock.
   */
  public playLpCountdownFinish(isLethal = false, isCritical = false): void {
    // 1. Heavy psychic telekinetic sub-bass thud
    this.playWebSfx('sfx_heavy_punch', {
      volume: isLethal ? 0.66 : 0.48,
      rate: isLethal ? 0.52 : 0.64,
      maxDuration: 0.42,
    });
    // 2. Sharp psychic shockwave snap
    this.playWebSfx('sfx_cinematic_hit', {
      volume: isLethal ? 0.62 : 0.44,
      rate: isLethal ? 0.78 : 0.94,
      maxDuration: 0.55,
      delayMs: 15,
    });
    // 3. Telekinetic discharge crackle
    this.playWebSfx('sfx_electric_surge', {
      volume: isLethal || isCritical ? 0.48 : 0.34,
      rate: isLethal ? 1.18 : 1.28,
      maxDuration: 0.45,
      delayMs: 25,
    });
    // 4. Counter stabilization resonance
    this.playWebSfx('sfx_power_up', {
      volume: isLethal ? 0.52 : 0.38,
      rate: isLethal ? 0.64 : 0.84,
      maxDuration: 0.48,
      delayMs: 35,
    });
    if (isCritical || isLethal) {
      this.playCriticalLpAlert();
    }
  }

  /**
   * Rapid-fire Mob Psycho 100 percentage counter burst on initial LP damage trigger
   * before/alongside the continuous digital countdown.
   */
  public playLpDecompress(isCritical = false, delayOffsetMs = 0): void {
    const tickCount = isCritical ? 14 : 11;
    for (let i = 0; i < tickCount; i++) {
      const progress01 = i / Math.max(1, tickCount - 1);
      const params = computeMobPsychoCounterTickParams(progress01, isCritical);
      this.playProcessedPackSfx('sfx_mob_counter_tick', {
        volume: params.tickVolume * 0.92,
        startRate: params.tickRate,
        endRate: params.tickRate * 1.06,
        maxDuration: 0.048,
        delayMs: delayOffsetMs + i * 34,
        filterType: 'bandpass',
        startFreq: params.filterFreqHz,
        endFreq: params.filterFreqHz + 300,
        filterQ: params.filterQ,
      });
    }
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: isCritical ? 0.34 : 0.24,
      startRate: 1.25,
      endRate: 1.62,
      maxDuration: 0.38,
      delayMs: delayOffsetMs,
      filterType: 'bandpass',
      startFreq: 1100,
      endFreq: 2600,
      filterQ: 1.7,
    });
    if (isCritical) {
      window.setTimeout(() => {
        if (!this.muted) this.playCriticalLpAlert();
      }, delayOffsetMs + tickCount * 34 + 60);
    }
  }

  /** Critical < 2000 LP KaibaCorp Duel Disk Warning Beep */
  public playCriticalLpAlert(): void {
    this.playWebSfx('sfx_critical_beep', {
      volume: 0.56,
      rate: 1.05,
      maxDuration: 0.62,
    });
    this.playWebSfx('sfx_critical_beep', {
      volume: 0.5,
      rate: 1.14,
      maxDuration: 0.55,
      delayMs: 240,
    });
  }

  /** Electric discharge + deep mystic rumble on monster hologram summons */
  public playHoloSummon(level = 4, isSpecial = false, zoneIndex?: number): void {
    this.playWebSfx('sfx_card_slam', { volume: 0.54, zoneIndex, maxDuration: 0.48 });
    this.playWebSfx('sfx_electric_surge', {
      volume: isSpecial || level >= 7 ? 0.58 : 0.46,
      rate: isSpecial ? 1.04 : 1.12,
      zoneIndex,
      maxDuration: 1.1,
      delayMs: 35,
    });
    this.playWebSfx('sfx_mystic_rumble', {
      volume: isSpecial || level >= 7 ? 0.62 : 0.44,
      rate: level >= 7 ? 0.86 : 0.98,
      zoneIndex,
      maxDuration: isSpecial || level >= 7 ? 1.45 : 0.95,
      delayMs: 60,
    });
    if (isSpecial || level >= 7) {
      this.playWebSfx('sfx_lightning', {
        volume: 0.5,
        zoneIndex,
        maxDuration: 1.35,
        delayMs: 95,
      });
    }
  }

  /** Monumental Egyptian God / Cosmic Summon with thunder, electric discharge, deep mystic rumble & BGM ducking */
  public playDivineSummon(zoneIndex?: number): void {
    this.triggerImpactDucking('god');
    this.playWebSfx('sfx_mystic_rumble', { volume: 0.72, rate: 0.78, zoneIndex, maxDuration: 1.9 });
    this.playWebSfx('sfx_lightning', { volume: 0.62, zoneIndex, maxDuration: 1.75, delayMs: 45 });
    this.playWebSfx('sfx_electric_surge', { volume: 0.58, rate: 0.9, zoneIndex, maxDuration: 1.5, delayMs: 95 });
    this.playWebSfx('sfx_cinematic_hit', { volume: 0.64, rate: 0.84, zoneIndex, maxDuration: 1.7, delayMs: 130 });
  }

  /**
   * Bespoke AAAAA Extra Deck Summon Signature Choreography (FUSION / SYNCHRO / XYZ / LINK / RITUAL):
   * Every summoning mechanic has its own unmistakable stereo acoustic identity + BGM impact ducking!
   */
  public playExtraDeckSummon(category: ExtraSummonCategory, zoneIndex?: number): void {
    const plan = computeExtraSummonAudioPlan(category);
    this.triggerImpactDucking(plan.duckSeverity);
    const basePan =
      zoneIndex !== undefined ? Math.max(-0.6, Math.min(0.6, ((zoneIndex - 2) / 2) * 0.6)) : 0;

    for (const layer of plan.layers) {
      const startPan = Math.max(-0.92, Math.min(0.92, basePan + layer.panOffset));
      const endPan = Math.max(-0.92, Math.min(0.92, basePan));
      this.playProcessedCombatSfx(layer.assetKey, {
        volume: layer.volume,
        startRate: layer.startRate,
        endRate: layer.endRate,
        filterType: layer.filterType,
        startFreq: layer.startFreq,
        endFreq: layer.endFreq,
        q: layer.q,
        startPan,
        endPan,
        duration: layer.durationSec,
        delayMs: layer.delayMs,
      });
    }
  }

  /**
   * Bespoke AAAAA Millennium Power Acoustic Ceremony:
   * - 'destiny_draw' (Cœur des Cartes): Sacred Millennium Eye sub-anchor + 5-note golden ascending crystal arpeggio + card snap
   * - 'solid_vision_overdrive' (Surcharge Solid-Vision): Dual KaibaCorp turbine spin-up + plasma railgun surge + stereo sonic boom
   */
  public playMillenniumPower(powerId: 'destiny_draw' | 'solid_vision_overdrive' = 'destiny_draw'): void {
    this.triggerImpactDucking('god');

    if (powerId === 'solid_vision_overdrive') {
      // Twin turbine spin-up L/R converging to center
      this.playProcessedCombatSfx('sfx_power_up', {
        volume: 0.72,
        startRate: 0.66,
        endRate: 1.78,
        filterType: 'bandpass',
        startFreq: 320,
        endFreq: 4800,
        q: 2.2,
        startPan: -0.75,
        endPan: 0,
        duration: 0.78,
      });
      this.playProcessedCombatSfx('sfx_laser', {
        volume: 0.66,
        startRate: 0.84,
        endRate: 1.64,
        filterType: 'bandpass',
        startFreq: 750,
        endFreq: 4200,
        q: 1.8,
        startPan: 0.75,
        endPan: 0,
        duration: 0.72,
        delayMs: 55,
      });
      // Dual stereo sonic boom & plasma overload discharge
      this.playProcessedCombatSfx('sfx_heavy_punch', {
        volume: 0.88,
        startRate: 0.5,
        endRate: 0.34,
        filterType: 'lowpass',
        startFreq: 240,
        endFreq: 72,
        startPan: 0,
        duration: 0.72,
        delayMs: 280,
      });
      this.playProcessedCombatSfx('sfx_lightning_blast', {
        volume: 0.76,
        startRate: 1.06,
        endRate: 0.82,
        startPan: -0.35,
        endPan: 0.35,
        duration: 1.05,
        delayMs: 300,
      });
      return;
    }

    // Cœur des Cartes (Destiny Draw): Deep golden Millennium Eye resonance + sacred 5-note stereo crystal arpeggio
    this.playProcessedCombatSfx('sfx_mystic_rumble', {
      volume: 0.76,
      startRate: 0.62,
      endRate: 0.94,
      filterType: 'lowpass',
      startFreq: 160,
      endFreq: 780,
      startPan: 0,
      duration: 1.35,
    });
    const destinyNotes = [
      { rate: 1.0, delay: 40, pan: -0.68 },
      { rate: 1.189, delay: 130, pan: -0.34 },
      { rate: 1.498, delay: 220, pan: 0 },
      { rate: 1.782, delay: 310, pan: 0.34 },
      { rate: 2.0, delay: 405, pan: 0.68 },
    ];
    for (const n of destinyNotes) {
      this.playProcessedCombatSfx('sfx_crystal_chime', {
        volume: 0.56,
        startRate: n.rate,
        endRate: n.rate * 1.03,
        startPan: n.pan,
        duration: 0.85,
        delayMs: n.delay,
      });
    }
    this.playProcessedCombatSfx('sfx_electric_surge', {
      volume: 0.54,
      startRate: 1.05,
      endRate: 1.48,
      filterType: 'highpass',
      startFreq: 1100,
      startPan: 0,
      duration: 0.65,
      delayMs: 260,
    });
  }

  /** Golden 3-note jewel fanfare when unlocking or claiming a Pharaoh Achievement Trophy */
  public playAchievementUnlock(): void {
    this.playProcessedCombatSfx('sfx_heavy_punch', {
      volume: 0.42,
      startRate: 0.72,
      endRate: 0.54,
      filterType: 'lowpass',
      startFreq: 170,
      duration: 0.28,
    });
    const notes = [
      { rate: 1.0, delay: 15, pan: -0.42 },
      { rate: 1.26, delay: 95, pan: 0 },
      { rate: 1.498, delay: 185, pan: 0.42 },
    ];
    for (const n of notes) {
      this.playProcessedCombatSfx('sfx_crystal_chime', {
        volume: 0.54,
        startRate: n.rate,
        startPan: n.pan,
        duration: 0.85,
        delayMs: n.delay,
      });
    }
  }

  /** Classic Anime Spell Activation (pure energy + crystalline resonance) */
  public playSpellActivate(zoneIndex?: number): void {
    this.playWebSfx('sfx_magic', { volume: 0.58, zoneIndex, maxDuration: 1.2 });
    this.playWebSfx('sfx_electric_surge', {
      volume: 0.42,
      rate: 1.18,
      zoneIndex,
      maxDuration: 0.85,
      delayMs: 45,
    });
    this.playWebSfx('sfx_crystal_chime', {
      volume: 0.4,
      rate: 1.06,
      zoneIndex,
      maxDuration: 0.85,
      delayMs: 80,
    });
  }

  /** Classic Anime Trap Activation (alert + electric clash) */
  public playTrapActivate(zoneIndex?: number): void {
    this.playWebSfx('sfx_trap_alert', { volume: 0.6, zoneIndex, maxDuration: 1.1 });
    this.playWebSfx('sfx_electric_surge', {
      volume: 0.48,
      rate: 1.05,
      zoneIndex,
      maxDuration: 0.85,
      delayMs: 55,
    });
    this.playWebSfx('sfx_clash', { volume: 0.46, zoneIndex, maxDuration: 0.65, delayMs: 95 });
  }

  /** Metallic Sword Slash + Clash SFX */
  public playSwordSlash(zoneIndex?: number): void {
    this.playWebSfx('sfx_sword', { volume: 0.66, zoneIndex, maxDuration: 0.88 });
    this.playWebSfx('sfx_clash', { volume: 0.52, zoneIndex, maxDuration: 0.65, delayMs: 55 });
  }

  /** Pure Energy / Plasma Laser Blast SFX */
  public playLaserBlast(zoneIndex?: number): void {
    this.playWebSfx('sfx_laser', { volume: 0.58, zoneIndex, maxDuration: 0.95 });
    this.playWebSfx('sfx_electric_surge', { volume: 0.46, rate: 1.12, zoneIndex, maxDuration: 0.8, delayMs: 35 });
  }

  /** Classic Anime Thunder / Electric Lightning Strike SFX */
  public playLightningStrike(zoneIndex?: number): void {
    this.playWebSfx('sfx_lightning', { volume: 0.64, zoneIndex, maxDuration: 1.45 });
    this.playWebSfx('sfx_electric_surge', { volume: 0.52, zoneIndex, maxDuration: 1.1, delayMs: 40 });
  }

  /** Crystalline Glass Shatter + Electric Dispersion when a monster is destroyed */
  public playGlassShatter(zoneIndex?: number): void {
    this.playWebSfx('sfx_glass', { volume: 0.66, zoneIndex, maxDuration: 1.3 });
    this.playWebSfx('sfx_explosion', { volume: 0.48, rate: 1.05, zoneIndex, maxDuration: 1.05, delayMs: 45 });
  }

  /** Layered classic anime combat strike: metallic sword slash / lightning energy + heavy explosion */
  public playAttackImpact(
    heavy = false,
    targetZoneIndex?: number,
    style: 'sword' | 'laser' | 'lightning' = 'sword'
  ): void {
    if (style === 'sword') {
      this.playSwordSlash(targetZoneIndex);
    } else if (style === 'lightning') {
      this.playLightningStrike(targetZoneIndex);
    } else {
      this.playLaserBlast(targetZoneIndex);
    }

    this.playWebSfx('sfx_electric_surge', {
      volume: heavy ? 0.56 : 0.42,
      rate: heavy ? 0.96 : 1.12,
      zoneIndex: targetZoneIndex,
      maxDuration: 0.9,
      delayMs: 35,
    });

    this.playWebSfx('sfx_heavy_punch', {
      volume: heavy ? 0.68 : 0.5,
      rate: heavy ? 0.9 : 1.06,
      zoneIndex: targetZoneIndex,
      maxDuration: 0.78,
      delayMs: 55,
    });

    this.playWebSfx('sfx_explosion', {
      volume: heavy ? 0.68 : 0.46,
      rate: heavy ? 0.88 : 1.05,
      zoneIndex: targetZoneIndex,
      maxDuration: heavy ? 1.55 : 1.0,
      delayMs: 85,
    });
  }

  /** Dramatic Slow-Motion Lethal Final Blow Audio Signature with Deep BGM Ducking */
  public playLethalSlowMoImpact(): void {
    this.triggerImpactDucking('lethal');
    this.playWebSfx('sfx_mystic_rumble', { volume: 0.72, rate: 0.68, maxDuration: 1.8 });
    this.playWebSfx('sfx_lightning', { volume: 0.66, rate: 0.82, maxDuration: 1.7, delayMs: 45 });
    this.playWebSfx('sfx_explosion', { volume: 0.7, rate: 0.74, maxDuration: 1.8, delayMs: 110 });
  }

  /** Crystalline Chime for boosters & rare card glints */
  public playCrystalChime(pitchScale = 1): void {
    this.playWebSfx('sfx_crystal_chime', {
      volume: 0.54,
      rate: Math.max(0.8, Math.min(1.35, pitchScale)),
      maxDuration: 1.25,
    });
  }

  /**
   * Plays a processed Web Audio buffer with dynamic pitch sweep and resonant filter sweep
   * (used for progressive tension risers, sub-bass shockwaves, and stereo crystal chords).
   */
  private playProcessedPackSfx(
    key: SfxAssetKey,
    opts: {
      volume: number;
      startRate: number;
      endRate?: number;
      maxDuration: number;
      delayMs?: number;
      pan?: number;
      filterType?: BiquadFilterType;
      startFreq?: number;
      endFreq?: number;
      filterQ?: number;
    }
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    const trigger = () => {
      if (this.muted) return;
      const vol = Math.max(0, Math.min(1, opts.volume * this.sfxVolumeScale));
      const ctx = this.ensureContext();
      const buffer = this.bufferCache.get(key);

      if (ctx && ctx.state === 'running' && buffer) {
        try {
          const now = ctx.currentTime;
          const dur = Math.min(opts.maxDuration, buffer.duration / Math.max(0.4, opts.startRate));
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.playbackRate.setValueAtTime(opts.startRate, now);
          if (opts.endRate !== undefined && opts.endRate !== opts.startRate) {
            src.playbackRate.exponentialRampToValueAtTime(
              Math.max(0.25, opts.endRate),
              now + Math.max(0.08, dur)
            );
          }

          let tailNode: AudioNode = src;
          if (opts.filterType && opts.startFreq) {
            const filter = ctx.createBiquadFilter();
            filter.type = opts.filterType;
            filter.Q.value = opts.filterQ ?? 1.4;
            filter.frequency.setValueAtTime(opts.startFreq, now);
            if (opts.endFreq && opts.endFreq !== opts.startFreq) {
              filter.frequency.exponentialRampToValueAtTime(
                Math.max(40, opts.endFreq),
                now + Math.max(0.08, dur)
              );
            }
            tailNode.connect(filter);
            tailNode = filter;
          }

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.035, dur * 0.15));
          const fadeStart = Math.max(0.05, dur - 0.14);
          gain.gain.setValueAtTime(vol, now + fadeStart);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          tailNode.connect(gain);

          const dest = this.masterBus ?? ctx.destination;
          if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
            const panner = ctx.createStereoPanner();
            panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, opts.pan)), now);
            gain.connect(panner);
            panner.connect(dest);
          } else {
            gain.connect(dest);
          }

          this.activePackSources.add(src);
          src.onended = () => {
            this.activePackSources.delete(src);
          };
          src.start(now);
          src.stop(now + dur + 0.02);
          return;
        } catch {
          // fallback below
        }
      }

      void this.decodeBuffer(key);
      this.playHtmlAssetFallback(key, vol, opts.startRate, opts.maxDuration, true);
    };

    if (opts.delayMs && opts.delayMs > 0) {
      const t = window.setTimeout(() => {
        this.activePackTimers.delete(t);
        trigger();
      }, opts.delayMs);
      this.activePackTimers.add(t);
    } else {
      trigger();
    }
  }

  /**
   * BOOSTER PORTAL ARRIVAL (~0.68s - 0.92s, zero trumpets):
   * Dimensional portal whoosh + subtle sub-bass pressure on UR/SHR packs.
   */
  public playPackAppear(highestRarity: 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN' = 'SR'): void {
    this.stopActivePackSounds();
    const isApex = highestRarity === 'SHR' || highestRarity === 'FAN';
    // 1. Sleek velvety foil air-sweep (clean low-pass shaped paper/foil air rush)
    this.playProcessedPackSfx('sfx_pack_tear', {
      volume: 0.32,
      startRate: 0.88,
      endRate: 1.14,
      maxDuration: 0.24,
      filterType: 'lowpass',
      startFreq: 480,
      endFreq: 1750,
    });
    // 2. Crisp physical pack drop-lock
    this.playProcessedPackSfx('sfx_card_slam', {
      volume: 0.36,
      startRate: 1.06,
      endRate: 0.9,
      maxDuration: 0.16,
      delayMs: 75,
      filterType: 'lowpass',
      startFreq: 960,
    });
    // 3. Soft deep velvet weight underneath
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: highestRarity === 'UR' || isApex ? 0.5 : 0.32,
      startRate: 0.62,
      endRate: 0.48,
      maxDuration: 0.34,
      delayMs: 65,
      filterType: 'lowpass',
      startFreq: 185,
    });
  }

  /**
   * REALISTIC FOIL TEAR TICK ON UNZIP (velocity & progress reactive, crystal sparkle near end, zero overlap)
   */
  public playZipperTick(progressPct: number, velocity = 1): void {
    const now = performance.now();
    if (now - this.lastZipTickTime < 72) return;
    this.lastZipTickTime = now;
    const ratio = Math.max(0, Math.min(1, progressPct / 100));
    const velBoost = Math.max(0.85, Math.min(1.35, velocity));

    this.playProcessedPackSfx('sfx_pack_tear', {
      volume: 0.42 + ratio * 0.28,
      startRate: (0.9 + ratio * 0.48) * velBoost,
      endRate: (1.02 + ratio * 0.54) * velBoost,
      maxDuration: 0.19,
      pan: (ratio - 0.5) * 1.1,
      filterType: 'highpass',
      startFreq: 680 + ratio * 520,
    });

    if (ratio > 0.58) {
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.22 + (ratio - 0.58) * 0.35,
        startRate: 1.12 + ratio * 0.38,
        maxDuration: 0.24,
        pan: (ratio - 0.5) * 1.2,
      });
    }
  }

  /** Crisp single physical foil tear (0.38s) */
  public playPackTear(): void {
    this.stopActivePackSounds();
    this.playWebSfx('sfx_pack_tear', {
      volume: 0.72,
      maxDuration: 0.38,
      packChannel: true,
    });
  }

  /**
   * EXPLOSIVE BOOSTER BREACH (~0.95s - 1.15s, crisp foil rip + anime electric arc + sub-bass shockwave)
   */
  public playPackExplosion(highestRarity: 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN'): void {
    this.stopActivePackSounds();
    const isHigh = highestRarity === 'FAN' || highestRarity === 'SHR' || highestRarity === 'UR';

    // 1. Crisp metallic foil tear
    this.playProcessedPackSfx('sfx_pack_tear', {
      volume: 0.78,
      startRate: 0.96,
      endRate: 1.28,
      maxDuration: 0.38,
      filterType: 'highpass',
      startFreq: 520,
    });

    // 2. Classic Yu-Gi-Oh! anime electric surge bursting out of the seam
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: isHigh ? 0.74 : 0.54,
      startRate: 0.95,
      endRate: highestRarity === 'FAN' ? 1.42 : 1.32,
      maxDuration: 0.78,
      delayMs: 30,
    });

    // 3. Cinematic sub-bass shockwave impact on UR/SHR/FAN (deep punch + crystal burst)
    if (isHigh) {
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.78,
        startRate: 0.52,
        endRate: 0.38,
        maxDuration: 0.65,
        delayMs: 35,
        filterType: 'lowpass',
        startFreq: 260,
      });
      this.playProcessedPackSfx('sfx_glass', {
        volume: 0.44,
        startRate: 1.18,
        maxDuration: 0.58,
        delayMs: 55,
        pan: 0.25,
      });
    } else {
      this.playProcessedPackSfx('sfx_mystic_rumble', {
        volume: 0.56,
        startRate: 0.94,
        maxDuration: 0.72,
        delayMs: 30,
      });
    }
  }

  /**
   * Snappy, velvety card arrival snap (160ms):
   * Silky laminated paper glide + tight tactile magnetic stop + warm low-end weight (zero harsh squeak!)
   */
  public playCardWhoosh(cardIndex: number, rarity: 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN' = 'R'): void {
    this.stopActivePackSounds();
    const zoneIndex = Math.max(0, Math.min(4, cardIndex));
    const pan = (zoneIndex - 2) * 0.16;

    // 1. Fast, airy laminated card flick-glide (0..130ms)
    this.playProcessedPackSfx('sfx_card_flip', {
      volume: 0.46,
      startRate: 1.26 + cardIndex * 0.03,
      endRate: 0.98 + cardIndex * 0.02,
      maxDuration: 0.14,
      pan,
      filterType: 'bandpass',
      startFreq: 860,
      endFreq: 1750,
      filterQ: 0.95,
    });

    // 2. Crisp tactile stop-snap right as the card locks at scale 1.0 (~55ms)
    this.playProcessedPackSfx('sfx_card_slam', {
      volume: 0.34,
      startRate: 1.48,
      endRate: 1.18,
      maxDuration: 0.11,
      delayMs: 55,
      pan: pan * 0.5,
      filterType: 'bandpass',
      startFreq: 1450,
      endFreq: 680,
      filterQ: 1.15,
    });

    // 3. Subtle velvety sub-thump cushion so each card feels solid and premium
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.24,
      startRate: 0.78,
      endRate: 0.62,
      maxDuration: 0.15,
      delayMs: 52,
      pan: 0,
      filterType: 'lowpass',
      startFreq: 155,
    });

    // 4. Subtle deep energy hum tease on UR / SHR / FAN (no shrill chime!)
    if (rarity === 'UR' || rarity === 'SHR' || rarity === 'FAN') {
      this.playProcessedPackSfx('sfx_mystic_rumble', {
        volume: 0.22,
        startRate: rarity === 'FAN' ? 1.18 : rarity === 'SHR' ? 1.08 : 0.96,
        endRate: rarity === 'FAN' ? 1.32 : 1.14,
        maxDuration: 0.22,
        delayMs: 35,
        pan: -pan * 0.5,
        filterType: 'bandpass',
        startFreq: 260,
        endFreq: 560,
        filterQ: 1.4,
      });
    }
  }

  /**
   * PROGRESSIVE TENSION RISER BEFORE UR/SHR/FAN REVEAL OR FAKE-OUT UPGRADE (~0.62s - 0.88s)
   * Sweeps pitch + resonant filter upward with electric anime energy crackling!
   */
  public playPackTensionRiser(targetRarity: 'SR' | 'UR' | 'SHR' | 'FAN', isFakeOut = false): void {
    const now = performance.now();
    if (now - this.lastRiserTriggerTime < 180) return;
    this.lastRiserTriggerTime = now;
    this.stopActivePackSounds();

    const isApex = targetRarity === 'SHR' || targetRarity === 'FAN';
    const duration = targetRarity === 'FAN' ? 0.88 : targetRarity === 'SHR' ? 0.82 : isFakeOut ? 0.74 : 0.62;

    // Rising resonant energy sweep
    this.playProcessedPackSfx('sfx_power_up', {
      volume: isApex ? 0.64 : 0.52,
      startRate: 0.68,
      endRate: targetRarity === 'FAN' ? 1.76 : isApex ? 1.65 : 1.42,
      maxDuration: duration,
      filterType: 'bandpass',
      startFreq: 320,
      endFreq: 4400,
      filterQ: 2.2,
    });

    // Crackle of anime electric arcs charging up
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: isApex ? 0.58 : 0.44,
      startRate: 0.85,
      endRate: 1.52,
      maxDuration: duration * 0.92,
      delayMs: 45,
      pan: -0.25,
    });

    // Sub-bass pressure swell underneath
    this.playProcessedPackSfx('sfx_mystic_rumble', {
      volume: isApex ? 0.6 : 0.46,
      startRate: 0.72,
      endRate: 1.08,
      maxDuration: duration,
      filterType: 'lowpass',
      startFreq: 180,
      endFreq: 540,
    });
  }

  /**
   * FAKE-OUT AURA SHATTER & SURPRISE UPGRADE SOUND (crystal crack + high-voltage surge into UR/SHR/FAN!)
   */
  public playPackFakeOutUpgrade(targetRarity: 'UR' | 'SHR' | 'FAN'): void {
    this.stopActivePackSounds();
    // 1. Sharp glass/crystal fracture of the fake lower aura!
    this.playProcessedPackSfx('sfx_glass', {
      volume: 0.74,
      startRate: 1.28,
      endRate: 1.44,
      maxDuration: 0.36,
      filterType: 'highpass',
      startFreq: 950,
    });
    // 2. Rapid electric surge up-sweep straight into the reveal
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: 0.74,
      startRate: 0.95,
      endRate: targetRarity === 'FAN' ? 1.82 : targetRarity === 'SHR' ? 1.72 : 1.5,
      maxDuration: 0.56,
      delayMs: 35,
      pan: 0.2,
    });
    this.playProcessedPackSfx('sfx_power_up', {
      volume: 0.58,
      startRate: 0.9,
      endRate: 1.72,
      maxDuration: 0.52,
      delayMs: 25,
    });
  }

  /**
   * 6.5-SECOND 4-ACT MONUMENTAL AUDIO CEREMONY FOR SECRET HOLO RARE (SHR):
   * "La Brisure du Sceau Dimensionnel du Millennium"
   */
  public playShrDimensionCeremony(): void {
    this.stopActivePackSounds();
    // Act 1 (0 - 1500ms): Gravitational eclipse sub-drop + Eye of Horus resonance
    this.playProcessedPackSfx('sfx_mystic_rumble', {
      volume: 0.78,
      startRate: 0.56,
      endRate: 0.82,
      maxDuration: 1.45,
      filterType: 'lowpass',
      startFreq: 180,
      endFreq: 520,
    });
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.82,
      startRate: 0.48,
      endRate: 0.34,
      maxDuration: 0.75,
      delayMs: 40,
      filterType: 'lowpass',
      startFreq: 210,
    });

    // Act 2 (1500 - 3400ms): 7 Millennium Relics orbital lock-in chimes
    for (let i = 0; i < 7; i++) {
      const rate = 0.88 + i * 0.12;
      const pan = Math.sin((i / 7) * Math.PI * 2) * 0.75;
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.48,
        startRate: rate,
        maxDuration: 0.55,
        delayMs: 1500 + i * 240,
        pan,
      });
    }

    // Act 3 (3400 - 5200ms): Dimensional Seal Glass Shatter + Twin Lightning Rift
    this.playProcessedPackSfx('sfx_glass', {
      volume: 0.85,
      startRate: 1.16,
      endRate: 1.45,
      maxDuration: 0.85,
      delayMs: 3420,
      pan: -0.25,
    });
    this.playProcessedPackSfx('sfx_lightning_blast', {
      volume: 0.8,
      startRate: 0.96,
      endRate: 1.24,
      maxDuration: 1.25,
      delayMs: 3560,
      pan: 0.25,
    });
    this.playProcessedPackSfx('sfx_power_up', {
      volume: 0.72,
      startRate: 0.72,
      endRate: 1.68,
      maxDuration: 1.45,
      delayMs: 3650,
      filterType: 'bandpass',
      startFreq: 420,
      endFreq: 4600,
      filterQ: 1.8,
    });

    // Act 4 (5200 - 6500ms): Starlight Epiphany 4-note prismatic crown chord
    const shrCrownNotes = [
      { rate: 1.0, delay: 5200, pan: -0.6 },
      { rate: 1.26, delay: 5340, pan: -0.2 },
      { rate: 1.498, delay: 5480, pan: 0.2 },
      { rate: 1.995, delay: 5640, pan: 0.6 },
    ];
    for (const n of shrCrownNotes) {
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.64,
        startRate: n.rate,
        maxDuration: 1.1,
        delayMs: n.delay,
        pan: n.pan,
      });
    }
  }

  /**
   * 7.5-SECOND 4-ACT MONUMENTAL AUDIO CEREMONY FOR FANCARD (FAN):
   * "La Convergence de la Forge du Multivers"
   */
  public playFanMultiverseCeremony(): void {
    this.stopActivePackSounds();
    // Act 1 (0 - 1800ms): Temporal Anomaly Glitch + Chromatic Inversion Pulse
    this.playProcessedPackSfx('sfx_electric_surge', {
      volume: 0.76,
      startRate: 1.42,
      endRate: 0.64,
      maxDuration: 1.15,
      pan: -0.45,
    });
    this.playProcessedPackSfx('sfx_holo_curtain', {
      volume: 0.68,
      startRate: 0.74,
      endRate: 1.38,
      maxDuration: 1.35,
      delayMs: 320,
      pan: 0.45,
    });

    // Act 2 (1800 - 4100ms): 4D Emerald-Gold Tesseract Expansion
    this.playProcessedPackSfx('sfx_mystic_rumble', {
      volume: 0.82,
      startRate: 0.62,
      endRate: 1.18,
      maxDuration: 2.1,
      delayMs: 1820,
      filterType: 'bandpass',
      startFreq: 180,
      endFreq: 1650,
      filterQ: 1.5,
    });
    for (let i = 0; i < 6; i++) {
      this.playProcessedPackSfx('sfx_ui_click', {
        volume: 0.44,
        startRate: 0.92 + i * 0.14,
        maxDuration: 0.18,
        delayMs: 1950 + i * 310,
        pan: (i % 2 === 0 ? -1 : 1) * 0.55,
      });
    }

    // Act 3 (4100 - 6100ms): Creator's Forge Sacred Laser Engraving & Runic Lock
    this.playProcessedPackSfx('sfx_laser', {
      volume: 0.72,
      startRate: 0.86,
      endRate: 1.54,
      maxDuration: 1.4,
      delayMs: 4120,
      pan: -0.3,
    });
    this.playProcessedPackSfx('sfx_magic_sweep', {
      volume: 0.76,
      startRate: 0.82,
      endRate: 1.72,
      maxDuration: 1.65,
      delayMs: 4380,
      pan: 0.3,
    });

    // Act 4 (6100 - 7500ms): Multiverse Relic Supernova & 5-Note Celestial Harmonic Cascade
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.92,
      startRate: 0.44,
      endRate: 0.3,
      maxDuration: 0.88,
      delayMs: 6100,
      filterType: 'lowpass',
      startFreq: 210,
    });
    const fanNotes = [
      { rate: 1.0, delay: 6140, pan: -0.7 },
      { rate: 1.26, delay: 6260, pan: -0.35 },
      { rate: 1.498, delay: 6390, pan: 0.0 },
      { rate: 1.888, delay: 6530, pan: 0.35 },
      { rate: 2.245, delay: 6680, pan: 0.7 },
    ];
    for (const n of fanNotes) {
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.68,
        startRate: n.rate,
        maxDuration: 1.15,
        delayMs: n.delay,
        pan: n.pan,
      });
    }
  }

  /**
   * DYNAMIC ONE-BY-ONE CARD REVEAL SOUND DESIGN (ZERO TRUMPETS, ZERO OVERLAP):
   * - N: Crisp physical paper card snap + subtle holographic impulse + warm gentle low-end bass!
   * - R: Snappy paper flip + luminous single crystal chime + subtle sheen
   * - SR: Energetic anime spark + 2-note crystalline fifth chord
   * - UR: Heavy cinematic sub-bass shockwave + anime electric arc + 3-note Golden Crystal Chord
   * - SHR: Massive dimensional sub-bass drop + twin lightning arcs + 4-note Prismatic Crystal Cascade
   * - FAN: Prismatic emerald-gold dimensional rift + sub-bass pulse + 5-note Celestial Harmonic Cascade
   */
  public playPackReveal(rarity: 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN', cardIndex?: number): void {
    this.stopActivePackSounds();
    const pan = cardIndex !== undefined ? Math.max(-0.45, Math.min(0.45, (cardIndex - 2) * 0.2)) : 0;

    // Base crisp physical card flip
    this.playWebSfx('sfx_card_flip', {
      volume: rarity === 'N' ? 0.74 : 0.68,
      rate: rarity === 'N' ? 1.12 : 1.0,
      maxDuration: 0.34,
      zoneIndex: cardIndex,
      packChannel: true,
    });

    if (rarity === 'N') {
      // SATISFYING SHORT MATTE BASS PULSE FOR COMMON (N) CARDS — ZERO SHRILL CHIMES!
      // 1. Tight, deep, velvety matte sub-bass thump (lowpass 145Hz -> 88Hz)
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.64,
        startRate: 0.66,
        endRate: 0.5,
        maxDuration: 0.17,
        delayMs: 6,
        pan: 0,
        filterType: 'lowpass',
        startFreq: 148,
        endFreq: 86,
        filterQ: 0.85,
      });
      // 2. Soft muted low-mid matte body snap (480Hz -> 240Hz, dry tactile card settle)
      this.playProcessedPackSfx('sfx_card_slam', {
        volume: 0.44,
        startRate: 0.94,
        endRate: 0.78,
        maxDuration: 0.12,
        delayMs: 8,
        pan: pan * 0.5,
        filterType: 'lowpass',
        startFreq: 520,
        endFreq: 240,
        filterQ: 0.75,
      });
      return;
    }

    if (rarity === 'R') {
      // SATISFYING MATTE BASS PULSE FOR RARE (R) CARDS — FULLER DUAL-PULSE LOW-END, ZERO HIGH-PITCHED CHIME!
      // 1. Primary deep matte sub-bass pulse
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.72,
        startRate: 0.7,
        endRate: 0.52,
        maxDuration: 0.21,
        delayMs: 6,
        pan: 0,
        filterType: 'lowpass',
        startFreq: 168,
        endFreq: 95,
        filterQ: 0.9,
      });
      // 2. Dry matte mid-low tactile snap
      this.playProcessedPackSfx('sfx_card_slam', {
        volume: 0.48,
        startRate: 1.02,
        endRate: 0.84,
        maxDuration: 0.14,
        delayMs: 10,
        pan: pan * 0.55,
        filterType: 'lowpass',
        startFreq: 620,
        endFreq: 290,
        filterQ: 0.85,
      });
      // 3. Subtle warm harmonic second low-end pulse (gives R a richer tactile weight than N without any shrill chime)
      this.playProcessedPackSfx('sfx_mystic_rumble', {
        volume: 0.28,
        startRate: 0.84,
        endRate: 0.72,
        maxDuration: 0.2,
        delayMs: 42,
        pan: -pan * 0.35,
        filterType: 'lowpass',
        startFreq: 240,
        endFreq: 130,
        filterQ: 0.8,
      });
      return;
    }

    if (rarity === 'SR') {
      // Super Rare: Anime energy spark + 2-note luminous crystal fifth chord (Root + 5th)
      this.playProcessedPackSfx('sfx_electric_surge', {
        volume: 0.56,
        startRate: 1.08,
        endRate: 1.24,
        maxDuration: 0.68,
        delayMs: 20,
      });
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.5,
        startRate: 1.0,
        maxDuration: 0.72,
        delayMs: 28,
        pan: -0.32,
      });
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.46,
        startRate: 1.498,
        maxDuration: 0.74,
        delayMs: 78,
        pan: 0.32,
      });
      return;
    }

    if (rarity === 'UR') {
      // ULTRA RARE: Heavy sub-bass shockwave + anime electric arc + 3-note Golden Major Crystal Chord
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.84,
        startRate: 0.52,
        endRate: 0.38,
        maxDuration: 0.68,
        delayMs: 18,
        filterType: 'lowpass',
        startFreq: 240,
      });
      this.playProcessedPackSfx('sfx_electric_surge', {
        volume: 0.72,
        startRate: 0.98,
        endRate: 1.26,
        maxDuration: 0.92,
        delayMs: 25,
      });
      // 3-note harmonic crystal triad (Root -> Major 3rd -> Perfect 5th, L / C / R stereo spread)
      const urNotes: Array<{ rate: number; delay: number; pan: number }> = [
        { rate: 1.0, delay: 32, pan: -0.42 },
        { rate: 1.26, delay: 88, pan: 0.0 },
        { rate: 1.498, delay: 146, pan: 0.42 },
      ];
      for (const n of urNotes) {
        this.playProcessedPackSfx('sfx_crystal_chime', {
          volume: 0.52,
          startRate: n.rate,
          maxDuration: 0.88,
          delayMs: n.delay,
          pan: n.pan,
        });
      }
      this.playProcessedPackSfx('sfx_glass', {
        volume: 0.36,
        startRate: 1.22,
        maxDuration: 0.54,
        delayMs: 40,
        pan: 0.18,
      });
      return;
    }

    // SECRET HOLO RARE (SHR): Full Grand Spectacle!
    // 1. Massive dimensional sub-bass shockwave drop
    this.playProcessedPackSfx('sfx_heavy_punch', {
      volume: 0.9,
      startRate: 0.46,
      endRate: 0.32,
      maxDuration: 0.82,
      delayMs: 15,
      filterType: 'lowpass',
      startFreq: 220,
    });
    this.playProcessedPackSfx('sfx_mystic_rumble', {
      volume: 0.68,
      startRate: 0.74,
      endRate: 0.62,
      maxDuration: 1.15,
      delayMs: 25,
    });

    // 2. Twin Yu-Gi-Oh! anime lightning arcs + crystal prism burst
    this.playProcessedPackSfx('sfx_lightning_blast', {
      volume: 0.74,
      startRate: 1.04,
      maxDuration: 1.08,
      delayMs: 22,
      pan: -0.22,
    });
    this.playProcessedPackSfx('sfx_glass', {
      volume: 0.48,
      startRate: 1.14,
      maxDuration: 0.65,
      delayMs: 42,
      pan: 0.28,
    });

    // 3. Prismatic Crystalline Harmonic Arpeggio (4 notes SHR, 5-note Celestial Cascade for FAN!)
    const apexNotes: Array<{ rate: number; delay: number; pan: number }> =
      rarity === 'FAN'
        ? [
            { rate: 1.0, delay: 30, pan: -0.62 },
            { rate: 1.26, delay: 78, pan: -0.3 },
            { rate: 1.498, delay: 128, pan: 0.0 },
            { rate: 1.888, delay: 182, pan: 0.3 },
            { rate: 2.245, delay: 238, pan: 0.62 },
          ]
        : [
            { rate: 1.0, delay: 34, pan: -0.55 },
            { rate: 1.26, delay: 84, pan: -0.18 },
            { rate: 1.498, delay: 136, pan: 0.18 },
            { rate: 1.995, delay: 194, pan: 0.55 },
          ];
    if (rarity === 'FAN') {
      this.playProcessedPackSfx('sfx_magic_sweep', {
        volume: 0.58,
        startRate: 0.92,
        endRate: 1.65,
        maxDuration: 0.92,
        delayMs: 36,
        filterType: 'bandpass',
        startFreq: 540,
        endFreq: 4200,
        filterQ: 1.6,
      });
    }
    for (const n of apexNotes) {
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: rarity === 'FAN' ? 0.58 : 0.54,
        startRate: n.rate,
        maxDuration: 0.96,
        delayMs: n.delay,
        pan: n.pan,
      });
    }
  }

  /** Grand AAAAA Match Finish Ceremony (zero trumpets: stereo harmonic victory cascade vs holographic collapse defeat) */
  public playMatchResult(victory: boolean): void {
    this.setCriticalLowLpState(false);
    this.triggerImpactDucking('god');
    if (victory) {
      this.playProcessedCombatSfx('sfx_heavy_punch', {
        volume: 0.72,
        startRate: 0.56,
        endRate: 0.4,
        filterType: 'lowpass',
        startFreq: 210,
        duration: 0.55,
      });
      this.playProcessedCombatSfx('sfx_magic_sweep', {
        volume: 0.64,
        startRate: 0.94,
        endRate: 1.38,
        startPan: -0.45,
        endPan: 0.45,
        duration: 1.35,
        delayMs: 30,
      });
      const victoryChord = [
        { rate: 1.0, delay: 75, pan: -0.65 },
        { rate: 1.26, delay: 170, pan: -0.22 },
        { rate: 1.498, delay: 265, pan: 0.22 },
        { rate: 1.995, delay: 370, pan: 0.65 },
      ];
      for (const n of victoryChord) {
        this.playProcessedCombatSfx('sfx_crystal_chime', {
          volume: 0.6,
          startRate: n.rate,
          startPan: n.pan,
          duration: 1.25,
          delayMs: n.delay,
        });
      }
    } else {
      // Dramatic Solid-Vision hologram power-down & dimensional drop
      this.playProcessedCombatSfx('sfx_mystic_rumble', {
        volume: 0.74,
        startRate: 0.94,
        endRate: 0.36,
        filterType: 'lowpass',
        startFreq: 950,
        endFreq: 110,
        duration: 1.45,
      });
      this.playProcessedCombatSfx('sfx_glass', {
        volume: 0.54,
        startRate: 0.92,
        endRate: 0.62,
        startPan: 0,
        duration: 0.95,
        delayMs: 85,
      });
      this.playProcessedCombatSfx('sfx_heavy_punch', {
        volume: 0.68,
        startRate: 0.52,
        endRate: 0.32,
        filterType: 'lowpass',
        startFreq: 170,
        duration: 0.68,
        delayMs: 140,
      });
    }
  }

  /**
   * Optical Holo-Hum when zooming into a 3D hologram on the Duel Disk / Colosseum field.
   * Layered low optical resonance + crystalline projector shimmer + mechanical focus click.
   */
  public playHoloHumZoom(zoneIndex?: number): void {
    this.playWebSfx('sfx_holo_curtain', {
      volume: 0.48,
      rate: 0.88,
      zoneIndex,
      maxDuration: 0.65,
    });
    this.playWebSfx('sfx_power_up', {
      volume: 0.38,
      rate: 0.76,
      zoneIndex,
      maxDuration: 0.85,
      delayMs: 30,
    });
    this.playWebSfx('sfx_ui_click', {
      volume: 0.36,
      rate: 1.28,
      zoneIndex,
      maxDuration: 0.2,
      delayMs: 55,
    });
  }

  /**
   * Heavy Sub-Bass Impact on Tribute (Level 5+) and Boss / Extra Deck Summons.
   */
  public playTributeSubBassImpact(zoneIndex?: number): void {
    this.playWebSfx('sfx_cinematic_hit', {
      volume: 0.72,
      rate: 0.74,
      zoneIndex,
      maxDuration: 1.15,
    });
    this.playWebSfx('sfx_heavy_punch', {
      volume: 0.66,
      rate: 0.68,
      zoneIndex,
      maxDuration: 0.82,
      delayMs: 25,
    });
    this.playWebSfx('sfx_mystic_rumble', {
      volume: 0.68,
      rate: 0.78,
      zoneIndex,
      maxDuration: 1.25,
      delayMs: 45,
    });
  }

  /**
   * Species & Lore-Specific Monster Roar / Acoustic Signature on Summon and Attack,
   * spatialized in 3D stereo across zones 0..4.
   */
  public playMonsterRoar(
    profile:
      | 'dragon_roar'
      | 'divine_thunder'
      | 'arcane_chant'
      | 'cyber_discharge'
      | 'blade_clang'
      | 'fiend_growl',
    zoneIndex?: number
  ): void {
    switch (profile) {
      case 'divine_thunder':
        this.playWebSfx('sfx_lightning_blast', {
          volume: 0.72,
          rate: 0.82,
          zoneIndex,
          maxDuration: 1.35,
        });
        this.playWebSfx('sfx_mystic_rumble', {
          volume: 0.68,
          rate: 0.72,
          zoneIndex,
          maxDuration: 1.4,
          delayMs: 40,
        });
        break;
      case 'dragon_roar':
        this.playWebSfx('sfx_mystic_rumble', {
          volume: 0.68,
          rate: 0.76,
          zoneIndex,
          maxDuration: 1.2,
        });
        this.playWebSfx('sfx_lightning', {
          volume: 0.58,
          rate: 0.92,
          zoneIndex,
          maxDuration: 1.05,
          delayMs: 35,
        });
        this.playWebSfx('sfx_explosion', {
          volume: 0.48,
          rate: 0.84,
          zoneIndex,
          maxDuration: 0.95,
          delayMs: 70,
        });
        break;
      case 'arcane_chant':
        this.playWebSfx('sfx_magic_sweep', {
          volume: 0.62,
          rate: 0.94,
          zoneIndex,
          maxDuration: 1.05,
        });
        this.playWebSfx('sfx_crystal_chime', {
          volume: 0.46,
          rate: 0.88,
          zoneIndex,
          maxDuration: 0.95,
          delayMs: 45,
        });
        break;
      case 'cyber_discharge':
        this.playWebSfx('sfx_laser', {
          volume: 0.6,
          rate: 0.92,
          zoneIndex,
          maxDuration: 0.88,
        });
        this.playWebSfx('sfx_electric_surge', {
          volume: 0.54,
          rate: 1.15,
          zoneIndex,
          maxDuration: 0.82,
          delayMs: 30,
        });
        break;
      case 'fiend_growl':
        this.playWebSfx('sfx_mystic_rumble', {
          volume: 0.66,
          rate: 0.68,
          zoneIndex,
          maxDuration: 1.15,
        });
        this.playWebSfx('sfx_heavy_punch', {
          volume: 0.52,
          rate: 0.76,
          zoneIndex,
          maxDuration: 0.75,
          delayMs: 40,
        });
        break;
      case 'blade_clang':
      default:
        this.playWebSfx('sfx_sword', {
          volume: 0.62,
          rate: 0.98,
          zoneIndex,
          maxDuration: 0.78,
        });
        this.playWebSfx('sfx_clash', {
          volume: 0.52,
          rate: 1.04,
          zoneIndex,
          maxDuration: 0.65,
          delayMs: 40,
        });
        break;
    }
  }

  /**
   * Under 1500 LP Critical State:
   * - Starts/stops a periodic deep sub-bass double-thud heartbeat every 1350ms
   * - Accelerates active duel music playbackRate to 1.14x (restores 1.0x when >= 1500 LP or duel ends)
   */
  public setCriticalLowLpState(isUnder1500: boolean): void {
    if (this.criticalLowLpActive === isUnder1500) return;
    this.criticalLowLpActive = isUnder1500;

    // Adjust music tempo on active duel tracks (never accelerate peaceful menu ambience)
    for (const key of ALL_MUSIC_MOODS) {
      if (key === 'menu_egyptian') continue;
      const el = this.musicElements[key];
      if (el) {
        try {
          const base = MUSIC_PLAYBACK_RATE_BY_MOOD[key] ?? 1.0;
          el.playbackRate = isUnder1500 ? Math.min(1.22, base * 1.09) : base;
        } catch {
          // ignore
        }
      }
    }

    if (this.criticalHeartbeatInterval !== null) {
      window.clearInterval(this.criticalHeartbeatInterval);
      this.criticalHeartbeatInterval = null;
    }

    if (isUnder1500 && typeof window !== 'undefined') {
      const triggerHeartbeat = () => {
        if (this.muted || !this.criticalLowLpActive) return;
        // Deep double-thud ("lub-dub") using pitched-down sub-punch web asset
        this.playWebSfx('sfx_heavy_punch', {
          volume: 0.42,
          rate: 0.58,
          jitter: 0.01,
          maxDuration: 0.28,
        });
        this.playWebSfx('sfx_heavy_punch', {
          volume: 0.34,
          rate: 0.64,
          jitter: 0.01,
          maxDuration: 0.25,
          delayMs: 220,
        });
      };
      triggerHeartbeat();
      this.criticalHeartbeatInterval = window.setInterval(triggerHeartbeat, 1450);
    }
  }

  /**
   * Cinema-grade spatial Web Audio DSP processor for combat cues.
   * Uses 100% real decoded web-asset MP3 buffers shaped with pitch envelopes,
   * resonant BiquadFilter sweeps, and dynamic left-right stereo pan gliding across the stadium.
   */
  private playProcessedCombatSfx(
    key: SfxAssetKey,
    opts: {
      volume: number;
      startRate: number;
      endRate?: number;
      filterType?: BiquadFilterType;
      startFreq?: number;
      endFreq?: number;
      q?: number;
      filterGain?: number;
      startPan?: number;
      endPan?: number;
      duration: number;
      delayMs?: number;
      fadeInSec?: number;
    }
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    const trigger = () => {
      if (this.muted) return;
      const vol = Math.max(0.01, Math.min(1, opts.volume * this.sfxVolumeScale));
      const ctx = this.ensureContext();
      const buffer = this.bufferCache.get(key);

      if (ctx && ctx.state === 'running' && buffer) {
        try {
          const now = ctx.currentTime;
          const dur = Math.max(0.07, Math.min(opts.duration, buffer.duration / Math.max(0.35, Math.min(opts.startRate, opts.endRate ?? opts.startRate))));
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.playbackRate.setValueAtTime(Math.max(0.35, opts.startRate), now);
          if (opts.endRate !== undefined && Math.abs(opts.endRate - opts.startRate) > 0.01) {
            src.playbackRate.exponentialRampToValueAtTime(Math.max(0.35, opts.endRate), now + dur);
          }

          let tail: AudioNode = src;
          if (opts.filterType && opts.startFreq) {
            const filter = ctx.createBiquadFilter();
            filter.type = opts.filterType;
            filter.frequency.setValueAtTime(Math.max(25, opts.startFreq), now);
            if (opts.endFreq && Math.abs(opts.endFreq - opts.startFreq) > 5) {
              filter.frequency.exponentialRampToValueAtTime(Math.max(25, opts.endFreq), now + dur);
            }
            if (opts.q !== undefined) filter.Q.setValueAtTime(opts.q, now);
            if (opts.filterGain !== undefined) filter.gain.setValueAtTime(opts.filterGain, now);
            tail.connect(filter);
            tail = filter;
          }

          const gain = ctx.createGain();
          const fadeIn = Math.min(opts.fadeInSec ?? 0.012, dur * 0.25);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol, now + fadeIn);
          const fadeOutStart = Math.max(fadeIn + 0.02, dur * 0.72);
          gain.gain.setValueAtTime(vol, now + fadeOutStart);
          gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
          tail.connect(gain);

          const dest = this.masterBus ?? ctx.destination;
          if (typeof ctx.createStereoPanner === 'function') {
            const panner = ctx.createStereoPanner();
            const p0 = Math.max(-0.92, Math.min(0.92, opts.startPan ?? 0));
            const p1 = Math.max(-0.92, Math.min(0.92, opts.endPan ?? p0));
            panner.pan.setValueAtTime(p0, now);
            if (Math.abs(p1 - p0) > 0.02) {
              panner.pan.linearRampToValueAtTime(p1, now + dur);
            }
            gain.connect(panner);
            panner.connect(dest);
          } else {
            gain.connect(dest);
          }

          src.start(now);
          src.stop(now + dur + 0.04);
          return;
        } catch {
          // fallback below
        }
      }

      void this.decodeBuffer(key);
      this.playHtmlAssetFallback(key, vol * 0.85, opts.startRate, opts.duration);
    };

    if (opts.delayMs && opts.delayMs > 0) {
      window.setTimeout(trigger, opts.delayMs);
    } else {
      trigger();
    }
  }

  /**
   * Battle Phase Tactical Target Lock-On Laser + Electric Arc Hover Cue,
   * spatially panned to the hovered opponent zone (or center for Direct Attack).
   */
  public playTargetLockHover(zoneIndex?: number, isDirect = false): void {
    const now = performance.now();
    if (now - this.lastTargetLockTime < 140) return;
    this.lastTargetLockTime = now;

    const pan = isDirect
      ? 0
      : zoneIndex !== undefined
        ? Math.max(-0.82, Math.min(0.82, ((zoneIndex - 2) / 2) * 0.82))
        : 0;

    // Crisp tactical laser rangefinder chirp
    this.playProcessedCombatSfx('sfx_laser', {
      volume: isDirect ? 0.34 : 0.28,
      startRate: isDirect ? 1.55 : 1.75,
      endRate: isDirect ? 1.95 : 1.38,
      filterType: 'bandpass',
      startFreq: 2100,
      endFreq: isDirect ? 3800 : 3100,
      q: 3.4,
      startPan: pan,
      duration: 0.13,
      fadeInSec: 0.006,
    });

    // Subtle high-voltage electric arc crackle
    this.playProcessedCombatSfx('sfx_electric_surge', {
      volume: isDirect ? 0.24 : 0.18,
      startRate: 1.45,
      endRate: 1.18,
      filterType: 'highpass',
      startFreq: 2200,
      startPan: pan,
      duration: 0.14,
      delayMs: 28,
      fadeInSec: 0.006,
    });

    if (isDirect) {
      this.playProcessedCombatSfx('sfx_critical_beep', {
        volume: 0.24,
        startRate: 1.32,
        filterType: 'bandpass',
        startFreq: 1850,
        q: 2.2,
        startPan: 0,
        duration: 0.16,
        delayMs: 36,
      });
    }
  }

  /**
   * Wounded Defeat Cry of a destroyed monster right before its hologram shatters into shards.
   */
  public playMonsterDefeatCry(cry: DefeatedMonsterCryPlan, delayMs = 0): void {
    const bossWeight = cry.isBoss ? 0.84 : 1.0;
    switch (cry.roarProfile) {
      case 'dragon_roar':
      case 'divine_thunder':
        this.playProcessedCombatSfx('sfx_mystic_rumble', {
          volume: cry.isBoss ? 0.64 : 0.5,
          startRate: 0.92 * bossWeight,
          endRate: 0.44 * bossWeight,
          filterType: 'bandpass',
          startFreq: 950,
          endFreq: 220,
          q: 1.8,
          startPan: cry.pan,
          duration: 0.48,
          delayMs,
        });
        this.playProcessedCombatSfx('sfx_lightning', {
          volume: 0.34,
          startRate: 1.05 * bossWeight,
          endRate: 0.55 * bossWeight,
          filterType: 'lowpass',
          startFreq: 2200,
          endFreq: 380,
          startPan: cry.pan,
          duration: 0.42,
          delayMs: delayMs + 25,
        });
        break;
      case 'arcane_chant':
        this.playProcessedCombatSfx('sfx_magic_sweep', {
          volume: 0.52,
          startRate: 1.12,
          endRate: 0.48,
          filterType: 'bandpass',
          startFreq: 1650,
          endFreq: 290,
          q: 2.4,
          startPan: cry.pan,
          duration: 0.44,
          delayMs,
        });
        break;
      case 'cyber_discharge':
        this.playProcessedCombatSfx('sfx_laser', {
          volume: 0.52,
          startRate: 1.25,
          endRate: 0.38,
          filterType: 'bandpass',
          startFreq: 2400,
          endFreq: 240,
          q: 2.8,
          startPan: cry.pan,
          duration: 0.42,
          delayMs,
        });
        this.playProcessedCombatSfx('sfx_electric_surge', {
          volume: 0.36,
          startRate: 1.1,
          endRate: 0.45,
          filterType: 'highpass',
          startFreq: 1200,
          startPan: cry.pan,
          duration: 0.36,
          delayMs: delayMs + 20,
        });
        break;
      case 'fiend_growl':
        this.playProcessedCombatSfx('sfx_mystic_rumble', {
          volume: 0.56,
          startRate: 0.78,
          endRate: 0.38,
          filterType: 'lowpass',
          startFreq: 1100,
          endFreq: 190,
          startPan: cry.pan,
          duration: 0.46,
          delayMs,
        });
        break;
      case 'blade_clang':
      default:
        this.playProcessedCombatSfx('sfx_clash', {
          volume: 0.5,
          startRate: 1.05,
          endRate: 0.52,
          filterType: 'bandpass',
          startFreq: 1450,
          endFreq: 320,
          q: 2.1,
          startPan: cry.pan,
          duration: 0.38,
          delayMs,
        });
        break;
    }
  }

  /**
   * Ultra-Realistic Multi-Layer Holographic Glass Shatter (crystalline fracture + stereo shard cascade + holo collapse).
   */
  public playHoloGlassShatter(pan = 0, intensity = 0.75, delayMs = 0): void {
    const clamped = Math.max(0.35, Math.min(1, intensity));
    // Core razor-sharp glass fracture at the destroyed monster's stereo coordinate
    this.playProcessedCombatSfx('sfx_glass', {
      volume: 0.62 + clamped * 0.24,
      startRate: 1.08,
      endRate: 0.88,
      filterType: 'highpass',
      startFreq: 520,
      startPan: pan,
      duration: 0.95,
      delayMs,
      fadeInSec: 0.005,
    });
    // Left & Right flying holographic crystal shard scatter
    this.playProcessedCombatSfx('sfx_glass', {
      volume: 0.38 + clamped * 0.16,
      startRate: 1.32,
      endRate: 1.02,
      filterType: 'highpass',
      startFreq: 1650,
      startPan: Math.max(-0.88, pan - 0.42),
      endPan: -0.85,
      duration: 0.82,
      delayMs: delayMs + 48,
    });
    this.playProcessedCombatSfx('sfx_crystal_chime', {
      volume: 0.34 + clamped * 0.14,
      startRate: 1.24,
      endRate: 0.92,
      filterType: 'highpass',
      startFreq: 1800,
      startPan: Math.min(0.88, pan + 0.42),
      endPan: 0.85,
      duration: 0.78,
      delayMs: delayMs + 72,
    });
    // Low holographic emitter implosion thud
    this.playProcessedCombatSfx('sfx_explosion', {
      volume: 0.36 + clamped * 0.22,
      startRate: 0.78,
      endRate: 0.52,
      filterType: 'lowpass',
      startFreq: 380,
      endFreq: 110,
      startPan: pan,
      duration: 0.72,
      delayMs: delayMs + 20,
    });
  }

  /**
   * Returns true if a full combat choreography just fired (< 900ms ago),
   * preventing duplicate glass shatter / LP decompress double-triggers from passive React watchers.
   */
  public wasRecentCombatChoreography(): boolean {
    return performance.now() - this.lastCombatChoreographyTime < 950;
  }

  /**
   * Full Ultra-Realistic Cinematic Combat Choreography Engine:
   * 1. Spatial Attack Declaration Roar (monster lore species)
   * 2. Energy Charge-Up (or Boss Clash Overload / Direct Attack Tactical Alarm + Wind Rush)
   * 3. Unique Elemental & Signature Attack Discharge traveling left-to-right across the stadium
   * 4. Impact: Metallic DEF Shield Clang (with recoil bounce), Lethal Slow-Mo Time-Dilation, & Proportional Deep Sub-Bass Shockwave
   * 5. Wounded Defeat Cry -> Holographic Glass Shatter -> Iconic Anime LP Counter Cascade
   */
  public playCombatChoreography(plan: CombatAudioPlan): void {
    this.lastCombatChoreographyTime = performance.now();
    // Automatic cinema BGM sidechain ducking proportional to combat severity
    this.triggerImpactDucking(
      plan.isLethalSlowMo
        ? 'lethal'
        : plan.elementStyle === 'divine_cataclysm'
          ? 'god'
          : plan.isBossClash || plan.isCriticalHit
            ? 'boss'
            : 'normal'
    );
    const {
      attackerPan,
      impactPan,
      chargeDurationMs,
      impactDelayMs,
      shatterDelayMs,
      subBassIntensity,
    } = plan;
    const chargeSec = Math.max(0.18, chargeDurationMs / 1000);

    // 1. ATTACK DECLARATION — Species Roar / Cry at attacker's board zone
    const attackerZone = Math.round((attackerPan / 0.82) * 2 + 2);
    this.playMonsterRoar(plan.attackerRoar, attackerZone);

    // 2. ENERGY CHARGE-UP BEFORE IMPACT (gliding from attacker zone toward target zone)
    this.playProcessedCombatSfx('sfx_power_up', {
      volume: plan.attackerIsBoss ? 0.56 : 0.42,
      startRate: 0.76,
      endRate: plan.isBossClash ? 1.48 : 1.32,
      filterType: 'bandpass',
      startFreq: 280,
      endFreq: 3200,
      q: 1.6,
      startPan: attackerPan,
      endPan: impactPan,
      duration: chargeSec + 0.08,
      delayMs: 25,
      fadeInSec: 0.04,
    });

    this.playProcessedCombatSfx('sfx_electric_surge', {
      volume: plan.isBossClash ? 0.52 : 0.34,
      startRate: 0.88,
      endRate: 1.35,
      filterType: 'bandpass',
      startFreq: 640,
      endFreq: 3800,
      q: 1.4,
      startPan: attackerPan,
      endPan: impactPan,
      duration: chargeSec + 0.06,
      delayMs: 45,
      fadeInSec: 0.03,
    });

    // 2b. BOSS CLASH OVERLOAD (Twin stereo harmonic sub-pressure squeeze!)
    if (plan.isBossClash) {
      this.playProcessedCombatSfx('sfx_mystic_rumble', {
        volume: 0.72,
        startRate: 0.62,
        endRate: 0.98,
        filterType: 'lowpass',
        startFreq: 180,
        endFreq: 1400,
        startPan: -0.72,
        endPan: impactPan,
        duration: chargeSec + 0.22,
        delayMs: 15,
        fadeInSec: 0.05,
      });
      this.playProcessedCombatSfx('sfx_lightning_blast', {
        volume: 0.64,
        startRate: 0.84,
        endRate: 1.24,
        filterType: 'bandpass',
        startFreq: 900,
        endFreq: 4200,
        q: 1.8,
        startPan: 0.72,
        endPan: impactPan,
        duration: chargeSec + 0.16,
        delayMs: 40,
      });
    }

    // 2c. DIRECT ATTACK TACTICAL ALARM + DRAMATIC RUSHING AIR PRESSURE
    if (plan.triggersDirectAlarm) {
      this.playProcessedCombatSfx('sfx_trap_alert', {
        volume: 0.52,
        startRate: 1.16,
        endRate: 1.04,
        filterType: 'bandpass',
        startFreq: 1650,
        q: 2.0,
        startPan: 0,
        duration: 0.28,
        delayMs: 10,
      });
      this.playProcessedCombatSfx('sfx_holo_curtain', {
        volume: 0.6,
        startRate: 0.78,
        endRate: 1.42,
        filterType: 'bandpass',
        startFreq: 340,
        endFreq: 2600,
        q: 1.3,
        startPan: attackerPan,
        endPan: 0,
        duration: chargeSec + 0.14,
        delayMs: 30,
        fadeInSec: 0.04,
      });
    }

    // 3. UNIQUE ELEMENTAL & SIGNATURE ATTACK DISCHARGE
    const dischargeDelay = Math.max(40, chargeDurationMs - 30);
    switch (plan.elementStyle) {
      case 'lightning_plasma':
        this.playProcessedCombatSfx('sfx_laser', {
          volume: 0.66,
          startRate: 1.26,
          endRate: 0.82,
          filterType: 'bandpass',
          startFreq: 2600,
          endFreq: 950,
          q: 1.2,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.62,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_lightning_blast', {
          volume: 0.68,
          startRate: 1.04,
          endRate: 0.86,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.78,
          delayMs: dischargeDelay + 25,
        });
        break;

      case 'dark_void':
        this.playProcessedCombatSfx('sfx_magic_sweep', {
          volume: 0.68,
          startRate: 0.84,
          endRate: 1.18,
          filterType: 'bandpass',
          startFreq: 520,
          endFreq: 2400,
          q: 2.1,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.66,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_magic', {
          volume: 0.58,
          startRate: 0.78,
          endRate: 0.62,
          filterType: 'lowpass',
          startFreq: 1800,
          endFreq: 340,
          startPan: impactPan,
          duration: 0.75,
          delayMs: dischargeDelay + 30,
        });
        break;

      case 'inferno_fire':
        this.playProcessedCombatSfx('sfx_explosion', {
          volume: 0.68,
          startRate: 1.16,
          endRate: 0.66,
          filterType: 'bandpass',
          startFreq: 420,
          endFreq: 1550,
          q: 1.1,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.78,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_magic_sweep', {
          volume: 0.46,
          startRate: 1.12,
          endRate: 0.74,
          filterType: 'highpass',
          startFreq: 900,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.55,
          delayMs: dischargeDelay + 20,
        });
        break;

      case 'divine_cataclysm':
        this.playProcessedCombatSfx('sfx_lightning_blast', {
          volume: 0.78,
          startRate: 0.84,
          endRate: 0.66,
          startPan: -0.45,
          endPan: impactPan,
          duration: 0.95,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_lightning', {
          volume: 0.72,
          startRate: 0.92,
          endRate: 0.72,
          startPan: 0.45,
          endPan: impactPan,
          duration: 1.05,
          delayMs: dischargeDelay + 35,
        });
        break;

      case 'cyber_railgun':
        this.playProcessedCombatSfx('sfx_laser', {
          volume: 0.72,
          startRate: 1.48,
          endRate: 0.72,
          filterType: 'bandpass',
          startFreq: 3400,
          endFreq: 680,
          q: 2.2,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.48,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_electric_surge', {
          volume: 0.56,
          startRate: 1.38,
          endRate: 0.95,
          filterType: 'highpass',
          startFreq: 1400,
          startPan: impactPan,
          duration: 0.45,
          delayMs: dischargeDelay + 20,
        });
        break;

      case 'earth_quake':
        this.playProcessedCombatSfx('sfx_cinematic_hit', {
          volume: 0.74,
          startRate: 0.68,
          endRate: 0.46,
          filterType: 'lowpass',
          startFreq: 650,
          endFreq: 120,
          startPan: impactPan,
          duration: 0.88,
          delayMs: dischargeDelay,
        });
        break;

      case 'feral_impact':
        this.playProcessedCombatSfx('sfx_sword', {
          volume: 0.64,
          startRate: 0.76,
          endRate: 0.58,
          filterType: 'bandpass',
          startFreq: 950,
          endFreq: 320,
          q: 1.3,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.52,
          delayMs: dischargeDelay,
        });
        break;

      case 'wind_tempest':
      case 'aqua_surge':
        this.playProcessedCombatSfx('sfx_holo_curtain', {
          volume: 0.64,
          startRate: plan.elementStyle === 'wind_tempest' ? 1.32 : 0.88,
          endRate: 0.74,
          filterType: 'bandpass',
          startFreq: plan.elementStyle === 'wind_tempest' ? 1850 : 620,
          endFreq: 420,
          q: 1.7,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.62,
          delayMs: dischargeDelay,
        });
        break;

      case 'metallic_blade':
      default:
        this.playProcessedCombatSfx('sfx_sword', {
          volume: 0.72,
          startRate: 1.18,
          endRate: 0.9,
          startPan: attackerPan,
          endPan: impactPan,
          duration: 0.56,
          delayMs: dischargeDelay,
        });
        this.playProcessedCombatSfx('sfx_clash', {
          volume: 0.58,
          startRate: 1.12,
          endRate: 0.94,
          startPan: impactPan,
          duration: 0.48,
          delayMs: dischargeDelay + 32,
        });
        break;
    }

    // 4a. METALLIC SHIELD IMPACT ON DEFENSE-POSITION MONSTERS (with recoil bounce if blocked!)
    if (plan.isDefenseShieldHit) {
      this.playProcessedCombatSfx('sfx_clash', {
        volume: 0.78,
        startRate: 0.84,
        endRate: 0.72,
        filterType: 'peaking',
        startFreq: 2650,
        q: 4.2,
        filterGain: 8,
        startPan: impactPan,
        duration: 0.72,
        delayMs: impactDelayMs,
        fadeInSec: 0.004,
      });
      this.playProcessedCombatSfx('sfx_clash', {
        volume: 0.56,
        startRate: 1.36,
        endRate: 1.18,
        filterType: 'highpass',
        startFreq: 1900,
        startPan: impactPan,
        duration: 0.56,
        delayMs: impactDelayMs + 14,
        fadeInSec: 0.004,
      });
      if (plan.isShieldRecoil) {
        // Elastic energy ricochet rebounding back to the attacker!
        this.playProcessedCombatSfx('sfx_electric_surge', {
          volume: 0.62,
          startRate: 1.34,
          endRate: 0.72,
          filterType: 'bandpass',
          startFreq: 2400,
          endFreq: 520,
          q: 2.0,
          startPan: impactPan,
          endPan: attackerPan,
          duration: 0.55,
          delayMs: impactDelayMs + 65,
        });
      }
    }

    // 4b. LETHAL SLOW-MO TIME-DILATION + CRITICAL CRACK
    if (plan.isLethalSlowMo) {
      // Time-dilation pitch dive right into impact
      this.playProcessedCombatSfx('sfx_mystic_rumble', {
        volume: 0.84,
        startRate: 1.06,
        endRate: 0.42,
        filterType: 'lowpass',
        startFreq: 1650,
        endFreq: 130,
        startPan: impactPan,
        duration: 1.35,
        delayMs: Math.max(0, impactDelayMs - 45),
      });
      // Razor critical snap
      this.playProcessedCombatSfx('sfx_lightning_blast', {
        volume: 0.82,
        startRate: 1.32,
        endRate: 0.68,
        startPan: impactPan,
        duration: 0.85,
        delayMs: impactDelayMs + 10,
      });
      // Colossal slow-mo cinema detonation
      this.playProcessedCombatSfx('sfx_explosion', {
        volume: 0.88,
        startRate: 0.62,
        endRate: 0.42,
        filterType: 'lowpass',
        startFreq: 980,
        endFreq: 150,
        startPan: 0,
        duration: 1.55,
        delayMs: impactDelayMs + 55,
      });
    }

    // 4c. PROPORTIONAL CINEMA DEEP SUB-BASS SHOCKWAVE (strictly scaled by damage & ATK!)
    this.playProcessedCombatSfx('sfx_heavy_punch', {
      volume: 0.45 + subBassIntensity * 0.42,
      startRate: 1.04 - subBassIntensity * 0.34,
      endRate: 0.52,
      filterType: 'lowpass',
      startFreq: 420 + subBassIntensity * 320,
      endFreq: 95,
      startPan: impactPan,
      duration: 0.48 + subBassIntensity * 0.32,
      delayMs: impactDelayMs,
      fadeInSec: 0.004,
    });

    this.playProcessedCombatSfx('sfx_cinematic_hit', {
      volume: 0.42 + subBassIntensity * 0.52,
      startRate: 0.78 - subBassIntensity * 0.24,
      endRate: 0.42,
      filterType: 'lowpass',
      startFreq: 210,
      endFreq: 68,
      startPan: impactPan,
      duration: 0.72 + subBassIntensity * 0.68,
      delayMs: impactDelayMs + 14,
      fadeInSec: 0.006,
    });

    if (plan.isCriticalHit || subBassIntensity >= 0.65) {
      this.playProcessedCombatSfx('sfx_explosion', {
        volume: 0.38 + subBassIntensity * 0.44,
        startRate: 0.94 - subBassIntensity * 0.22,
        endRate: 0.56,
        filterType: 'lowpass',
        startFreq: 1450,
        endFreq: 180,
        startPan: impactPan,
        duration: 0.85 + subBassIntensity * 0.55,
        delayMs: impactDelayMs + 38,
      });
    }

    // 5. WOUNDED DEFEAT CRY -> HOLOGRAPHIC GLASS SHATTER
    if (plan.defeatedCries.length > 0) {
      plan.defeatedCries.forEach((cry, idx) => {
        const cryOffset = idx * 85;
        this.playMonsterDefeatCry(cry, Math.max(impactDelayMs + 30, shatterDelayMs - 110) + cryOffset);
        this.playHoloGlassShatter(cry.pan, plan.shatterIntensity, shatterDelayMs + cryOffset);
      });
    }
  }
}

export const soundEngine = new HoloSoundEngine();
