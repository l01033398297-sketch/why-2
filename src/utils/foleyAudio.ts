import { SPOON_STRIKE_TIMES, getSceneAtTime } from '../core/timeline';

/**
 * Manages synchronized HTML5 Audio playback for voice.mp3 AND optional procedural
 * atmospheric foley via Web Audio API, routing both into speakers and a recording
 * MediaStreamAudioDestinationNode so MediaRecorder captures synchronized audio.
 */
export class StudioAudioMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private foleyGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private voiceElement: HTMLAudioElement | null = null;
  private voiceSource: MediaElementAudioSourceNode | null = null;
  private currentVoiceUrl: string | null = null;

  private foleyEnabled = true;
  private voiceVolume = 1.0;
  private voiceMuted = false;
  private voiceOffset = 0;
  private lastTriggeredStrikeIdx = -1;
  private stampThudPlayed = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = this.voiceMuted ? 0 : this.voiceVolume;
      this.voiceGain.connect(this.masterGain);

      this.foleyGain = this.ctx.createGain();
      this.foleyGain.gain.value = this.foleyEnabled ? 0.35 : 0;
      this.foleyGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getRecordingStream(): MediaStream {
    this.ensureContext();
    return this.recordDest!.stream;
  }

  public setFoleyEnabled(enabled: boolean): void {
    this.foleyEnabled = enabled;
    if (this.foleyGain && this.ctx) {
      this.foleyGain.gain.setTargetAtTime(enabled ? 0.35 : 0, this.ctx.currentTime, 0.04);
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
        // ignore disconnect errors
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
      // Already connected or unsupported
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
        void this.voiceElement.play().catch(() => {
          // Autoplay restriction handled gracefully on next gesture
        });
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

  public syncDuringPlayback(timelineSeconds: number): void {
    // Keep HTML5 audio tightly locked to timeline (correct drift > 120ms)
    if (this.voiceElement && !this.voiceElement.paused) {
      const expected = Math.max(0, timelineSeconds + this.voiceOffset);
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

    // Trigger subtle metallic spoon-chip clinks in Scene 1
    const { scene } = getSceneAtTime(timelineSeconds);
    if (scene.id === 'hook') {
      for (let i = 0; i < SPOON_STRIKE_TIMES.length; i++) {
        const strikeT = SPOON_STRIKE_TIMES[i];
        if (timelineSeconds >= strikeT && i > this.lastTriggeredStrikeIdx) {
          this.lastTriggeredStrikeIdx = i;
          this.playSpoonStrikeFoley();
        }
      }
    }

    // Trigger deep rubber-stamp thud at 25.75s in Scene 6
    if (timelineSeconds >= 25.75 && !this.stampThudPlayed) {
      this.stampThudPlayed = true;
      this.playStampThudFoley();
    }
  }

  private resetCueFlags(t: number): void {
    this.lastTriggeredStrikeIdx = -1;
    for (let i = 0; i < SPOON_STRIKE_TIMES.length; i++) {
      if (t > SPOON_STRIKE_TIMES[i] + 0.06) {
        this.lastTriggeredStrikeIdx = i;
      }
    }
    this.stampThudPlayed = t > 25.85;
  }

  private playSpoonStrikeFoley(): void {
    if (!this.ctx || !this.foleyGain) return;
    const now = this.ctx.currentTime;
    // Metallic spoon ting + short stone grit burst
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480 + Math.random() * 240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private playStampThudFoley(): void {
    if (!this.ctx || !this.foleyGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.24);
    gain.gain.setValueAtTime(0.85, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.foleyGain);
    osc.start(now);
    osc.stop(now + 0.3);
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
