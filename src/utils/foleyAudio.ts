import {
  CALLOUT_POP_TIMES,
  SPOON_STRIKE_TIMES,
  WHOOSH_TIMES,
} from '../core/timeline';

const GUARD_FOOTSTEP_TIMES = [3.65, 3.92, 4.18, 4.45, 6.95, 7.22, 7.50, 7.75];
const STEAM_PUFF_TIMES = [16.9, 18.2, 19.6];
const SPLASH_TIMES = [25.8, 26.5, 27.2, 27.9];

/**
 * Rich procedural Web Audio SFX + voice.mp3 mixer.
 * Synthesizes gritty concrete scrapes, metallic spoon clinks, whip-pan whooshes,
 * UI pop chimes, guard footsteps + flashlight click + fooled ding, steam hisses,
 * bay splashes, heavy UNSOLVED stamp thud + paper slap, and a subtle -20dB suspense pulse.
 * Routes both voiceover & SFX into speakers AND MediaStreamAudioDestinationNode for video export.
 */
export class StudioAudioMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private foleyGain: GainNode | null = null;
  private pulseGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private voiceElement: HTMLAudioElement | null = null;
  private voiceSource: MediaElementAudioSourceNode | null = null;
  private currentVoiceUrl: string | null = null;

  private foleyEnabled = true;
  private voiceVolume = 1.0;
  private voiceMuted = false;
  private voiceOffset = 0;

  // Deterministic cue trigger tracking
  private lastStrikeIdx = -1;
  private lastWhooshIdx = -1;
  private lastPopIdx = -1;
  private lastStepIdx = -1;
  private lastSteamIdx = -1;
  private lastSplashIdx = -1;
  private lastPulseBeat = -1;
  private flashClickPlayed = false;
  private guardDingPlayed = false;
  private stampThudPlayed = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceMuted ? 0 : this.voiceVolume;
      this.voiceGain.connect(this.masterGain);

      this.foleyGain = this.ctx.createGain();
      this.foleyGain.gain.value = this.foleyEnabled ? 0.42 : 0;
      this.foleyGain.connect(this.masterGain);

      // Subtle -20dB (~0.10 linear gain) rhythmic muted suspense pulse
      this.pulseGain = this.ctx.createGain();
      this.pulseGain.gain.value = this.foleyEnabled ? 0.1 : 0;
      this.pulseGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    // Warm pink-ish noise via simple 1-pole filter over white noise
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99 * b0 + white * 0.08;
      b1 = 0.92 * b1 + white * 0.25;
      output[i] = Math.max(-1, Math.min(1, white * 0.55 + b1 * 0.35 + b0 * 0.25));
    }
    return buffer;
  }

  public getRecordingStream(): MediaStream {
    this.ensureContext();
    return this.recordDest!.stream;
  }

  public setFoleyEnabled(enabled: boolean): void {
    this.foleyEnabled = enabled;
    if (this.ctx && this.foleyGain && this.pulseGain) {
      this.foleyGain.gain.setTargetAtTime(enabled ? 0.42 : 0, this.ctx.currentTime, 0.04);
      this.pulseGain.gain.setTargetAtTime(enabled ? 0.1 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public setVoiceSettings(volume: number, muted: boolean, offsetSeconds: number): void {
    this.voiceVolume = volume;
    this.voiceMuted = muted;
    this.voiceOffset = offsetSeconds;
    if (this.voiceGain && this.ctx) {
      this.voiceGain.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.03);
    }
  }

  public async loadVoiceUrl(url: string | null): Promise<number | null> {
    if (url === this.currentVoiceUrl) {
      return this.voiceElement && Number.isFinite(this.voiceElement.duration)
        ? this.voiceElement.duration
        : null;
    }

    if (this.voiceElement) {
      this.voiceElement.pause();
      this.voiceElement.src = '';
    }
    if (this.voiceSource) {
      try {
        this.voiceSource.disconnect();
      } catch {
        // ignore
      }
      this.voiceSource = null;
    }

    this.currentVoiceUrl = url;
    if (!url) {
      this.voiceElement = null;
      return null;
    }

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.src = url;
    this.voiceElement = audio;

    return new Promise((resolve) => {
      const done = () => {
        const dur = Number.isFinite(audio.duration) ? audio.duration : null;
        resolve(dur);
      };
      audio.addEventListener('loadedmetadata', done, { once: true });
      audio.addEventListener('error', () => resolve(null), { once: true });
      audio.load();
    });
  }

  private bindVoiceToGraph(): void {
    if (!this.voiceElement || this.voiceSource) return;
    const ctx = this.ensureContext();
    try {
      this.voiceSource = ctx.createMediaElementSource(this.voiceElement);
      this.voiceSource.connect(this.voiceGain!);
    } catch {
      // ignore if already bound
    }
  }

  public startPlayback(timelineSeconds: number): void {
    this.ensureContext();
    this.resetCueFlags(timelineSeconds);
    if (this.voiceElement) {
      this.bindVoiceToGraph();
      const targetAudioTime = Math.max(0, timelineSeconds + this.voiceOffset);
      if (
        !Number.isFinite(this.voiceElement.duration) ||
        targetAudioTime < this.voiceElement.duration
      ) {
        this.voiceElement.currentTime = targetAudioTime;
        void this.voiceElement.play().catch(() => {});
      }
    }
  }

  public pausePlayback(): void {
    if (this.voiceElement && !this.voiceElement.paused) {
      this.voiceElement.pause();
    }
  }

  public seekTo(timelineSeconds: number, isPlaying: boolean): void {
    this.resetCueFlags(timelineSeconds);
    if (this.voiceElement) {
      const target = Math.max(0, timelineSeconds + this.voiceOffset);
      if (
        Number.isFinite(this.voiceElement.duration) &&
        target >= this.voiceElement.duration
      ) {
        this.voiceElement.pause();
      } else {
        this.voiceElement.currentTime = target;
        if (isPlaying && this.voiceElement.paused) {
          this.bindVoiceToGraph();
          void this.voiceElement.play().catch(() => {});
        }
      }
    }
  }

  private findPassedIndex(times: number[], t: number): number {
    let idx = -1;
    for (let i = 0; i < times.length; i++) {
      if (t > times[i] + 0.05) idx = i;
    }
    return idx;
  }

  private resetCueFlags(t: number): void {
    this.lastStrikeIdx = this.findPassedIndex(SPOON_STRIKE_TIMES, t);
    this.lastWhooshIdx = this.findPassedIndex(WHOOSH_TIMES, t);
    this.lastPopIdx = this.findPassedIndex(CALLOUT_POP_TIMES, t);
    this.lastStepIdx = this.findPassedIndex(GUARD_FOOTSTEP_TIMES, t);
    this.lastSteamIdx = this.findPassedIndex(STEAM_PUFF_TIMES, t);
    this.lastSplashIdx = this.findPassedIndex(SPLASH_TIMES, t);
    this.lastPulseBeat = Math.floor(t / 0.48);
    this.flashClickPlayed = t > 4.25;
    this.guardDingPlayed = t > 6.32;
    this.stampThudPlayed = t > 32.25;
  }

  public syncDuringPlayback(t: number): void {
    // Lock HTML5 voice.mp3 playback to timeline
    if (this.voiceElement && !this.voiceElement.paused) {
      const expected = Math.max(0, t + this.voiceOffset);
      if (
        Number.isFinite(this.voiceElement.duration) &&
        expected < this.voiceElement.duration - 0.05
      ) {
        const drift = Math.abs(this.voiceElement.currentTime - expected);
        if (drift > 0.14) {
          this.voiceElement.currentTime = expected;
        }
      }
    }

    if (!this.foleyEnabled || !this.ctx || !this.foleyGain) return;

    // 1. Subtle rhythmic muted suspense pulse (~125 BPM, -20dB)
    const beatIdx = Math.floor(t / 0.48);
    if (beatIdx > this.lastPulseBeat) {
      this.lastPulseBeat = beatIdx;
      this.playSuspensePulse(beatIdx % 4 === 0);
    }

    // 2. Beat 1: Gritty concrete scrape + metallic spoon clink
    for (let i = 0; i < SPOON_STRIKE_TIMES.length; i++) {
      if (t >= SPOON_STRIKE_TIMES[i] && i > this.lastStrikeIdx) {
        this.lastStrikeIdx = i;
        this.playConcreteSpoonStrike();
      }
    }

    // 3. Fast whip-pan whooshes between beats
    for (let i = 0; i < WHOOSH_TIMES.length; i++) {
      if (t >= WHOOSH_TIMES[i] && i > this.lastWhooshIdx) {
        this.lastWhooshIdx = i;
        this.playWhipWhoosh();
      }
    }

    // 4. Crisp UI Pop / Tick chimes on every in-world callout badge
    for (let i = 0; i < CALLOUT_POP_TIMES.length; i++) {
      if (t >= CALLOUT_POP_TIMES[i] && i > this.lastPopIdx) {
        this.lastPopIdx = i;
        this.playCalloutPop(i);
      }
    }

    // 5. Beat 2: Cartoon Guard footsteps + flashlight click + fooled ding ('✓')
    for (let i = 0; i < GUARD_FOOTSTEP_TIMES.length; i++) {
      if (t >= GUARD_FOOTSTEP_TIMES[i] && i > this.lastStepIdx) {
        this.lastStepIdx = i;
        this.playCartoonFootstep();
      }
    }
    if (t >= 4.15 && !this.flashClickPlayed) {
      this.flashClickPlayed = true;
      this.playFlashlightClick();
    }
    if (t >= 6.22 && !this.guardDingPlayed) {
      this.guardDingPlayed = true;
      this.playFooledDing();
    }

    // 6. Beat 5: Hissing steam puffs inside vertical pipe shaft
    for (let i = 0; i < STEAM_PUFF_TIMES.length; i++) {
      if (t >= STEAM_PUFF_TIMES[i] && i > this.lastSteamIdx) {
        this.lastSteamIdx = i;
        this.playSteamHiss();
      }
    }

    // 7. Beat 7: Rushing bay wind & paddle splashes
    for (let i = 0; i < SPLASH_TIMES.length; i++) {
      if (t >= SPLASH_TIMES[i] && i > this.lastSplashIdx) {
        this.lastSplashIdx = i;
        this.playWaterSplash();
      }
    }

    // 8. Beat 8: Heavy sub-bass thud + crisp paper slap on UNSOLVED stamp
    if (t >= 32.15 && !this.stampThudPlayed) {
      this.stampThudPlayed = true;
      this.playStampSlam();
    }
  }

  private playSuspensePulse(accent: boolean): void {
    if (!this.ctx || !this.pulseGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 74 : 58, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(accent ? 0.72 : 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.pulseGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playConcreteSpoonStrike(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Metallic spoon clink overtone
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650 + Math.random() * 280, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.08);
    oGain.gain.setValueAtTime(0.28, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oGain);
    oGain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // Gritty bandpass concrete scrape burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.value = 1.6;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.36, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.foleyGain);
    src.start(now, Math.random() * 0.4, 0.14);
  }

  private playWhipWhoosh(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.foleyGain);
    src.start(now, 0, 0.32);
  }

  private playCalloutPop(stepIndex: number): void {
    if (!this.ctx || !this.foleyGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 580 + (stepIndex % 4) * 95;
    osc.frequency.setValueAtTime(baseFreq * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.055);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private playCartoonFootstep(): void {
    if (!this.ctx || !this.foleyGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.065);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  private playFlashlightClick(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.foleyGain);
    src.start(now, 0, 0.04);
  }

  private playFooledDing(): void {
    if (!this.ctx || !this.foleyGain) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.22, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.24);
      osc.connect(gain);
      gain.connect(this.foleyGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.25);
    });
  }

  private playSteamHiss(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.foleyGain);
    src.start(now, 0.1, 0.45);
  }

  private playWaterSplash(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(380, now + 0.34);
    lp.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.foleyGain);
    src.start(now, Math.random() * 0.3, 0.38);
  }

  private playStampSlam(): void {
    if (!this.ctx || !this.foleyGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Heavy sub-bass thud
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    oGain.gain.setValueAtTime(0.88, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(oGain);
    oGain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.34);

    // Crisp paper stamp slap transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.5, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.foleyGain);
    src.start(now, 0, 0.09);
  }

  public dispose(): void {
    this.pausePlayback();
    if (this.voiceSource) {
      try {
        this.voiceSource.disconnect();
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}
