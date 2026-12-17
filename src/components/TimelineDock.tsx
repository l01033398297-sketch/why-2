import React from 'react';
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type { SceneBeat, VoiceoverAsset } from '../types/studio';
import { SCENE_BEATS, TOTAL_DURATION, formatTimecode } from '../core/timeline';

interface TimelineDockProps {
  currentTime: number;
  isPlaying: boolean;
  isLooping: boolean;
  foleyEnabled: boolean;
  voiceover: VoiceoverAsset;
  activeScene: SceneBeat;
  disabled: boolean;
  onTogglePlay: () => void;
  onRewind: () => void;
  onToggleLoop: () => void;
  onToggleFoley: () => void;
  onToggleVoiceMute: () => void;
  onSeek: (seconds: number) => void;
}

export const TimelineDock: React.FC<TimelineDockProps> = ({
  currentTime,
  isPlaying,
  isLooping,
  foleyEnabled,
  voiceover,
  activeScene,
  disabled,
  onTogglePlay,
  onRewind,
  onToggleLoop,
  onToggleFoley,
  onToggleVoiceMute,
  onSeek,
}) => {
  const progressPct = (currentTime / TOTAL_DURATION) * 100;

  return (
    <footer
      aria-label="Timeline Playback Controls"
      className="shrink-0 bg-[#101318] border-t border-white/10 px-4 sm:px-6 py-3"
    >
      <div className="max-w-[1440px] mx-auto flex flex-col gap-2.5">
        {/* Top Row: Transport Buttons + Tabular Timecode + Audio Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={onRewind}
              aria-label="Rewind to start"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#1A1E26] text-[#D8D6D0] hover:bg-[#252B36] disabled:opacity-40 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause playback' : 'Play timeline'}
              className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D10] font-semibold text-sm disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={onToggleLoop}
              aria-pressed={isLooping}
              aria-label="Toggle loop playback"
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                isLooping
                  ? 'bg-[#1D222B] text-amber-300 border-amber-500/45'
                  : 'bg-[#161A22] text-[#8E929B] border-white/10 hover:text-[#E6E4DF]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Loop</span>
            </button>
          </div>

          {/* Center Tabular Timecode (MM:SS:FF) */}
          <div className="flex items-center gap-3 font-mono tabular-nums text-sm">
            <span
              data-testid="timecode-display"
              className="text-[#F5F3EE] font-semibold tracking-wider"
            >
              {formatTimecode(currentTime)}
            </span>
            <span className="text-[#565A63]" aria-hidden="true">
              /
            </span>
            <span className="text-[#8E929B]">{formatTimecode(TOTAL_DURATION)}</span>
            <span className="hidden sm:inline text-[#565A63]" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline font-sans text-xs font-medium text-[#C5C2B8]">
              {activeScene.shortLabel}
            </span>
          </div>

          {/* Right Audio Toggles (SFX Foley + voice.mp3 status) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleFoley}
              aria-pressed={foleyEnabled}
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                foleyEnabled
                  ? 'bg-[#1D222B] text-[#E6E4DF] border-white/20'
                  : 'bg-[#14171E] text-[#7D818A] border-white/10 hover:text-[#C9C7C0]'
              }`}
            >
              <Waves className="w-3.5 h-3.5" aria-hidden="true" />
              <span>SFX {foleyEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleVoiceMute}
              disabled={!voiceover.url}
              aria-label={voiceover.muted ? 'Unmute voiceover' : 'Mute voiceover'}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium bg-[#161A22] border border-white/10 text-[#C8C6BF] hover:text-white disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
            >
              {voiceover.muted || !voiceover.url ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              )}
              <span>
                {voiceover.url
                  ? voiceover.muted
                    ? 'Voice Muted'
                    : 'Voice Active'
                  : 'No voice.mp3'}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom Row: 8-Beat Segmented Timeline Track + Scrubbable Slider */}
        <div className="relative pt-1">
          {/* Scene Beat Bar */}
          <div className="relative h-7 rounded-md overflow-hidden bg-[#171B22] border border-white/10 flex">
            {SCENE_BEATS.map((beat) => {
              const widthPct = ((beat.end - beat.start) / TOTAL_DURATION) * 100;
              const isCurrent = beat.id === activeScene.id;
              return (
                <button
                  key={beat.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSeek(beat.start + 0.02)}
                  style={{ width: `${widthPct}%` }}
                  className={`relative h-full px-1.5 text-left border-r border-white/10 last:border-r-0 transition-colors overflow-hidden ${
                    isCurrent
                      ? 'bg-[#252B36] text-[#F5F3EE]'
                      : 'bg-transparent text-[#8B8F99] hover:bg-[#1E232D] hover:text-[#D9D6CE]'
                  }`}
                >
                  <span
                    className="block truncate text-[10px] sm:text-[11px] font-medium leading-7"
                    style={{
                      color: isCurrent ? beat.accentHex : undefined,
                    }}
                  >
                    {beat.shortLabel}
                  </span>
                </button>
              );
            })}

            {/* Playhead Indicator Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-amber-400"
              style={{ left: `${progressPct}%` }}
            />
          </div>

          {/* Continuous Scrub Range Input */}
          <div className="mt-1.5 flex items-center gap-2">
            <label htmlFor="timeline-scrubber" className="sr-only">
              Scrub timeline position
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={TOTAL_DURATION}
              step={0.01}
              value={currentTime}
              disabled={disabled}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              className="studio-range w-full h-4"
            />
          </div>
        </div>
      </div>
    </footer>
  );
};
