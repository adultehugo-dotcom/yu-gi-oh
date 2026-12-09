// 100% Web-Asset Classic Anime Yu-Gi-Oh! Audio Engine (Zero Generated Oscillators, Zero AI Voice, Zero Trumpets)
// - Eagerly prefetches real web MP3 audio assets via /api/audio-asset/:soundKey on page load
// - Unlocks AudioContext automatically on the very first user gesture (pointerdown / keydown)
// - Uses decoded Web Audio buffers with 3D Stereo Spatialization (StereoPannerNode) by zone (0..4)
// - Instant HTMLAudioElement pooled playback fallback if AudioContext is still unlocking/decoding
// - Classic Yu-Gi-Oh! anime signature: electric lightning surges, pure energy discharges, mystic summon rumble,
//   realistic foil tear + crystalline chime, LP decompression cascade + critical <2000 LP alert beep,
//   metallic sword slashes + heavy explosions, and KaibaCorp mechanical clicks + real paper card slide.

import type { CombatAudioPlan, DefeatedMonsterCryPlan } from './combatAudioLogic';

export type MusicIntensity = 'calm' | 'battle' | 'clutch';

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
  | 'sfx_magic_sweep';

const PRELOAD_SFX_KEYS: SfxAssetKey[] = [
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

const MUSIC_KEY_BY_INTENSITY: Record<MusicIntensity, string> = {
  calm: 'music_calm',
  battle: 'music_battle',
  clutch: 'music_clutch',
};

class HoloSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private unlocked = false;
  private sfxVolumeScale = 1.0;
  private musicVolumeScale = 1.0;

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

  // Streaming duel music elements + smooth crossfade
  private musicElements: Partial<Record<MusicIntensity, HTMLAudioElement>> = {};
  private musicFadeInterval: number | null = null;
  private musicIntensity: MusicIntensity = 'calm';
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

  /** Eagerly fetch all MP3 sound assets in background as soon as the app loads */
  private prefetchAllRawAssets(): void {
    for (const key of PRELOAD_SFX_KEYS) {
      void this.fetchRawAsset(key);
    }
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
      for (const key of PRELOAD_SFX_KEYS) {
        void this.decodeBuffer(key);
      }
    }
    if (this.musicActive && this.musicEnabled && !this.muted) {
      this.applyActiveMusicTrack();
    }
  }

  private masterBus: AudioNode | null = null;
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
        const subBass = this.ctx.createBiquadFilter();
        subBass.type = 'lowshelf';
        subBass.frequency.value = 88;
        subBass.gain.value = 6.2;

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -13;
        compressor.knee.value = 16;
        compressor.ratio.value = 4.5;
        compressor.attack.value = 0.0025;
        compressor.release.value = 0.2;

        // KaibaCorp Colosseum Stadium Acoustic Reflection (short 65ms slapback + 145ms tail)
        const stadiumDelay = this.ctx.createDelay(0.5);
        stadiumDelay.delayTime.value = 0.068;
        const feedbackGain = this.ctx.createGain();
        feedbackGain.gain.value = 0.21;
        const wetFilter = this.ctx.createBiquadFilter();
        wetFilter.type = 'lowpass';
        wetFilter.frequency.value = 2600;
        const wetGain = this.ctx.createGain();
        wetGain.gain.value = 0.22;

        subBass.connect(compressor);
        subBass.connect(stadiumDelay);
        stadiumDelay.connect(wetFilter);
        wetFilter.connect(feedbackGain);
        feedbackGain.connect(stadiumDelay);
        wetFilter.connect(wetGain);
        wetGain.connect(compressor);

        compressor.connect(this.ctx.destination);
        this.masterBus = subBass;
      } catch {
        this.masterBus = this.ctx.destination;
      }
    }
    return this.ctx;
  }

  private connectWithPan(ctx: AudioContext, source: AudioNode, zoneIndex?: number): void {
    const dest = this.masterBus ?? ctx.destination;
    if (zoneIndex !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = Math.max(-0.86, Math.min(0.86, (zoneIndex - 2) * 0.42));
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
  // ADAPTIVE CINEMATIC WEB SOUNDTRACK (100% REAL MP3 STREAMING)
  // =========================================================================
  private getOrCreateMusicElement(intensity: MusicIntensity): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.musicElements[intensity]) {
      const audio = new Audio(`/api/audio-asset/${MUSIC_KEY_BY_INTENSITY[intensity]}`);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      this.musicElements[intensity] = audio;
    }
    return this.musicElements[intensity] ?? null;
  }

  private pauseAllMusic(): void {
    if (this.musicFadeInterval !== null) {
      window.clearInterval(this.musicFadeInterval);
      this.musicFadeInterval = null;
    }
    for (const key of ['calm', 'battle', 'clutch'] as MusicIntensity[]) {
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
  }

  private applyActiveMusicTrack(): void {
    if (!this.musicActive || !this.musicEnabled || this.muted) return;
    const targetEl = this.getOrCreateMusicElement(this.musicIntensity);
    if (!targetEl) return;

    const baseVol =
      this.musicIntensity === 'clutch' ? 0.34 : this.musicIntensity === 'battle' ? 0.28 : 0.22;
    const targetVol = Math.max(0, Math.min(0.85, baseVol * this.musicVolumeScale));

    if (!targetEl.paused && Math.abs(targetEl.volume - targetVol) <= 0.02) {
      return;
    }

    const playPromise = targetEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.crossfadeTo(this.musicIntensity, targetVol);
        })
        .catch(() => {
          // Will automatically retry on next pointerdown/keydown via unlockAudio()
        });
    } else {
      this.crossfadeTo(this.musicIntensity, targetVol);
    }
  }

  private crossfadeTo(active: MusicIntensity, targetVol: number): void {
    if (this.musicFadeInterval !== null) {
      window.clearInterval(this.musicFadeInterval);
    }
    this.musicFadeInterval = window.setInterval(() => {
      let done = true;
      for (const key of ['calm', 'battle', 'clutch'] as MusicIntensity[]) {
        const el = this.musicElements[key];
        if (!el) continue;
        const goal = key === active ? targetVol : 0;
        const diff = goal - el.volume;
        if (Math.abs(diff) > 0.015) {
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
    }, 60);
  }

  public startDuelMusic(intensity: MusicIntensity = 'calm'): void {
    this.musicIntensity = intensity;
    this.musicActive = true;
    if (!this.musicEnabled || this.muted) return;
    this.applyActiveMusicTrack();
  }

  public setMusicIntensity(intensity: MusicIntensity): void {
    if (this.musicIntensity === intensity) return;
    this.musicIntensity = intensity;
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

  /** Real paper card slide / shuffle on card hover or drag */
  public playCardSlide(pitchScale = 1): void {
    const now = performance.now();
    if (now - this.lastCardSlideTime < 65) return;
    this.lastCardSlideTime = now;
    this.playWebSfx('sfx_card_slide', {
      volume: 0.48,
      rate: Math.max(0.85, Math.min(1.25, pitchScale)),
      jitter: 0.05,
      maxDuration: 0.38,
    });
  }

  /** Crisp paper card draw + slide */
  public playCardDraw(): void {
    this.playWebSfx('sfx_card_draw', { volume: 0.56, maxDuration: 0.52 });
    this.playWebSfx('sfx_card_slide', { volume: 0.38, rate: 1.08, maxDuration: 0.35, delayMs: 35 });
  }

  /** KaibaCorp Holographic Shutter & Golden Flash Menu Transition */
  public playHoloCurtain(): void {
    this.playWebSfx('sfx_holo_curtain', {
      volume: 0.46,
      rate: 1.08,
      maxDuration: 0.52,
    });
    this.playWebSfx('sfx_ui_click', {
      volume: 0.36,
      rate: 1.24,
      maxDuration: 0.2,
      delayMs: 45,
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

  /** Iconic Yu-Gi-Oh! LP decompression counter tick during LP drain */
  public playLpTick(): void {
    const now = performance.now();
    if (now - this.lastLpTickTime < 48) return;
    this.lastLpTickTime = now;
    this.playWebSfx('sfx_lp_tick', {
      volume: 0.34,
      rate: 1.18,
      jitter: 0.05,
      maxDuration: 0.14,
    });
  }

  /** Full iconic Yu-Gi-Oh! LP decompression cascade + stabilization tone (optionally delayed after glass shatter) */
  public playLpDecompress(isCritical = false, delayOffsetMs = 0): void {
    const tickCount = isCritical ? 8 : 6;
    for (let i = 0; i < tickCount; i++) {
      this.playWebSfx('sfx_lp_tick', {
        volume: isCritical ? 0.42 : 0.36,
        rate: 1.28 - i * 0.035,
        jitter: 0.015,
        maxDuration: 0.13,
        delayMs: delayOffsetMs + i * 44,
      });
    }
    this.playWebSfx('sfx_power_up', {
      volume: 0.34,
      rate: 0.8,
      maxDuration: 0.48,
      delayMs: delayOffsetMs + tickCount * 44 + 25,
    });
    if (isCritical) {
      window.setTimeout(() => {
        if (!this.muted) this.playCriticalLpAlert();
      }, delayOffsetMs + 160);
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

  /** Monumental Egyptian God / Cosmic Summon with thunder, electric discharge & deep mystic rumble */
  public playDivineSummon(zoneIndex?: number): void {
    this.playWebSfx('sfx_mystic_rumble', { volume: 0.72, rate: 0.78, zoneIndex, maxDuration: 1.9 });
    this.playWebSfx('sfx_lightning', { volume: 0.62, zoneIndex, maxDuration: 1.75, delayMs: 45 });
    this.playWebSfx('sfx_electric_surge', { volume: 0.58, rate: 0.9, zoneIndex, maxDuration: 1.5, delayMs: 95 });
    this.playWebSfx('sfx_cinematic_hit', { volume: 0.64, rate: 0.84, zoneIndex, maxDuration: 1.7, delayMs: 130 });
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

  /** Dramatic Slow-Motion Lethal Final Blow Audio Signature */
  public playLethalSlowMoImpact(): void {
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
    this.playProcessedPackSfx('sfx_magic_sweep', {
      volume: isApex ? 0.64 : 0.52,
      startRate: 0.85,
      endRate: isApex ? 1.36 : 1.16,
      maxDuration: 0.68,
      filterType: 'bandpass',
      startFreq: 380,
      endFreq: 2400,
      filterQ: 1.2,
    });
    if (highestRarity === 'UR' || isApex) {
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.58,
        startRate: 0.56,
        maxDuration: 0.52,
        delayMs: 35,
        filterType: 'lowpass',
        startFreq: 240,
      });
    }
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

  /** Crisp paper card slide when presenting the next card + subtle crystal glint on high rarities */
  public playCardWhoosh(cardIndex: number, rarity: 'N' | 'R' | 'SR' | 'UR' | 'SHR' | 'FAN' = 'R'): void {
    this.stopActivePackSounds();
    const zoneIndex = Math.max(0, Math.min(4, cardIndex));
    this.playWebSfx('sfx_card_slide', {
      volume: 0.64,
      rate: 0.96 + cardIndex * 0.04,
      maxDuration: 0.32,
      zoneIndex,
      packChannel: true,
    });
    if (rarity === 'UR' || rarity === 'SHR' || rarity === 'FAN') {
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.28,
        startRate: rarity === 'FAN' ? 1.48 : rarity === 'SHR' ? 1.35 : 1.15,
        maxDuration: 0.36,
        delayMs: 55,
        pan: (zoneIndex - 2) * 0.25,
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
      // SATISFYING NORMAL (N) REVEAL:
      // 1. Crisp tactile tabletop paper snap (tight bandpass transient pop)
      this.playProcessedPackSfx('sfx_card_slam', {
        volume: 0.52,
        startRate: 1.38,
        endRate: 1.22,
        maxDuration: 0.16,
        delayMs: 12,
        pan,
        filterType: 'bandpass',
        startFreq: 1850,
        endFreq: 980,
        filterQ: 1.35,
      });
      // 2. Subtle Solid-Vision holographic micro-impulse (short airy sheen)
      this.playProcessedPackSfx('sfx_power_up', {
        volume: 0.24,
        startRate: 1.18,
        endRate: 1.44,
        maxDuration: 0.2,
        delayMs: 18,
        pan: pan * 0.6,
        filterType: 'bandpass',
        startFreq: 1450,
        endFreq: 2750,
        filterQ: 2.0,
      });
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.16,
        startRate: 1.32,
        maxDuration: 0.24,
        delayMs: 24,
        pan: -pan * 0.4,
      });
      // 3. Warm gentle low-end bass cushion (velvety weight without stealing UR/SHR punch)
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.38,
        startRate: 0.72,
        endRate: 0.58,
        maxDuration: 0.26,
        delayMs: 10,
        pan: 0,
        filterType: 'lowpass',
        startFreq: 175,
      });
      return;
    }

    if (rarity === 'R') {
      // Snappy tactile snap + single luminous crystalline chime + warm pulse (~0.52s)
      this.playProcessedPackSfx('sfx_heavy_punch', {
        volume: 0.42,
        startRate: 0.66,
        maxDuration: 0.28,
        delayMs: 14,
        filterType: 'lowpass',
        startFreq: 195,
      });
      this.playProcessedPackSfx('sfx_crystal_chime', {
        volume: 0.52,
        startRate: 1.08,
        maxDuration: 0.52,
        delayMs: 22,
        pan,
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

  /** Clean non-trumpet match finish (energy sweep on victory, deep sub-rumble on defeat) */
  public playMatchResult(victory: boolean): void {
    this.setCriticalLowLpState(false);
    if (victory) {
      this.playWebSfx('sfx_magic_sweep', { volume: 0.62, rate: 1.04, maxDuration: 1.15 });
    } else {
      this.playWebSfx('sfx_mystic_rumble', { volume: 0.58, rate: 0.86, maxDuration: 1.1 });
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

    // Adjust music tempo on all tracks
    for (const key of ['calm', 'battle', 'clutch'] as MusicIntensity[]) {
      const el = this.musicElements[key];
      if (el) {
        try {
          el.playbackRate = isUnder1500 ? 1.14 : 1.0;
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
