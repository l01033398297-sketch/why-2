import type { AssetKind, AssetSlotId } from '../types/studio';

export interface ProcessedAssetResult {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  hadNativeAlpha: boolean;
}

export interface AssetProcessOptions {
  slotId: AssetSlotId;
  kind: AssetKind;
  autoCutoutBg: boolean;
  atmosphericGrade: boolean;
  moodBlend: number; // 0..100 (default 40)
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
    img.onerror = () => reject(new Error(`Failed to load asset image: ${url}`));
    img.src = url;
  });
}

/**
 * Processes either a full-bleed background (NEVER gray-cutout!) or a character/action sprite:
 * - Backgrounds: high-res opaque canvas copy with subtle optional harmonization.
 * - Cutout sprites:
 *   1. Border-seeded BFS flood-fill removes flat #D8D8D8 studio gray backdrop.
 *   2. Targeted floor-shadow peel removes muddy light-gray shadows beneath raft/guard.
 *   3. Auto-cleans any bottom-right corner sparkle watermark to alpha = 0.
 *   4. Harmonized atmospheric grade (default 40% blend) + 2px interior rim-halo cleanup.
 */
export function processAssetToCanvas(
  img: HTMLImageElement,
  options: AssetProcessOptions,
): ProcessedAssetResult {
  const {
    slotId,
    kind,
    autoCutoutBg,
    atmosphericGrade,
    moodBlend,
    maxDim = kind === 'background' ? 1440 : 1080,
  } = options;

  const natW = img.naturalWidth || img.width || 540;
  const natH = img.naturalHeight || img.height || 960;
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

  // Full-bleed illustrated backgrounds NEVER run gray-cutout!
  if (kind === 'background') {
    return { canvas, width: w, height: h, hadNativeAlpha: false };
  }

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
    const bgSample = removeStudioBackdrop(data, w, h);

    // Punch out enclosed flat #D8D8D8 studio backdrop holes trapped inside arms/legs/pipe/oars
    if (
      slotId === 'climber' ||
      slotId === 'guard' ||
      slotId === '1' ||
      slotId === '1b_spoon' ||
      slotId === '4' ||
      slotId === '4b_raft' ||
      slotId === '5' ||
      slotId === '0'
    ) {
      removeEnclosedStudioHoles(data, w, h, bgSample.r, bgSample.g, bgSample.b);
    }

    // Extra clean floor-shadow feathering beneath raft (4 / 4b_raft) and guard
    if (slotId === '4' || slotId === '4b_raft' || slotId === 'guard') {
      peelSoftFloorShadow(data, w, h, bgSample.r, bgSample.g, bgSample.b);
    }

    // Auto-clean bottom-right watermark sparkle to alpha = 0
    cleanBottomRightWatermarkSparkle(data, w, h);
  }

  // Harmonized atmospheric grade (default 40% blend) + 2px interior border halo cleanup
  const blend = atmosphericGrade ? Math.max(0, Math.min(1, moodBlend / 100)) : 0;
  if (blend > 0.005) {
    applyHarmonizedGrade(data, w, h, blend);
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, width: w, height: h, hadNativeAlpha };
}

function removeStudioBackdrop(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): { r: number; g: number; b: number } {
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

  const hardThreshSq = 40 * 40 * 3;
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
  const innerBgThreshSq = 20 * 20 * 3;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (isBg[p]) continue;
      const touchesBg =
        isBg[p - 1] || isBg[p + 1] || isBg[p - w] || isBg[p + w];
      if (!touchesBg) continue;

      const idx = p * 4;
      const dist = Math.sqrt(colorDistSq(idx) / 3);
      if (dist < 66) {
        const alphaScale = Math.max(0, Math.min(1, (dist - 22) / 44));
        data[idx + 3] = Math.round(data[idx + 3] * alphaScale);
        data[idx] = Math.round(data[idx] * (0.45 + 0.55 * alphaScale));
        data[idx + 1] = Math.round(data[idx + 1] * (0.45 + 0.55 * alphaScale));
        data[idx + 2] = Math.round(data[idx + 2] * (0.45 + 0.55 * alphaScale));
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
          data[idx + 3] = Math.round(data[idx + 3] * 0.16);
        }
      }
    }
  }

  return { r: bgR, g: bgG, b: bgB };
}

/**
 * Surgically removes enclosed flat #D8D8D8 studio backdrop pockets trapped inside character loops
 * (between arms, legs, oars, and vertical pipes) while preserving eyes, skin, stripes, and foam.
 */
function removeEnclosedStudioHoles(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  bgR: number,
  bgG: number,
  bgB: number,
): void {
  const visited = new Uint8Array(w * h);
  const comp = new Int32Array(w * h);
  const holeMask = new Uint8Array(w * h);

  const isFlatStudioGray = (p: number): boolean => {
    const idx = p * 4;
    if (data[idx + 3] < 200) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat > 13) return false;
    return (
      Math.abs(r - bgR) <= 15 &&
      Math.abs(g - bgG) <= 15 &&
      Math.abs(b - bgB) <= 15
    );
  };

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const start = y * w + x;
      if (visited[start] || !isFlatStudioGray(start)) continue;

      let head = 0;
      let tail = 0;
      let distSum = 0;
      let satSum = 0;
      let borderCount = 0;
      let darkBorderCount = 0;

      visited[start] = 1;
      comp[tail++] = start;

      while (head < tail) {
        const p = comp[head++];
        const px = p % w;
        const py = (p - px) / w;
        const idx = p * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        distSum +=
          (Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB)) / 3;
        satSum += Math.max(r, g, b) - Math.min(r, g, b);

        const neighbors = [
          px > 1 ? p - 1 : -1,
          px < w - 2 ? p + 1 : -1,
          py > 1 ? p - w : -1,
          py < h - 2 ? p + w : -1,
        ];
        for (const n of neighbors) {
          if (n < 0) continue;
          if (isFlatStudioGray(n)) {
            if (!visited[n]) {
              visited[n] = 1;
              comp[tail++] = n;
            }
          } else {
            borderCount++;
            const nIdx = n * 4;
            const nAlpha = data[nIdx + 3];
            const nLum = (data[nIdx] + data[nIdx + 1] + data[nIdx + 2]) / 3;
            if (nAlpha > 80 && nLum < 145) {
              darkBorderCount++;
            }
          }
        }
      }

      const avgDist = distSum / Math.max(1, tail);
      const avgSat = satSum / Math.max(1, tail);
      const darkRatio = darkBorderCount / Math.max(1, borderCount);

      // Genuine studio-gray enclosed hole: flat neutral match bordered by dark ink outlines
      if (tail >= 110 && avgDist <= 11 && avgSat <= 8.5 && darkRatio >= 0.28) {
        for (let i = 0; i < tail; i++) {
          const p = comp[i];
          holeMask[p] = 1;
          data[p * 4 + 3] = 0;
        }
      }
    }
  }

  // Soft 1px fringe cleanup immediately bordering any punched interior hole
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (holeMask[p]) continue;
      if (
        !holeMask[p - 1] &&
        !holeMask[p + 1] &&
        !holeMask[p - w] &&
        !holeMask[p + w]
      ) {
        continue;
      }
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const dr = data[idx] - bgR;
      const dg = data[idx + 1] - bgG;
      const db = data[idx + 2] - bgB;
      const dist = Math.sqrt((dr * dr + dg * dg + db * db) / 3);
      if (dist < 56) {
        const alphaScale = Math.max(0, Math.min(1, (dist - 16) / 40));
        data[idx + 3] = Math.round(data[idx + 3] * alphaScale);
        data[idx] = Math.round(data[idx] * (0.45 + 0.55 * alphaScale));
        data[idx + 1] = Math.round(data[idx + 1] * (0.45 + 0.55 * alphaScale));
        data[idx + 2] = Math.round(data[idx + 2] * (0.45 + 0.55 * alphaScale));
      }
    }
  }
}

/**
 * Peels faint light-gray floor/water drop-shadows beneath the raft (4 / 4b_raft) and guard
 * while stopping immediately at dark ink outlines or crisp white foam splashes so zero
 * muddy gray oval floats over bg_bay.png or bg_cell.png.
 */
function peelSoftFloorShadow(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  bgR: number,
  bgG: number,
  bgB: number,
): void {
  const startY = Math.floor(h * 0.68);
  const bgLum = (bgR + bgG + bgB) / 3;
  const queue = new Int32Array(w * h);
  const queued = new Uint8Array(w * h);
  let head = 0;
  let tail = 0;

  const isSoftShadowPixel = (p: number): boolean => {
    const idx = p * 4;
    const alpha = data[idx + 3];
    if (alpha === 0) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // Preserve dark ink (< 146) and crisp bright white splash highlights (> 232)
    if (lum < 146 || lum > 232) return false;
    if (sat > 24) return false;
    // Neutral light-to-mid gray close to backdrop tone
    return Math.abs(lum - bgLum) < 72;
  };

  // Seed from lower-third shadow pixels adjacent to transparent backdrop
  for (let y = startY; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (!isSoftShadowPixel(p)) continue;
      if (
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - w) * 4 + 3] === 0 ||
        data[(p + w) * 4 + 3] === 0
      ) {
        queued[p] = 1;
        queue[tail++] = p;
      }
    }
  }

  // BFS peel inward through continuous light-gray floor shadow wash (stopped by ink lines)
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    data[p * 4 + 3] = 0;

    const neighbors = [
      x > 1 ? p - 1 : -1,
      x < w - 2 ? p + 1 : -1,
      y > startY ? p - w : -1,
      y < h - 2 ? p + w : -1,
    ];
    for (const n of neighbors) {
      if (n < 0 || queued[n]) continue;
      if (isSoftShadowPixel(n)) {
        queued[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Softly feather the 1px transition rim along the bottom third so waves blend organically
  for (let y = startY; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const touchesZero =
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - w) * 4 + 3] === 0 ||
        data[(p + w) * 4 + 3] === 0;
      if (!touchesZero) continue;
      const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      const sat =
        Math.max(data[idx], data[idx + 1], data[idx + 2]) -
        Math.min(data[idx], data[idx + 1], data[idx + 2]);
      if (lum > 140 && lum < 230 && sat < 26) {
        data[idx + 3] = Math.round(data[idx + 3] * 0.35);
      }
    }
  }
}

/**
 * Automatically clears any tiny isolated bright watermark sparkle inside the bottom-right corner
 * (both strict corner `x > 0.90*w && y > 0.92*h` and any isolated bright low-sat island in the
 * bottom-right margin `x > 0.75*w && y > 0.84*h`) to alpha = 0 after BFS cutout.
 */
function cleanBottomRightWatermarkSparkle(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): void {
  // 1. Strict bottom-right corner clear
  const cornerX = Math.floor(w * 0.9);
  const cornerY = Math.floor(h * 0.92);
  for (let y = cornerY; y < h; y++) {
    for (let x = cornerX; x < w; x++) {
      data[(y * w + x) * 4 + 3] = 0;
    }
  }

  // 2. Remove any isolated bright watermark diamond floating inside the bottom-right margin
  const roiX0 = Math.floor(w * 0.74);
  const roiY0 = Math.floor(h * 0.82);
  const roiW = w - roiX0;
  const roiH = h - roiY0;
  if (roiW <= 2 || roiH <= 2) return;

  const visited = new Uint8Array(roiW * roiH);
  const compPixels = new Int32Array(roiW * roiH);
  const maxSparkleArea = Math.round(w * h * 0.015);

  for (let ry = 0; ry < roiH; ry++) {
    for (let rx = 0; rx < roiW; rx++) {
      const rp = ry * roiW + rx;
      if (visited[rp]) continue;
      const gx = roiX0 + rx;
      const gy = roiY0 + ry;
      if (data[(gy * w + gx) * 4 + 3] === 0) continue;

      let head = 0;
      let tail = 0;
      let touchesRoiEdge = false;
      let lumSum = 0;
      let satSum = 0;

      visited[rp] = 1;
      compPixels[tail++] = rp;

      while (head < tail) {
        const cur = compPixels[head++];
        const cx = cur % roiW;
        const cy = (cur - cx) / roiW;
        if (cx === 0 || cy === 0) touchesRoiEdge = true;

        const idx = ((roiY0 + cy) * w + (roiX0 + cx)) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        lumSum += (r + g + b) / 3;
        satSum += Math.max(r, g, b) - Math.min(r, g, b);

        const steps = [
          cx > 0 ? cur - 1 : -1,
          cx < roiW - 1 ? cur + 1 : -1,
          cy > 0 ? cur - roiW : -1,
          cy < roiH - 1 ? cur + roiW : -1,
        ];
        for (const n of steps) {
          if (n < 0 || visited[n]) continue;
          const nx = n % roiW;
          const ny = (n - nx) / roiW;
          if (data[((roiY0 + ny) * w + (roiX0 + nx)) * 4 + 3] > 0) {
            visited[n] = 1;
            compPixels[tail++] = n;
          }
        }
      }

      // Disconnected small bright neutral-colored sparkle -> clear cleanly to alpha = 0
      const avgLum = lumSum / Math.max(1, tail);
      const avgSat = satSum / Math.max(1, tail);
      if (!touchesRoiEdge && tail <= maxSparkleArea && avgLum > 175 && avgSat < 32) {
        for (let i = 0; i < tail; i++) {
          const cur = compPixels[i];
          const cx = cur % roiW;
          const cy = (cur - cx) / roiW;
          data[((roiY0 + cy) * w + (roiX0 + cx)) * 4 + 3] = 0;
        }
      }
    }
  }
}

/**
 * Harmonized Atmospheric Color Grade for matching Don't Starve hand-drawn backdrops:
 * Lighter, natural pull (default moodBlend = 40%) that keeps black ink crisp and kills any
 * 2px white/gray cutout rim halo without darkening characters unnecessarily.
 */
function applyHarmonizedGrade(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  blend: number,
): void {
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

  const shR = 0x9c / 255;
  const shG = 0xb2 / 255;
  const shB = 0xc6 / 255;
  const hiR = 0xe8 / 255;
  const hiG = 0xd6 / 255;
  const hiB = 0xbc / 255;

  const gamma = 1.12;
  const exposure = 0.92;
  const satFactor = 0.9;

  for (let p = 0; p < w * h; p++) {
    const idx = p * 4;
    if (data[idx + 3] === 0) continue;

    const origR = data[idx] / 255;
    const origG = data[idx + 1] / 255;
    const origB = data[idx + 2] / 255;

    let r = Math.pow(origR, gamma) * exposure;
    let g = Math.pow(origG, gamma) * exposure;
    let b = Math.pow(origB, gamma) * exposure;

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * satFactor;
    g = lum + (g - lum) * satFactor;
    b = lum + (b - lum) * satFactor;

    const hiWeight = Math.max(0, Math.min(1, (lum - 0.18) / 0.62));
    const inkProtect = Math.max(0, Math.min(1, (lum - 0.04) / 0.14));
    const tintR = shR * (1 - hiWeight) + hiR * hiWeight;
    const tintG = shG * (1 - hiWeight) + hiG * hiWeight;
    const tintB = shB * (1 - hiWeight) + hiB * hiWeight;

    const tintStrength = 0.28 * inkProtect;
    r = r * (1 - tintStrength) + r * tintR * 1.12 * tintStrength;
    g = g * (1 - tintStrength) + g * tintG * 1.12 * tintStrength;
    b = b * (1 - tintStrength) + b * tintB * 1.12 * tintStrength;

    const ed = edgeDist[p];
    if (ed === 1) {
      r *= 0.72;
      g *= 0.72;
      b *= 0.74;
    } else if (ed === 2) {
      r *= 0.88;
      g *= 0.88;
      b *= 0.9;
    }

    const outR = origR + (r - origR) * blend;
    const outG = origG + (g - origG) * blend;
    const outB = origB + (b - origB) * blend;

    data[idx] = Math.max(0, Math.min(255, Math.round(outR * 255)));
    data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG * 255)));
    data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB * 255)));
  }
}

/**
 * Generates a clean fallback canvas when an asset slot is cleared for testing.
 */
export function createFallbackAssetCanvas(
  slotId: AssetSlotId,
  kind: AssetKind,
): HTMLCanvasElement {
  const w = 540;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (kind === 'background') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#141c27');
    grad.addColorStop(1, '#0b1018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(200, 188, 166, 0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
  } else {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#1d2229';
    ctx.strokeStyle = '#c8bca6';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w / 2, 290, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(w / 2 - 74, 382, 148, 220, 26);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#e6dec8';
  ctx.font = '800 36px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${slotId.toUpperCase()}.PNG`, w / 2, h - 135);
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText('Drop image to replace asset', w / 2, h - 98);

  return canvas;
}
