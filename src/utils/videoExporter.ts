import {
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  TARGET_FPS,
  TOTAL_DURATION,
} from '../core/timeline';
import type { CaptionCue } from '../types/studio';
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
 * Records the complete 0.0s - 28.5s vertical 1080x1920 Shorts video using
 * composite canvas.captureStream(60) + Web Audio MediaStream + MediaRecorder,
 * then downloads the resulting file directly to the user's computer.
 */
export async function exportVerticalShortsVideo(
  options: RunVideoExportOptions,
): Promise<{ fileName: string; mimeType: string; sizeBytes: number }> {
  const { engine, audioMixer, captions, showCaptions, onProgress, signal } = options;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const { mimeType, extension } = detectSupportedExportMime();

  // Dedicated 1080x1920 composite canvas (WebGL 2.5D scene + broadcast captions & UNSOLVED stamp)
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

  const videoStream = compositeCanvas.captureStream(TARGET_FPS);
  const audioStream = audioMixer.getRecordingStream();
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioStream.getAudioTracks(),
  ]);

  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 10_000_000,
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
    // Draw frame 0 before starting MediaRecorder so first keyframe is never blank
    const firstFrame = engine.renderAtTime(0);
    ctx.drawImage(firstFrame, 0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
    drawBroadcastOverlay(overlayCtx, EXPORT_WIDTH, EXPORT_HEIGHT, {
      time: 0,
      captions,
      showCaptions,
    });
    ctx.drawImage(overlayCanvas, 0, 0);

    recorder.start(250);
    audioMixer.startPlayback(0);

    const startWall = performance.now();
    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (signal.aborted) {
          reject(new DOMException('Export cancelled', 'AbortError'));
          return;
        }
        const elapsedSec = (performance.now() - startWall) / 1000;
        const clampedT = Math.min(TOTAL_DURATION, elapsedSec);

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

    const fileName = `alcatraz-1962-short-1080x1920.${extension}`;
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
