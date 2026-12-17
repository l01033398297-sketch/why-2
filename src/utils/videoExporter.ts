import {
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  TOTAL_DURATION,
} from '../core/timeline';
import type { CaptionCue, ExportFps } from '../types/studio';
import { drawBroadcastOverlay } from './broadcastOverlay';
import type { StudioAudioMixer } from './foleyAudio';

export interface ExportEngineHooks {
  beginExportMode: (width: number, height: number) => void;
  renderAtTime: (seconds: number) => HTMLCanvasElement;
  endExportMode: () => void;
}

export interface RunVideoExportOptions {
  engine: ExportEngineHooks;
  audioMixer: StudioAudioMixer;
  captions: CaptionCue[];
  showCaptions: boolean;
  exportFps: ExportFps;
  onProgress: (progress: number, currentTime: number, mimeType: string) => void;
  signal: AbortSignal;
}

export function detectSupportedExportMime(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

/**
 * Smooth 1080x1920 vertical Shorts exporter supporting 30 FPS (default) or 60 FPS.
 * Pre-warms WebGL shaders & frame 0 before starting MediaRecorder so Beat 1 never stutters,
 * and composites the complete 2D broadcast overlay (1-2 word pop captions, in-world labels,
 * counters, and UNSOLVED stamp) over every exported WebGL frame.
 */
export async function exportVerticalShortsVideo(
  options: RunVideoExportOptions,
): Promise<{ fileName: string; mimeType: string; sizeBytes: number }> {
  const {
    engine,
    audioMixer,
    captions,
    showCaptions,
    exportFps,
    onProgress,
    signal,
  } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const { mimeType, extension } = detectSupportedExportMime();

  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = EXPORT_WIDTH;
  compositeCanvas.height = EXPORT_HEIGHT;
  const ctx = compositeCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 1080x1920 export canvas context.');
  }

  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = EXPORT_WIDTH;
  overlayCanvas.height = EXPORT_HEIGHT;
  const overlayCtx = overlayCanvas.getContext('2d');
  if (!overlayCtx) {
    throw new Error('Could not initialize overlay export canvas context.');
  }

  const videoStream = compositeCanvas.captureStream(exportFps);
  const audioStream = audioMixer.getRecordingStream();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioStream.getAudioTracks(),
  ]);

  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: exportFps === 60 ? 12_000_000 : 8_500_000,
    audioBitsPerSecond: 192_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stoppedPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = () => {
      reject(new Error('MediaRecorder encountered an encoding error.'));
    };
  });

  engine.beginExportMode(EXPORT_WIDTH, EXPORT_HEIGHT);

  try {
    // Pre-warm shaders & draw frame 0 twice before starting MediaRecorder so Beat 1 opens smoothly
    for (let warm = 0; warm < 2; warm++) {
      const warmFrame = engine.renderAtTime(0);
      ctx.drawImage(warmFrame, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
      drawBroadcastOverlay(overlayCtx, EXPORT_WIDTH, EXPORT_HEIGHT, {
        time: 0,
        captions,
        showCaptions,
      });
      ctx.drawImage(overlayCanvas, 0, 0);
    }
    await new Promise((r) => requestAnimationFrame(r));

    recorder.start(250);
    audioMixer.startPlayback(0);

    const frameIntervalMs = 1000 / exportFps;
    const startWall = performance.now();
    let lastDrawWall = startWall - frameIntervalMs;

    await new Promise<void>((resolve, reject) => {
      const step = (now: number) => {
        if (signal.aborted) {
          reject(new DOMException('Export cancelled', 'AbortError'));
          return;
        }
        const elapsedSec = (now - startWall) / 1000;
        const clampedT = Math.min(TOTAL_DURATION, elapsedSec);

        // Pace draws cleanly to selected 30 FPS or 60 FPS budget to cut GPU load and avoid drops
        if (now - lastDrawWall >= frameIntervalMs - 2 || elapsedSec >= TOTAL_DURATION) {
          lastDrawWall = now;
          audioMixer.syncDuringPlayback(clampedT);
          const webglCanvas = engine.renderAtTime(clampedT);
          ctx.drawImage(webglCanvas, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
          drawBroadcastOverlay(overlayCtx, EXPORT_WIDTH, EXPORT_HEIGHT, {
            time: clampedT,
            captions,
            showCaptions,
          });
          ctx.drawImage(overlayCanvas, 0, 0);
          onProgress(Math.min(1, clampedT / TOTAL_DURATION), clampedT, mimeType);
        }

        if (elapsedSec >= TOTAL_DURATION) {
          resolve();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    audioMixer.pausePlayback();
    recorder.stop();
    const blob = await stoppedPromise;

    const fileName = `alcatraz-1962-cutaway-${exportFps}fps-1080x1920.${extension}`;
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

    return { fileName, mimeType, sizeBytes: blob.size };
  } finally {
    audioMixer.pausePlayback();
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    videoStream.getTracks().forEach((tr) => tr.stop());
    engine.endExportMode();
  }
}
