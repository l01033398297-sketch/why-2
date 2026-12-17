import type { SpriteSlotId } from '../types/studio';

export interface ProcessedSpriteResult {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  hadNativeAlpha: boolean;
}

export interface SpriteProcessOptions {
  autoCutoutBg: boolean;
  atmosphericGrade: boolean;
  moodBlend: number; // 0..100
  maxDim?: number;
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
 * then applies the optional "Alcatraz Atmospheric Color Grade" pass (gamma ~1.20,
 * exposure ~0.82, slate-blue shadow / warm parchment highlight split-tone, ~0.82 saturation,
 * and a 2px soft interior edge vignette) so illustrated sprites fuse into the 3D cutaway diorama.
 */
export function processSpriteToCutoutCanvas(
  img: HTMLImageElement,
  options: SpriteProcessOptions,
): ProcessedSpriteResult {
  const { autoCutoutBg, atmosphericGrade, moodBlend, maxDim = 1024 } = options;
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

  if (autoCutoutBg && !hadNativeAlpha) {
    removeStudioBackdrop(data, w, h);
  }

  // Apply Alcatraz Atmospheric Color Grade + 2px interior border halo cleanup
  const blend = atmosphericGrade ? Math.max(0, Math.min(1, moodBlend / 100)) : 0;
  if (blend > 0.005) {
    applyAlcatrazAtmosphericGrade(data, w, h, blend);
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, width: w, height: h, hadNativeAlpha };
}

function removeStudioBackdrop(data: Uint8ClampedArray, w: number, h: number): void {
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

  for (let p = 0; p < w * h; p++) {
    if (isBg[p]) {
      data[p * 4 + 3] = 0;
    }
  }

  // Fringe cleanup right along the cutout edge
  const innerBgThreshSq = 18 * 18 * 3;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (isBg[p]) continue;
      const touchesBg =
        isBg[p - 1] || isBg[p + 1] || isBg[p - w] || isBg[p + w];
      if (!touchesBg) continue;

      const idx = p * 4;
      const dist = Math.sqrt(colorDistSq(idx) / 3);
      if (dist < 64) {
        const alphaScale = Math.max(0, Math.min(1, (dist - 22) / 42));
        data[idx + 3] = Math.round(data[idx + 3] * alphaScale);
        data[idx] = Math.round(data[idx] * (0.42 + 0.58 * alphaScale));
        data[idx + 1] = Math.round(data[idx + 1] * (0.42 + 0.58 * alphaScale));
        data[idx + 2] = Math.round(data[idx + 2] * (0.42 + 0.58 * alphaScale));
      }
    }
  }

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
          data[idx + 3] = Math.round(data[idx + 3] * 0.18);
        }
      }
    }
  }
}

/**
 * Alcatraz Atmospheric Color Grade:
 * - Gamma curve (~1.20) + exposure pull (~0.82) to tame bright paper highlights while keeping black ink crisp.
 * - Gothic split-tone: subtle cool slate-blue (#8FA8BE) in shadows, warm weathered parchment (#DFC8A6) in mid-highlights.
 * - Saturation tamed (~0.82) + 2px interior cutout-edge darkening so sprites fuse cleanly into the 3D scene.
 */
function applyAlcatrazAtmosphericGrade(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  blend: number,
): void {
  // Compute 2px interior distance mask from transparent pixels
  const edgeDist = new Uint8Array(w * h);
  edgeDist.fill(3);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (data[p * 4 + 3] < 45) {
        edgeDist[p] = 0;
      }
    }
  }
  // Pass 1: distance 1 from transparent edge
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (edgeDist[p] === 0) continue;
      if (
        edgeDist[p - 1] === 0 ||
        edgeDist[p + 1] === 0 ||
        edgeDist[p - w] === 0 ||
        edgeDist[p + w] === 0
      ) {
        edgeDist[p] = 1;
      }
    }
  }
  // Pass 2: distance 2 from transparent edge
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (edgeDist[p] <= 1) continue;
      if (
        edgeDist[p - 1] === 1 ||
        edgeDist[p + 1] === 1 ||
        edgeDist[p - w] === 1 ||
        edgeDist[p + w] === 1
      ) {
        edgeDist[p] = 2;
      }
    }
  }

  // Shadow tint #8FA8BE (normalized) & Highlight tint #DFC8A6 (normalized)
  const shR = 0x8f / 255;
  const shG = 0xa8 / 255;
  const shB = 0xbe / 255;
  const hiR = 0xdf / 255;
  const hiG = 0xc8 / 255;
  const hiB = 0xa6 / 255;

  const gamma = 1.2;
  const exposure = 0.82;
  const satFactor = 0.82;

  for (let p = 0; p < w * h; p++) {
    const idx = p * 4;
    const alpha = data[idx + 3];
    if (alpha === 0) continue;

    const origR = data[idx] / 255;
    const origG = data[idx + 1] / 255;
    const origB = data[idx + 2] / 255;

    // 1. Gamma & exposure pull (naturally preserves deep black ink near 0)
    let r = Math.pow(origR, gamma) * exposure;
    let g = Math.pow(origG, gamma) * exposure;
    let b = Math.pow(origB, gamma) * exposure;

    // 2. Desaturate slightly (~0.82)
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * satFactor;
    g = lum + (g - lum) * satFactor;
    b = lum + (b - lum) * satFactor;

    // 3. Split-tone gothic tint (cool slate in shadows, warm parchment in mid-highlights)
    const hiWeight = Math.max(0, Math.min(1, (lum - 0.18) / 0.62));
    const inkProtect = Math.max(0, Math.min(1, (lum - 0.04) / 0.14));
    const tintR = shR * (1 - hiWeight) + hiR * hiWeight;
    const tintG = shG * (1 - hiWeight) + hiG * hiWeight;
    const tintB = shB * (1 - hiWeight) + hiB * hiWeight;

    const tintStrength = 0.38 * inkProtect;
    r = r * (1 - tintStrength) + r * tintR * 1.18 * tintStrength;
    g = g * (1 - tintStrength) + g * tintG * 1.18 * tintStrength;
    b = b * (1 - tintStrength) + b * tintB * 1.18 * tintStrength;

    // 4. Soft 2px interior border darkening to kill any sticker rim halo
    const ed = edgeDist[p];
    if (ed === 1) {
      r *= 0.68;
      g *= 0.68;
      b *= 0.7;
    } else if (ed === 2) {
      r *= 0.86;
      g *= 0.86;
      b *= 0.88;
    }

    // Blend graded color with original according to Mood Blend slider
    const outR = origR + (r - origR) * blend;
    const outG = origG + (g - origG) * blend;
    const outB = origB + (b - origB) * blend;

    data[idx] = Math.max(0, Math.min(255, Math.round(outR * 255)));
    data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 255)));
    data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 255)));
  }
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
  ctx.save();
  ctx.fillStyle = '#1d2229';
  ctx.strokeStyle = '#c8bca6';
  ctx.lineWidth = 4;

  ctx.beginPath();
  if (slot === 2) {
    ctx.roundRect(70, 390, 372, 220, 28);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(245, 370, 82, 0, Math.PI * 2);
    ctx.fillStyle = '#2c313a';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(410, 415, 30, 0, Math.PI * 2);
    ctx.fill();
  } else if (slot === 4) {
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
