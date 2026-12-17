import React from 'react';
import {
  Crop,
  Grid2x2,
  Heart,
  MessageSquare,
  Share2,
  Smartphone,
  Subtitles,
  ThumbsDown,
  X,
} from 'lucide-react';
import type { ExportProgress, GuideSettings, SceneBeat } from '../types/studio';
import { formatTimecode } from '../core/timeline';

interface ShortsStageProps {
  webglMountRef: React.RefObject<HTMLDivElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  guides: GuideSettings;
  onToggleGuide: (key: Exclude<keyof GuideSettings, 'moodBlend'>) => void;
  activeScene: SceneBeat;
  currentTime: number;
  activeCaptionText: string;
  isPlaying: boolean;
  exportState: ExportProgress;
  onCancelExport: () => void;
  onCanvasClickTogglePlay: () => void;
}

export const ShortsStage: React.FC<ShortsStageProps> = ({
  webglMountRef,
  overlayCanvasRef,
  guides,
  onToggleGuide,
  activeScene,
  currentTime,
  activeCaptionText,
  isPlaying,
  exportState,
  onCancelExport,
  onCanvasClickTogglePlay,
}) => {
  return (
    <section
      aria-label="9:16 Vertical Shorts Preview Stage"
      className="relative shrink-0 lg:shrink lg:flex-1 min-w-0 h-[500px] sm:h-[580px] lg:h-auto lg:min-h-0 flex flex-col items-center justify-center studio-grid-bg px-3 sm:px-4 py-3 overflow-hidden"
    >
      {/* Compact guide toolbar above the mobile frame (never occludes canvas) */}
      <div className="mb-2.5 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onToggleGuide('showSafeZones')}
          aria-pressed={guides.showSafeZones}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            guides.showSafeZones
              ? 'bg-[#1D222B] text-[#F3F1EC] border-amber-500/50'
              : 'bg-[#12151B] text-[#9A9CA2] border-white/10 hover:text-[#E6E4DF]'
          }`}
        >
          <Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Safe Zones</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleGuide('showIgCrop')}
          aria-pressed={guides.showIgCrop}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            guides.showIgCrop
              ? 'bg-[#1D222B] text-[#F3F1EC] border-amber-500/50'
              : 'bg-[#12151B] text-[#9A9CA2] border-white/10 hover:text-[#E6E4DF]'
          }`}
        >
          <Crop className="w-3.5 h-3.5" aria-hidden="true" />
          <span>IG 4:5 Crop</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleGuide('showMobileUi')}
          aria-pressed={guides.showMobileUi}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            guides.showMobileUi
              ? 'bg-[#1D222B] text-[#F3F1EC] border-amber-500/50'
              : 'bg-[#12151B] text-[#9A9CA2] border-white/10 hover:text-[#E6E4DF]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mobile UI</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleGuide('showCaptions')}
          aria-pressed={guides.showCaptions}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            guides.showCaptions
              ? 'bg-[#1D222B] text-[#F3F1EC] border-amber-500/50'
              : 'bg-[#12151B] text-[#9A9CA2] border-white/10 hover:text-[#E6E4DF]'
          }`}
        >
          <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Captions</span>
        </button>
      </div>

      {/* Centered 9:16 Mobile Frame (1080x1920 vertical proportion) */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
        <div
          data-testid="shorts-stage-frame"
          data-scene={activeScene.id}
          data-playing={isPlaying ? 'true' : 'false'}
          data-time={currentTime.toFixed(2)}
          data-caption={activeCaptionText}
          className="relative h-full max-h-[710px] aspect-[9/16] max-w-full rounded-xl overflow-hidden bg-[#06080B] border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
        >
          {/* Dedicated isolated Three.js WebGL mount container */}
          <div
            ref={webglMountRef}
            onClick={onCanvasClickTogglePlay}
            className="absolute inset-0 cursor-pointer"
          />

          {/* Synchronized Broadcast 2D Overlay Canvas (Viral Captions + Vignette + UNSOLVED stamp) */}
          <canvas
            ref={overlayCanvasRef}
            data-testid="broadcast-overlay-canvas"
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Semantic sr-only live region for accessibility & DOM inspection */}
          <div className="sr-only" aria-live="polite">
            Scene {activeScene.index}: {activeScene.title}. {activeCaptionText}
          </div>

          {/* Toggleable Safe-Zone Guides (YouTube Shorts margins + rule of thirds) */}
          {guides.showSafeZones && (
            <div
              data-testid="safe-zone-overlay"
              className="absolute inset-0 pointer-events-none"
            >
              {/* Subtle thirds grid */}
              <div className="absolute inset-x-0 top-1/3 border-t border-white/15" />
              <div className="absolute inset-x-0 top-2/3 border-t border-white/15" />
              <div className="absolute inset-y-0 left-1/3 border-l border-white/15" />
              <div className="absolute inset-y-0 left-2/3 border-l border-white/15" />

              {/* Shorts Safe Box: Top 12%, Bottom 20%, Right 15%, Left 6% */}
              <div className="absolute top-[12%] bottom-[20%] left-[6%] right-[15%] border border-dashed border-sky-400/55">
                <span className="absolute bottom-1 right-1.5 text-[10px] font-mono text-sky-300/95 bg-[#0B0D10]/85 px-1">
                  SHORTS SAFE AREA
                </span>
              </div>

              {/* Caption Baseline Guide at Y = 74% */}
              <div className="absolute inset-x-[6%] top-[74%] border-t border-dotted border-amber-400/60" />
            </div>
          )}

          {/* Toggleable IG 4:5 Portrait Crop Marks */}
          {guides.showIgCrop && (
            <div
              data-testid="ig-crop-overlay"
              className="absolute inset-0 pointer-events-none"
            >
              {/* 4:5 inside 9:16 occupies middle 70.3% height (14.85% top/bottom crop) */}
              <div className="absolute inset-x-0 top-0 h-[14.85%] bg-black/45 border-b border-dashed border-amber-400/80 flex items-end justify-between px-2 pb-1">
                <span className="text-[10px] font-mono text-amber-300">IG 4:5 TOP CROP</span>
                <span className="text-[10px] font-mono text-amber-300">1080×1350</span>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-[14.85%] bg-black/45 border-t border-dashed border-amber-400/80 flex items-start justify-between px-2 pt-1">
                <span className="text-[10px] font-mono text-amber-300">IG 4:5 BOTTOM CROP</span>
              </div>
            </div>
          )}

          {/* Toggleable Mobile YouTube Shorts UI Overlay Preview */}
          {guides.showMobileUi && (
            <div
              data-testid="mobile-ui-overlay"
              className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-white/85 pt-1">
                <span>Shorts</span>
                <span className="font-mono text-[10px] text-white/70">9:16</span>
              </div>

              <div className="flex items-end justify-between gap-3 pb-1">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-amber-600/90 border border-white/30 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      @historydiorama
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-white/90 line-clamp-2">
                    The Great Alcatraz Escape (1962) · Unsolved Mystery
                  </p>
                </div>

                {/* Right-rail Shorts action icons */}
                <div className="flex flex-col items-center gap-3 text-white/90 shrink-0 pb-1">
                  <div className="flex flex-col items-center gap-0.5">
                    <Heart className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[10px]">142K</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <ThumbsDown className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[10px]">Dislike</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <MessageSquare className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[10px]">1.8K</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <Share2 className="w-5 h-5" aria-hidden="true" />
                    <span className="text-[10px]">Share</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live 1080x1920 Video Export Progress Overlay */}
          {exportState.active && (
            <div
              role="dialog"
              aria-label="Exporting vertical video"
              className="absolute inset-0 z-20 bg-[#0B0D10]/90 flex flex-col items-center justify-center p-6 text-center"
            >
              <p className="font-display text-2xl font-bold tracking-wide text-amber-400">
                Rendering 1080×1920
              </p>
              <p className="mt-1 text-xs text-[#A3A6AE]">
                {exportState.statusText}
              </p>
              <div className="mt-5 w-full max-w-[240px] h-2 bg-[#1D222B] rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-[width] duration-100"
                  style={{ width: `${Math.round(exportState.progress * 100)}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center gap-3 text-xs font-mono tabular-nums text-[#E6E4DF]">
                <span>{Math.round(exportState.progress * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>{formatTimecode(exportState.currentTime, exportState.fps)}</span>
                <span aria-hidden="true">·</span>
                <span>{exportState.fps} FPS</span>
              </div>
              <button
                type="button"
                onClick={onCancelExport}
                className="mt-5 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#E6E4DF] bg-[#1E232D] hover:bg-[#2A303C] border border-white/15 rounded-lg transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Export</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quiet studio metadata readout beneath the frame (unboxed typography, zero pills) */}
      <div className="mt-2 flex items-center gap-2 text-xs text-[#8D9099] font-mono tabular-nums">
        <span>1080×1920</span>
        <span aria-hidden="true">·</span>
        <span>9:16 Vertical</span>
        <span aria-hidden="true">·</span>
        <span className="text-[#D4D1C8] font-sans font-medium">
          Scene {activeScene.index}: {activeScene.title}
        </span>
      </div>
    </section>
  );
};
