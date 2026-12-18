import React, { useRef, useState } from 'react';
import {
  AudioLines,
  Film,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AssetSlotId,
  CaptionCue,
  GuideSettings,
  SceneBeat,
  StudioAssetSlot,
  VoiceoverAsset,
} from '../types/studio';
import { SCENE_BEATS, TOTAL_DURATION } from '../core/timeline';

export type BooleanGuideKey = Exclude<keyof GuideSettings, 'moodBlend'>;
export type InspectorTab = 'assets' | 'scenes' | 'captions';

interface StudioInspectorProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  assets: StudioAssetSlot[];
  assetPreviews: Partial<Record<AssetSlotId, string>>;
  voiceover: VoiceoverAsset;
  guides: GuideSettings;
  activeScene: SceneBeat;
  captions: CaptionCue[];
  onUploadFilesBatch: (files: FileList | File[]) => void;
  onUploadSingleAsset: (slot: AssetSlotId, file: File) => void;
  onResetAsset: (slot: AssetSlotId) => void;
  onClearAsset: (slot: AssetSlotId) => void;
  onUploadVoiceover: (file: File) => void;
  onClearVoiceover: () => void;
  onUpdateVoiceover: (patch: Partial<VoiceoverAsset>) => void;
  onToggleGuide: (key: BooleanGuideKey) => void;
  onUpdateMoodBlend: (blend: number) => void;
  onJumpToScene: (startSeconds: number) => void;
  onUpdateCaptionText: (cueId: string, rawInput: string) => void;
  onResetCaptions: () => void;
}

function serializeCaptionSegments(cue: CaptionCue): string {
  return cue.segments
    .map((s) => {
      if (s.alert) return `{${s.text.trim()}}`;
      if (s.highlight) return `[${s.text.trim()}]`;
      return s.text;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export const StudioInspector: React.FC<StudioInspectorProps> = ({
  activeTab,
  onChangeTab,
  assets,
  assetPreviews,
  voiceover,
  guides,
  activeScene,
  captions,
  onUploadFilesBatch,
  onUploadSingleAsset,
  onResetAsset,
  onClearAsset,
  onUploadVoiceover,
  onClearVoiceover,
  onUpdateVoiceover,
  onToggleGuide,
  onUpdateMoodBlend,
  onJumpToScene,
  onUpdateCaptionText,
  onResetCaptions,
}) => {
  const [dragOverBatch, setDragOverBatch] = useState(false);
  const [dragOverAudio, setDragOverAudio] = useState(false);
  const [dragOverSlot, setDragOverSlot] = useState<AssetSlotId | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const backgroundSlots = assets.filter((a) => a.kind === 'background');
  const spriteSlots = assets.filter((a) => a.kind === 'sprite');

  const handleBatchDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverBatch(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFilesBatch(e.dataTransfer.files);
    }
  };

  const handleAudioDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverAudio(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUploadVoiceover(file);
    }
  };

  const renderAssetCard = (slot: StudioAssetSlot) => {
    const previewSrc = assetPreviews[slot.id] || slot.currentUrl;
    const isDropTarget = dragOverSlot === slot.id;
    return (
      <div
        key={slot.id}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOverSlot(slot.id);
        }}
        onDragLeave={() => setDragOverSlot((prev) => (prev === slot.id ? null : prev))}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOverSlot(null);
          const file = e.dataTransfer.files?.[0];
          if (file) {
            onUploadSingleAsset(slot.id, file);
          }
        }}
        className={`rounded-lg border overflow-hidden flex flex-col transition-colors ${
          isDropTarget
            ? 'border-amber-400 bg-amber-500/10'
            : 'border-white/10 bg-[#151921]'
        }`}
      >
        <div className="relative h-28 bg-[#0C0F14] flex items-center justify-center p-1.5">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={`${slot.fileName}: ${slot.role}`}
              referrerPolicy="no-referrer"
              className={`max-h-full max-w-full ${
                slot.kind === 'background'
                  ? 'h-full w-full object-cover rounded-sm'
                  : 'object-contain'
              }`}
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-[#686C75] gap-1">
              <ImageIcon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] font-mono">FALLBACK</span>
            </div>
          )}
          <span className="absolute top-1.5 left-1.5 text-[10px] font-mono font-semibold text-[#E8E6E0] bg-[#0B0D10]/85 px-1.5 py-0.5 rounded">
            {slot.fileName}
          </span>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#E5E3DD] leading-snug line-clamp-1">
              {slot.role}
            </p>
            <p className="text-[11px] text-[#848891] mt-0.5 line-clamp-1">
              {slot.sceneUsage}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <label className="flex-1 text-center px-2 py-1 text-[11px] font-medium rounded bg-[#222834] hover:bg-[#2D3546] text-[#EAE8E2] cursor-pointer transition-colors">
              <span>Replace</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onUploadSingleAsset(slot.id, file);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            {(slot.isCustom || slot.isFallback) && (
              <button
                type="button"
                onClick={() => onResetAsset(slot.id)}
                aria-label={`Restore default ${slot.fileName}`}
                title="Restore default artwork"
                className="p-1.5 rounded bg-[#1C2029] hover:bg-[#282E3B] text-[#A2A5AE] hover:text-white transition-colors"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
            {!slot.isFallback && (
              <button
                type="button"
                onClick={() => onClearAsset(slot.id)}
                aria-label={`Use fallback for ${slot.fileName}`}
                title="Test fallback"
                className="p-1.5 rounded bg-[#1C2029] hover:bg-red-500/20 text-[#8D9099] hover:text-red-300 transition-colors"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <aside
      aria-label="Studio Inspector"
      className="w-full lg:w-[400px] xl:w-[430px] shrink-0 bg-[#11141A] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col lg:min-h-0 lg:overflow-hidden"
    >
      {/* Inspector Tab Switcher */}
      <div className="shrink-0 flex items-center gap-1 p-2 border-b border-white/10 bg-[#0E1116]">
        {(
          [
            { id: 'assets', label: '15 Assets & Audio' },
            { id: 'scenes', label: 'Scenes' },
            { id: 'captions', label: 'Captions' },
          ] as Array<{ id: InspectorTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#1E232D] text-[#F5F3EE]'
                : 'text-[#8D919B] hover:text-[#D9D7D0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'assets' && (
          <>
            {/* Smart Multi-File Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverBatch(true);
              }}
              onDragLeave={() => setDragOverBatch(false)}
              onDrop={handleBatchDrop}
              className={`rounded-lg border border-dashed p-4 text-center transition-colors ${
                dragOverBatch
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-white/15 bg-[#151921]'
              }`}
            >
              <Upload className="w-5 h-5 mx-auto text-amber-400" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-[#ECEAE4]">
                Drop any of 15 art layers or voice.mp3
              </p>
              <p className="mt-0.5 text-xs text-[#8D919B]">
                Auto-maps bg_*, map_bay, 0–5, 1b_spoon, 4b_raft, guard, climber, or audio.
              </p>
              <input
                ref={batchInputRef}
                type="file"
                multiple
                accept="image/*,audio/*"
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onUploadFilesBatch(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => batchInputRef.current?.click()}
                className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#222834] hover:bg-[#2C3443] text-[#F2F0EA] transition-colors"
              >
                Browse Files
              </button>
            </div>

            {/* Voiceover Track Slot (voice.mp3) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#C9C6BC]">
                  Narration Track (voice.mp3)
                </h2>
                <span className="text-xs font-mono text-[#8B8F99]">
                  {voiceover.url
                    ? voiceover.duration
                      ? `${voiceover.duration.toFixed(1)}s`
                      : 'Loaded'
                    : 'Optional · Ready'}
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverAudio(true);
                }}
                onDragLeave={() => setDragOverAudio(false)}
                onDrop={handleAudioDrop}
                className={`rounded-lg border p-3.5 transition-colors ${
                  dragOverAudio
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-white/10 bg-[#151921]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AudioLines
                      className={`w-4 h-4 shrink-0 ${
                        voiceover.url ? 'text-amber-400' : 'text-[#7C808A]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#E8E6E0] truncate">
                        {voiceover.fileName || 'No voice.mp3 added yet'}
                      </p>
                      <p className="text-[11px] text-[#8A8E98]">
                        {voiceover.url
                          ? 'Synced to timeline & 1080×1920 video export'
                          : 'Drop MP3 or WAV here whenever your voiceover is ready'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      tabIndex={-1}
                      aria-hidden="true"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          onUploadVoiceover(file);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => audioInputRef.current?.click()}
                      className="px-2.5 py-1 text-xs font-medium rounded bg-[#232936] hover:bg-[#2F3748] text-[#ECEAE4] transition-colors"
                    >
                      {voiceover.url ? 'Replace' : 'Add Audio'}
                    </button>
                    {voiceover.url && (
                      <button
                        type="button"
                        onClick={onClearVoiceover}
                        aria-label="Remove voiceover audio"
                        className="p-1.5 rounded bg-[#1D212A] hover:bg-red-500/20 text-[#989BA3] hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {voiceover.url && (
                  <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[11px] text-[#989BA3]">
                        <span>Volume</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(voiceover.volume * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={voiceover.volume}
                        onChange={(e) =>
                          onUpdateVoiceover({ volume: parseFloat(e.target.value) })
                        }
                        className="studio-range w-full"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[11px] text-[#989BA3]">
                        <span>Sync Offset</span>
                        <span className="font-mono tabular-nums">
                          {voiceover.offsetSeconds >= 0 ? '+' : ''}
                          {voiceover.offsetSeconds.toFixed(2)}s
                        </span>
                      </span>
                      <input
                        type="range"
                        min={-2}
                        max={2}
                        step={0.05}
                        value={voiceover.offsetSeconds}
                        onChange={(e) =>
                          onUpdateVoiceover({
                            offsetSeconds: parseFloat(e.target.value),
                          })
                        }
                        className="studio-range w-full"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Cutout & Harmonized Atmospheric Grade Controls */}
            <div className="space-y-3 py-3 border-y border-white/10">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#E8E6E0]">
                    Smart Sprite Cutout & Watermark Cleanup
                  </p>
                  <p className="text-[11px] text-[#8B8F99]">
                    Removes #D8D8D8 backdrop, floor shadows & corner sparkle on sprites
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={guides.autoCutoutBg}
                  onClick={() => onToggleGuide('autoCutoutBg')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors shrink-0 ${
                    guides.autoCutoutBg
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/45'
                      : 'bg-[#181C24] text-[#8E929B] border-white/10'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{guides.autoCutoutBg ? 'Active' : 'Off'}</span>
                </button>
              </div>

              <div className="pt-2.5 border-t border-white/5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#E8E6E0]">
                      Harmonized Atmospheric Grade
                    </p>
                    <p className="text-[11px] text-[#8B8F99]">
                      Blends foreground sprites naturally into illustrated backdrops
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={guides.atmosphericGrade}
                    onClick={() => onToggleGuide('atmosphericGrade')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors shrink-0 ${
                      guides.atmosphericGrade
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/45'
                        : 'bg-[#181C24] text-[#8E929B] border-white/10'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{guides.atmosphericGrade ? 'Active' : 'Off'}</span>
                  </button>
                </div>

                <label
                  className={`block space-y-1 transition-opacity ${
                    guides.atmosphericGrade ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <span className="flex items-center justify-between text-[11px] text-[#9A9EA8]">
                    <span>Sprite Mood Blend</span>
                    <span
                      data-testid="mood-blend-value"
                      className="font-mono tabular-nums text-[#E5E3DD]"
                    >
                      {Math.round(guides.moodBlend)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    aria-label="Sprite Mood Blend"
                    min={0}
                    max={100}
                    step={5}
                    disabled={!guides.atmosphericGrade}
                    value={guides.moodBlend}
                    onChange={(e) => onUpdateMoodBlend(parseInt(e.target.value, 10))}
                    className="studio-range w-full"
                  />
                </label>
              </div>
            </div>

            {/* 5 Full-Bleed 9:16 Illustrated Backgrounds */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#C9C6BC]">
                  Full-Bleed 9:16 Backgrounds (No Cutout)
                </h2>
                <span className="text-xs font-mono text-[#8B8F99]">
                  {backgroundSlots.filter((s) => !s.isFallback).length}/5 loaded
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {backgroundSlots.map(renderAssetCard)}
              </div>
            </div>

            {/* 10 Cutout Character / Action Sprites */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#C9C6BC]">
                  Cutout Character Sprites (Auto-Keyed)
                </h2>
                <span className="text-xs font-mono text-[#8B8F99]">
                  {spriteSlots.filter((s) => !s.isFallback).length}/10 loaded
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {spriteSlots.map(renderAssetCard)}
              </div>
            </div>
          </>
        )}

        {activeTab === 'scenes' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#C9C6BC]">
                2.5D Paper-Theater Sequence (0.0s – {TOTAL_DURATION.toFixed(1)}s)
              </h2>
              <span className="text-xs font-mono text-[#8B8F99]">
                {SCENE_BEATS.length} Beats
              </span>
            </div>

            <div className="space-y-2">
              {SCENE_BEATS.map((beat) => {
                const isActive = beat.id === activeScene.id;
                return (
                  <button
                    key={beat.id}
                    type="button"
                    onClick={() => onJumpToScene(beat.start + 0.05)}
                    className={`w-full text-left rounded-lg border p-3.5 transition-colors ${
                      isActive
                        ? 'bg-[#1A202A] border-amber-500/50'
                        : 'bg-[#151921] border-white/10 hover:bg-[#191E28]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F1EFE9]">
                        0{beat.index}. {beat.title}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#9A9DA6]">
                        {beat.start.toFixed(1)}s – {beat.end.toFixed(1)}s
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9A9EA8]">
                      {beat.directorNote}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-mono text-[#7E828C]">
                      <Film className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Layers: {beat.primaryAssets.map((id) => `${id}.png`).join(' + ')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'captions' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-[#C9C6BC]">
                  Viral Kinetic Captions
                </h2>
                <p className="text-[11px] text-[#8B8F99] mt-0.5">
                  Use [BRACKETS] for gold and {'{BRACES}'} for alert red emphasis.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetCaptions}
                className="px-2.5 py-1 text-xs font-medium rounded bg-[#1E232D] hover:bg-[#2A3140] text-[#D8D6D0] transition-colors shrink-0"
              >
                Reset Script
              </button>
            </div>

            <div className="space-y-2">
              {captions.map((cue) => {
                const rawValue = serializeCaptionSegments(cue);
                return (
                  <div
                    key={cue.id}
                    className="rounded-lg border border-white/10 bg-[#151921] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8F939D]">
                      <button
                        type="button"
                        onClick={() => onJumpToScene(cue.start + 0.1)}
                        className="hover:text-amber-300 transition-colors"
                      >
                        {cue.start.toFixed(1)}s – {cue.end.toFixed(1)}s
                      </button>
                      <span>Y = 74% Safe</span>
                    </div>
                    <input
                      type="text"
                      aria-label={`Caption ${cue.start.toFixed(1)}s to ${cue.end.toFixed(1)}s`}
                      value={rawValue}
                      onChange={(e) => onUpdateCaptionText(cue.id, e.target.value)}
                      className="w-full rounded-md bg-[#0E1117] border border-white/10 px-2.5 py-1.5 text-xs font-medium text-[#F2F0EA] focus:outline-none focus:border-amber-500/60"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
