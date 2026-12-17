import type { SpriteSlotId } from '../types/studio';

export interface ProcessedSpriteResult {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  hadNativeAlpha: boolean;
}

/**
 * Loads an image from URL (local /assets/... or object URL) into an HTMLImageElement.
 */
export function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load sprite image: ${url}`));
    img.src = url;
  });
}

/**
 * Removes solid light-gray studio backdrops via border-seeded BFS flood-fill,
 * preserving interior light tones (white eyes, striped uniform, skin) bounded by dark ink lines.
 * Automatically skips removal when the uploaded PNG already has native border transparency.
 */
export function processSpriteToCutoutCanvas(
  img: HTMLImageElement,
  autoCutoutBg: boolean,
  maxDim = 1024,
): ProcessedSpriteResult {
  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 910;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas, width: w, height: h, hadNativeAlpha: false };
  }

  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Check if border pixels already have native transparency
  const cornerOffsets = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
    Math.floor(w / 2) * 4,
  ];
  let transparentCorners = 0;
  for (const off of cornerOffsets) {
    if (data[off + 3] < 220) transparentCorners++;
  }
  const hadNativeAlpha = transparentCorners >= 3;

  if (!autoCutoutBg || hadNativeAlpha) {
    return { canvas, width: w, height: h, hadNativeAlpha };
  }

  // Sample border color (median-like average across perimeter pixels)
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  const sampleStep = Math.max(1, Math.floor(Math.min(w, h) / 48));
  for (let x = 0; x < w; x += sampleStep) {
    for (const y of [0, 1, h - 2, h - 1]) {
      const idx = (y * w + x) * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      count++;
    }
  }
  for (let y = 0; y < h; y += sampleStep) {
    for (const x of [0, 1, w - 2, w - 1]) {
      const idx = (y * w + x) * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      count++;
    }
  }
  const bgR = rSum / Math.max(1, count);
  const bgG = gSum / Math.max(1, count);
  const bgB = bSum / Math.max(1, count);

  // BFS flood-fill from all 4 borders through pixels matching background studio gray
  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const colorDistSq = (idx: number): number => {
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return dr * dr + dg * dg + db * db;
  };

  // Studio gray backgrounds have slight JPEG/compression noise (~18-26 per channel).
  // Thick Tim Burton black ink outlines have huge distance (>150 per channel), acting as airtight barriers.
  const hardThreshSq = 38 * 38 * 3;
  const maxSaturationForBg = 28;

  const isBgCandidate = (p: number): boolean => {
    const idx = p * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat > maxSaturationForBg) return false;
    return colorDistSq(idx) <= hardThreshSq;
  };

  const enqueueBorder = (x: number, y: number) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    if (isBgCandidate(p)) {
      isBg[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueBorder(x, 0);
    enqueueBorder(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueBorder(0, y);
    enqueueBorder(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;

    if (x > 0) {
      const n = p - 1;
      if (!visited[n]) {
        visited[n] = 1;
        if (isBgCandidate(n)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }
    if (x < w - 1) {
      const n = p + 1;
      if (!visited[n]) {
        visited[n] = 1;
        if (isBgCandidate(n)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }
    if (y > 0) {
      const n = p - w;
      if (!visited[n]) {
        visited[n] = 1;
        if (isBgCandidate(n)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }
    if (y < h - 1) {
      const n = p + w;
      if (!visited[n]) {
        visited[n] = 1;
        if (isBgCandidate(n)) {
          isBg[n] = 1;
          queue[tail++] = n;
        }
      }
    }
  }

  // Also clear small enclosed gray background pockets trapped between legs/arms/raft splashes
  // that closely match the studio backdrop color and sit near dark outlines
  const innerBgThreshSq = 18 * 18 * 3;
  for (let p = 0; p < w * h; p++) {
    if (isBg[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // Soft 1-pixel anti-alias fringe cleanup around the border of removed background
  // so no bright gray halo appears against the dark gothic diorama
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (isBg[p]) continue;
      const touchesBg =
        isBg[p - 1] || isBg[p + 1] || isBg[p - w] || isBg[p + w];
      if (!touchesBg) continue;

      const idx = p * 4;
      const dist = Math.sqrt(colorDistSq(idx) / 3);
      if (dist < 62) {
        const alphaScale = Math.max(0, Math.min(1, (dist - 22) / 40));
        data[idx + 3] = Math.round(data[idx + 3] * alphaScale);
        // Darken fringe slightly toward ink outline to eliminate bright gray halo
        data[idx] = Math.round(data[idx] * (0.45 + 0.55 * alphaScale));
        data[idx + 1] = Math.round(data[idx + 1] * (0.45 + 0.55 * alphaScale));
        data[idx + 2] = Math.round(data[idx + 2] * (0.45 + 0.55 * alphaScale));
      }
    }
  }

  // Second subtle pass to clean tiny isolated 1-pixel gray speckles touching alpha=0
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      if (lum > 170 && colorDistSq(idx) < innerBgThreshSq) {
        let zeroNeighbors = 0;
        if (data[(p - 1) * 4 + 3] < 40) zeroNeighbors++;
        if (data[(p + 1) * 4 + 3] < 40) zeroNeighbors++;
        if (data[(p - w) * 4 + 3] < 40) zeroNeighbors++;
        if (data[(p + w) * 4 + 3] < 40) zeroNeighbors++;
        if (zeroNeighbors >= 2) {
          data[idx + 3] = Math.round(data[idx + 3] * 0.2);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, width: w, height: h, hadNativeAlpha: false };
}

/**
 * Generates an atmospheric gothic storybook silhouette fallback canvas when a sprite slot is cleared.
 */
export function createFallbackSilhouetteCanvas(slot: SpriteSlotId): HTMLCanvasElement {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, w, h);

  // Subtle parchment-charcoal card silhouette
  ctx.save();
  ctx.fillStyle = '#1d2229';
  ctx.strokeStyle = '#c8bca6';
  ctx.lineWidth = 4;

  // Stylized Tim Burton silhouette figure unique per slot
  ctx.beginPath();
  if (slot === 2) {
    // Sleeping decoy head on pillow + lantern glow
    ctx.roundRect(70, 390, 372, 220, 28);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(245, 370, 82, 0, Math.PI * 2);
    ctx.fillStyle = '#2c313a';
    ctx.fill();
    ctx.stroke();
    // Lantern silhouette
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(410, 415, 30, 0, Math.PI * 2);
    ctx.fill();
  } else if (slot === 4) {
    // Raft silhouette with 3 figures
    ctx.beginPath();
    ctx.ellipse(256, 560, 195, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const [cx, cy, r] of [
      [145, 380, 44],
      [256, 335, 56],
      [365, 385, 44],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#282d36';
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Standing / active inmate silhouette
    ctx.beginPath();
    ctx.arc(256, 215, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(184, 300, 144, 210, 26);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(196, 505, 48, 170, 14);
    ctx.roundRect(268, 505, 48, 170, 14);
    ctx.fill();
    ctx.stroke();
  }

  // Slot index label
  ctx.fillStyle = '#e6dec8';
  ctx.font = '800 38px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SPRITE ${slot}.PNG`, w / 2, 695);
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText('Drop PNG to replace silhouette', w / 2, 730);
  ctx.restore();

  return canvas;
}
