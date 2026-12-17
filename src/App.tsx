import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  DEFAULT_CAPTION_CUES,
  DEFAULT_SPRITE_META,
  TOTAL_DURATION,
  clampTime,
  getCaptionAtTime,
  getSceneAtTime,
  parseAssetTargetFromFilename,
} from './core/timeline';
import type {
  CaptionCue,
  CaptionSegment,
  ExportFps,
  ExportProgress,
  GuideSettings,
  SpriteAssetSlot,
  SpriteSlotId,
  VoiceoverAsset,
} from './types/studio';
import { AlcatrazDioramaEngine } from './scene/alcatrazDiorama';
import {
  createFallbackSilhouetteCanvas,
  loadHtmlImage,
  processSpriteToCutoutCanvas,
} from './utils/spriteCutout';
import { drawBroadcastOverlay } from './utils/broadcastOverlay';
import { StudioAudioMixer } from './utils/foleyAudio';
import { exportVerticalShortsVideo } from './utils/videoExporter';
import { ShortsStage } from './components/ShortsStage';
import { TimelineDock } from './components/TimelineDock';
import {
  StudioInspector,
  type BooleanGuideKey,
  type InspectorTab,
} from './components/StudioInspector';

function parseBracketedCaption(input: string): CaptionSegment[] {
  const segments: CaptionSegment[] = [];
  const regex = /(\[([^\]]+)\]|\{([^}]+)\})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: input.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      segments.push({ text: match[2], highlight: true });
    } else if (match[3] !== undefined) {
      segments.push({ text: match[3], alert: true });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < input.length) {
    segments.push({ text: input.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ text: input }];
}

function buildInitialSprites(): SpriteAssetSlot[] {
  return DEFAULT_SPRITE_META.map((meta) => ({
    id: meta.id,
    fileName: meta.fileName,
    role: meta.role,
    sceneUsage: meta.sceneUsage,
    defaultUrl: meta.defaultUrl,
    currentUrl: meta.defaultUrl,
    sourceLabel: 'Pre-loaded Artwork',
    isCustom: false,
    isFallback: false,
    width: 0,
    height: 0,
  }));
}

export default function App() {
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AlcatrazDioramaEngine | null>(null);
  const audioMixerRef = useRef<StudioAudioMixer | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  // Playback refs to avoid tearing down WebGL or firing 60Hz unnecessary state churn
  const timeRef = useRef<number>(0);
  const playingRef = useRef<boolean>(false);
  const loopingRef = useRef<boolean>(true);
  const lastFrameWallRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const captionsRef = useRef<CaptionCue[]>(DEFAULT_CAPTION_CUES);
  const showCaptionsRef = useRef<boolean>(true);

  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [foleyEnabled, setFoleyEnabled] = useState<boolean>(true);
  const [exportFps, setExportFps] = useState<ExportFps>(30);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('assets');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [guides, setGuides] = useState<GuideSettings>({
    showSafeZones: false,
    showIgCrop: false,
    showMobileUi: false,
    showCaptions: true,
    autoCutoutBg: true,
    atmosphericGrade: true,
    moodBlend: 75,
  });

  const [sprites, setSprites] = useState<SpriteAssetSlot[]>(buildInitialSprites);
  const [spritePreviews, setSpritePreviews] = useState<
    Partial<Record<SpriteSlotId, string>>
  >({});
  const [captions, setCaptions] = useState<CaptionCue[]>(DEFAULT_CAPTION_CUES);
  const [voiceover, setVoiceover] = useState<VoiceoverAsset>({
    url: null,
    fileName: null,
    duration: null,
    volume: 1.0,
    muted: false,
    offsetSeconds: 0,
  });

  const [exportState, setExportState] = useState<ExportProgress>({
    active: false,
    progress: 0,
    currentTime: 0,
    totalDuration: TOTAL_DURATION,
    fps: 30,
    statusText: '',
    mimeType: '',
    error: null,
  });

  // Keep refs synchronized
  useEffect(() => {
    captionsRef.current = captions;
    renderOverlayAtTime(timeRef.current);
  }, [captions]);

  useEffect(() => {
    showCaptionsRef.current = guides.showCaptions;
    renderOverlayAtTime(timeRef.current);
  }, [guides.showCaptions]);

  useEffect(() => {
    loopingRef.current = isLooping;
  }, [isLooping]);

  const renderOverlayAtTime = useCallback((t: number) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(180, Math.round(rect.width * dpr));
    const targetH = Math.max(320, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawBroadcastOverlay(ctx, canvas.width, canvas.height, {
      time: t,
      captions: captionsRef.current,
      showCaptions: showCaptionsRef.current,
    });
  }, []);

  // Mount Three.js WebGL Engine + Audio Mixer once
  useEffect(() => {
    const mountEl = webglMountRef.current;
    if (!mountEl) return;

    const engine = new AlcatrazDioramaEngine(mountEl);
    engineRef.current = engine;

    const mixer = new StudioAudioMixer();
    audioMixerRef.current = mixer;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          engine.resize(width, height);
          renderOverlayAtTime(timeRef.current);
        }
      }
    });
    resizeObserver.observe(mountEl);

    // Ensure web fonts have loaded then redraw overlay crisp
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        renderOverlayAtTime(timeRef.current);
      });
    }

    renderOverlayAtTime(0);

    return () => {
      resizeObserver.disconnect();
      engine.dispose();
      mixer.dispose();
      engineRef.current = null;
      audioMixerRef.current = null;
    };
  }, [renderOverlayAtTime]);

  // Process and push sprites into Three.js whenever URLs, cutout, or atmospheric grade change
  useEffect(() => {
    let cancelled = false;

    const syncAllSprites = async () => {
      const engine = engineRef.current;
      if (!engine) return;

      for (const slot of sprites) {
        if (cancelled) return;
        if (slot.isFallback || !slot.currentUrl) {
          const fallbackCanvas = createFallbackSilhouetteCanvas(slot.id);
          engine.setSpriteCanvas(slot.id, fallbackCanvas);
          setSpritePreviews((prev) => ({
            ...prev,
            [slot.id]: fallbackCanvas.toDataURL('image/png'),
          }));
          continue;
        }

        try {
          let img = imageCacheRef.current.get(slot.currentUrl);
          if (!img) {
            img = await loadHtmlImage(slot.currentUrl);
            imageCacheRef.current.set(slot.currentUrl, img);
          }
          if (cancelled) return;

          const processed = processSpriteToCutoutCanvas(img, {
            autoCutoutBg: guides.autoCutoutBg,
            atmosphericGrade: guides.atmosphericGrade,
            moodBlend: guides.moodBlend,
            maxDim: 1024,
          });
          engine.setSpriteCanvas(slot.id, processed.canvas);

          // Generate lightweight thumbnail preview for the inspector card
          const thumb = document.createElement('canvas');
          const scale = Math.min(1, 220 / Math.max(processed.width, processed.height));
          thumb.width = Math.max(1, Math.round(processed.width * scale));
          thumb.height = Math.max(1, Math.round(processed.height * scale));
          const tCtx = thumb.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(processed.canvas, 0, 0, thumb.width, thumb.height);
            setSpritePreviews((prev) => ({
              ...prev,
              [slot.id]: thumb.toDataURL('image/png'),
            }));
          }
        } catch {
          const fallbackCanvas = createFallbackSilhouetteCanvas(slot.id);
          engine.setSpriteCanvas(slot.id, fallbackCanvas);
        }
      }
    };

    const timerId = window.setTimeout(() => {
      void syncAllSprites();
    }, 35);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [sprites, guides.autoCutoutBg, guides.atmosphericGrade, guides.moodBlend]);

  // Sync audio mixer settings
  useEffect(() => {
    audioMixerRef.current?.setFoleyEnabled(foleyEnabled);
  }, [foleyEnabled]);

  useEffect(() => {
    audioMixerRef.current?.setVoiceSettings(
      voiceover.volume,
      voiceover.muted,
      voiceover.offsetSeconds,
    );
  }, [voiceover.volume, voiceover.muted, voiceover.offsetSeconds]);

  // Timeline animation loop (only runs while playing; zero idle CPU burn when paused!)
  useEffect(() => {
    playingRef.current = isPlaying;
    engineRef.current?.setPlaying(isPlaying);

    if (!isPlaying) {
      audioMixerRef.current?.pausePlayback();
      return;
    }

    if (timeRef.current >= TOTAL_DURATION - 0.03) {
      timeRef.current = 0;
      setCurrentTime(0);
    }

    audioMixerRef.current?.startPlayback(timeRef.current);
    lastFrameWallRef.current = performance.now();
    lastUiSyncRef.current = 0;

    let rafId = 0;
    const step = (now: number) => {
      if (!playingRef.current) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameWallRef.current) / 1000));
      lastFrameWallRef.current = now;

      let nextT = timeRef.current + dt;
      if (nextT >= TOTAL_DURATION) {
        if (loopingRef.current) {
          nextT = 0;
          audioMixerRef.current?.seekTo(0, true);
        } else {
          nextT = TOTAL_DURATION;
          playingRef.current = false;
          setIsPlaying(false);
          audioMixerRef.current?.pausePlayback();
        }
      }

      timeRef.current = nextT;
      engineRef.current?.setTime(nextT);
      renderOverlayAtTime(nextT);
      audioMixerRef.current?.syncDuringPlayback(nextT);

      // Throttle React scrubber UI updates to ~20Hz so DOM never fights 60fps canvas
      if (now - lastUiSyncRef.current >= 48 || !playingRef.current) {
        lastUiSyncRef.current = now;
        setCurrentTime(nextT);
      }

      if (playingRef.current) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, renderOverlayAtTime]);

  const handleSeek = useCallback(
    (seconds: number) => {
      const clamped = clampTime(seconds);
      timeRef.current = clamped;
      setCurrentTime(clamped);
      engineRef.current?.setTime(clamped);
      renderOverlayAtTime(clamped);
      audioMixerRef.current?.seekTo(clamped, playingRef.current);
    },
    [renderOverlayAtTime],
  );

  const handleTogglePlay = useCallback(() => {
    if (exportState.active) return;
    setIsPlaying((prev) => !prev);
  }, [exportState.active]);

  const handleRewind = useCallback(() => {
    handleSeek(0);
  }, [handleSeek]);

  // Keyboard shortcuts: Space to Play/Pause, Left/Right arrows to nudge 0.5s
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(timeRef.current + 0.5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(timeRef.current - 0.5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSeek, handleTogglePlay]);

  const showTransientMessage = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const handleUploadSingleSprite = useCallback(
    (slotId: SpriteSlotId, file: File) => {
      const url = URL.createObjectURL(file);
      setSprites((prev) =>
        prev.map((item) => {
          if (item.id !== slotId) return item;
          if (item.isCustom && item.currentUrl) {
            URL.revokeObjectURL(item.currentUrl);
          }
          return {
            ...item,
            currentUrl: url,
            sourceLabel: file.name,
            isCustom: true,
            isFallback: false,
          };
        }),
      );
      showTransientMessage(`Loaded ${file.name} into slot ${slotId}.png`);
    },
    [showTransientMessage],
  );

  const handleResetSprite = useCallback((slotId: SpriteSlotId) => {
    setSprites((prev) =>
      prev.map((item) => {
        if (item.id !== slotId) return item;
        if (item.isCustom && item.currentUrl) {
          URL.revokeObjectURL(item.currentUrl);
        }
        return {
          ...item,
          currentUrl: item.defaultUrl,
          sourceLabel: 'Pre-loaded Artwork',
          isCustom: false,
          isFallback: false,
        };
      }),
    );
  }, []);

  const handleClearSprite = useCallback((slotId: SpriteSlotId) => {
    setSprites((prev) =>
      prev.map((item) => {
        if (item.id !== slotId) return item;
        if (item.isCustom && item.currentUrl) {
          URL.revokeObjectURL(item.currentUrl);
        }
        return {
          ...item,
          currentUrl: null,
          sourceLabel: 'Silhouette Fallback',
          isCustom: false,
          isFallback: true,
        };
      }),
    );
  }, []);

  const handleUploadVoiceover = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      setVoiceover((prev) => {
        if (prev.url) URL.revokeObjectURL(prev.url);
        return {
          ...prev,
          url,
          fileName: file.name,
          duration: null,
          muted: false,
        };
      });
      const dur = await audioMixerRef.current?.loadVoiceUrl(url);
      setVoiceover((prev) => ({ ...prev, duration: dur ?? null }));
      showTransientMessage(`Loaded narration track: ${file.name}`);
    },
    [showTransientMessage],
  );

  const handleClearVoiceover = useCallback(() => {
    setVoiceover((prev) => {
      if (prev.url) URL.revokeObjectURL(prev.url);
      return {
        ...prev,
        url: null,
        fileName: null,
        duration: null,
      };
    });
    void audioMixerRef.current?.loadVoiceUrl(null);
  }, []);

  const handleUploadFilesBatch = useCallback(
    (files: FileList | File[]) => {
      const arr = Array.from(files);
      let mappedCount = 0;
      for (const file of arr) {
        const target = parseAssetTargetFromFilename(file.name);
        if (!target) continue;
        if (target.kind === 'audio') {
          void handleUploadVoiceover(file);
          mappedCount++;
        } else {
          handleUploadSingleSprite(target.slot, file);
          mappedCount++;
        }
      }
      if (mappedCount === 0 && arr.length > 0) {
        showTransientMessage(
          'Rename files 0.png–5.png or voice.mp3, or use a slot Replace button.',
        );
      }
    },
    [handleUploadSingleSprite, handleUploadVoiceover, showTransientMessage],
  );

  const handleToggleGuide = useCallback((key: BooleanGuideKey) => {
    setGuides((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleUpdateMoodBlend = useCallback((blend: number) => {
    const clamped = Math.max(0, Math.min(100, blend));
    setGuides((prev) => ({ ...prev, moodBlend: clamped }));
  }, []);

  const handleUpdateCaptionText = useCallback((cueId: string, rawInput: string) => {
    setCaptions((prev) =>
      prev.map((c) =>
        c.id === cueId ? { ...c, segments: parseBracketedCaption(rawInput) } : c,
      ),
    );
  }, []);

  const handleExportVideo = useCallback(async () => {
    const engine = engineRef.current;
    const mixer = audioMixerRef.current;
    if (!engine || !mixer || exportState.active) return;

    setIsPlaying(false);
    const controller = new AbortController();
    exportAbortRef.current = controller;

    setExportState({
      active: true,
      progress: 0,
      currentTime: 0,
      totalDuration: TOTAL_DURATION,
      fps: exportFps,
      statusText: `Pre-warming shaders & encoding ${exportFps} FPS vertical video...`,
      mimeType: '',
      error: null,
    });

    try {
      const result = await exportVerticalShortsVideo({
        engine,
        audioMixer: mixer,
        captions: captionsRef.current,
        showCaptions: showCaptionsRef.current,
        exportFps,
        signal: controller.signal,
        onProgress: (progress, currentT, mimeType) => {
          setExportState((prev) => ({
            ...prev,
            progress,
            currentTime: currentT,
            mimeType,
            statusText: `Recording ${mimeType.includes('mp4') ? 'MP4' : 'WebM'} at 1080×1920 (${exportFps} FPS)...`,
          }));
        },
      });

      const mb = (result.sizeBytes / (1024 * 1024)).toFixed(1);
      showTransientMessage(`Exported ${result.fileName} (${mb} MB · ${exportFps} FPS)`);
      setExportState((prev) => ({ ...prev, active: false, progress: 1 }));
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (isAbort) {
        showTransientMessage('Video export cancelled.');
      } else {
        const msg = err instanceof Error ? err.message : 'Export failed.';
        showTransientMessage(msg);
      }
      setExportState((prev) => ({
        ...prev,
        active: false,
        error: isAbort ? null : String(err),
      }));
    } finally {
      exportAbortRef.current = null;
      renderOverlayAtTime(timeRef.current);
    }
  }, [exportFps, exportState.active, renderOverlayAtTime, showTransientMessage]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const { scene: activeScene } = useMemo(
    () => getSceneAtTime(currentTime),
    [currentTime],
  );

  const activeCaptionText = useMemo(() => {
    const hit = getCaptionAtTime(currentTime, captions);
    if (!hit) return '';
    return hit.cue.segments.map((s) => s.text).join('').trim();
  }, [currentTime, captions]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0D10] text-[#E6E4DF]">
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="shrink-0 h-14 px-3 sm:px-6 border-b border-white/10 bg-[#0F1218] flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Single-line display wordmark */}
        <h1 className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-[#F5F2EB] whitespace-nowrap shrink-0">
          Alcatraz 1962 Studio
        </h1>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Studio workspace views"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {(
            [
              { tab: 'assets', label: 'Assets' },
              { tab: 'scenes', label: 'Scenes' },
              { tab: 'captions', label: 'Captions' },
            ] as Array<{ tab: InspectorTab; label: string }>
          ).map((item) => {
            const active = inspectorOpen && inspectorTab === item.tab;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => {
                  setInspectorOpen(true);
                  setInspectorTab(item.tab);
                }}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-400 text-[#F6F4EE]'
                    : 'border-transparent text-[#9498A3] hover:text-[#E6E4DF]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setInspectorOpen((prev) => !prev)}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              !inspectorOpen
                ? 'border-amber-400 text-[#F6F4EE]'
                : 'border-transparent text-[#9498A3] hover:text-[#E6E4DF]'
            }`}
          >
            {inspectorOpen ? 'Hide Panel' : 'Show Panel'}
          </button>
        </nav>

        {/* Zone 3: 30/60 FPS selector + primary Export CTA */}
        <div className="shrink-0 flex items-center gap-2">
          <div
            role="group"
            aria-label="Export frame rate"
            className="hidden sm:inline-flex items-center rounded-lg border border-white/10 bg-[#151921] p-0.5 text-[11px] font-mono"
          >
            {([30, 60] as ExportFps[]).map((fpsOption) => (
              <button
                key={fpsOption}
                type="button"
                disabled={exportState.active}
                aria-pressed={exportFps === fpsOption}
                onClick={() => setExportFps(fpsOption)}
                className={`px-2 py-1 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  exportFps === fpsOption
                    ? 'bg-[#262D3B] text-amber-300'
                    : 'text-[#8D919B] hover:text-[#E6E4DF]'
                }`}
              >
                {fpsOption} FPS
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exportState.active}
            aria-label="Export Video (1080×1920)"
            onClick={() => void handleExportVideo()}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-amber-500/50 text-[#0B0D10] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
          >
            {exportState.active ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>
                  Export Video
                  <span className="hidden sm:inline"> (1080×1920)</span>
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Transient notification bar (only visible after upload/export action) */}
      {statusBanner && (
        <div
          role="status"
          className="shrink-0 bg-[#1B2029] border-b border-amber-500/30 px-6 py-2 text-xs text-amber-200 flex items-center justify-between"
        >
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[#9A9EA8] hover:text-white text-xs ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Workspace: Centered 9:16 Stage + Docked Inspector */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        <ShortsStage
          webglMountRef={webglMountRef}
          overlayCanvasRef={overlayCanvasRef}
          guides={guides}
          onToggleGuide={handleToggleGuide}
          activeScene={activeScene}
          currentTime={currentTime}
          activeCaptionText={activeCaptionText}
          isPlaying={isPlaying}
          exportState={exportState}
          onCancelExport={handleCancelExport}
          onCanvasClickTogglePlay={handleTogglePlay}
        />

        {inspectorOpen && (
          <StudioInspector
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            sprites={sprites}
            spritePreviews={spritePreviews}
            voiceover={voiceover}
            guides={guides}
            activeScene={activeScene}
            captions={captions}
            onUploadFilesBatch={handleUploadFilesBatch}
            onUploadSingleSprite={handleUploadSingleSprite}
            onResetSprite={handleResetSprite}
            onClearSprite={handleClearSprite}
            onUploadVoiceover={(f) => void handleUploadVoiceover(f)}
            onClearVoiceover={handleClearVoiceover}
            onUpdateVoiceover={(patch) =>
              setVoiceover((prev) => ({ ...prev, ...patch }))
            }
            onToggleGuide={handleToggleGuide}
            onUpdateMoodBlend={handleUpdateMoodBlend}
            onJumpToScene={(sec) => handleSeek(sec)}
            onUpdateCaptionText={handleUpdateCaptionText}
            onResetCaptions={() => setCaptions(DEFAULT_CAPTION_CUES)}
          />
        )}
      </main>

      {/* Bottom Timeline Engine Dock */}
      <TimelineDock
        currentTime={currentTime}
        isPlaying={isPlaying}
        isLooping={isLooping}
        foleyEnabled={foleyEnabled}
        voiceover={voiceover}
        activeScene={activeScene}
        disabled={exportState.active}
        onTogglePlay={handleTogglePlay}
        onRewind={handleRewind}
        onToggleLoop={() => setIsLooping((p) => !p)}
        onToggleFoley={() => setFoleyEnabled((p) => !p)}
        onToggleVoiceMute={() =>
          setVoiceover((prev) => ({ ...prev, muted: !prev.muted }))
        }
        onSeek={handleSeek}
      />
    </div>
  );
}
