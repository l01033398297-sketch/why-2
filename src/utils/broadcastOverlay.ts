import type { CaptionCue, CaptionSegment } from '../types/studio';
import {
  evaluateFinaleState,
  getCaptionAtTime,
  getSceneAtTime,
} from '../core/timeline';

export interface BroadcastOverlayParams {
  time: number;
  captions: CaptionCue[];
  showCaptions: boolean;
}

interface WordToken {
  text: string;
  highlight: boolean;
}

function tokenizeSegments(segments: CaptionSegment[]): WordToken[] {
  const tokens: WordToken[] = [];
  for (const seg of segments) {
    const parts = seg.text.toUpperCase().trim().split(/\s+/).filter(Boolean);
    for (const part of parts) {
      tokens.push({ text: part, highlight: Boolean(seg.highlight) });
    }
  }
  return tokens;
}

/**
 * Renders the broadcast-grade Shorts overlay layer (atmospheric vignette, cut flash,
 * retro "UNSOLVED" rubber stamp, and bold kinetic viral subtitles at Y ≈ 75%)
 * directly onto a 2D canvas context. Used identically for live preview and 1080×1920 video export.
 */
export function drawBroadcastOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: BroadcastOverlayParams,
): void {
  const { time, captions, showCaptions } = params;
  ctx.clearRect(0, 0, width, height);

  const finale = evaluateFinaleState(time);
  const { scene, localTime } = getSceneAtTime(time);

  // 1. Atmospheric gothic radial vignette (deepens toward finale)
  const vigStrength = finale.vignetteStrength;
  const cx = width * 0.5;
  const cy = height * 0.48;
  const outerR = Math.hypot(width * 0.58, height * 0.56);
  const grad = ctx.createRadialGradient(cx, cy, outerR * 0.36, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0)');
  grad.addColorStop(0.68, `rgba(6, 8, 12, ${(vigStrength * 0.36).toFixed(3)})`);
  grad.addColorStop(1, `rgba(4, 5, 8, ${Math.min(0.92, vigStrength + 0.14).toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top & bottom cinema edge framing
  const bottomScrim = ctx.createLinearGradient(0, height * 0.64, 0, height);
  bottomScrim.addColorStop(0, 'rgba(5, 7, 10, 0)');
  bottomScrim.addColorStop(0.55, 'rgba(5, 7, 10, 0.38)');
  bottomScrim.addColorStop(1, 'rgba(5, 7, 10, 0.72)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.64, width, height * 0.36);

  // 2. Subtle scene transition / cut flash
  let flash = finale.flashIntensity;
  if (localTime < 0.14 && scene.index > 1) {
    flash = Math.max(flash, (1 - localTime / 0.14) * 0.22);
  }
  if (flash > 0.005) {
    ctx.fillStyle = `rgba(248, 240, 224, ${flash.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Bold Retro "UNSOLVED" Stamp Graphics Overlay in Scene 6
  if (finale.stampVisible) {
    drawUnsolvedStamp(ctx, width, height, finale.stampScale, finale.stampAge);
  }

  // 4. Dynamic Viral Captions Engine (Y ≈ 75% from top, safe zone)
  if (showCaptions) {
    const active = getCaptionAtTime(time, captions);
    if (active) {
      drawViralCaption(ctx, width, height, active.cue.segments, active.age, active.progress);
    }
  }
}

function drawUnsolvedStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scale: number,
  age: number,
): void {
  const stampX = width * 0.5;
  const stampY = height * 0.555;
  const baseW = width * 0.72;
  const baseH = width * 0.245;
  const alpha = Math.min(1, age / 0.08);

  ctx.save();
  ctx.translate(stampX, stampY);
  ctx.rotate(-0.14); // Dramatic tilted rubber-stamp angle
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Deep drop shadow behind stamp
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = width * 0.04;
  ctx.shadowOffsetY = width * 0.014;

  // Semi-transparent crimson stamp backing
  ctx.fillStyle = 'rgba(135, 16, 20, 0.24)';
  ctx.fillRect(-baseW / 2, -baseH / 2, baseW, baseH);

  // Outer heavy distressed border
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = Math.max(4, width * 0.015);
  ctx.strokeRect(-baseW / 2, -baseH / 2, baseW, baseH);

  // Inner thin border
  const inset = width * 0.022;
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = Math.max(2, width * 0.005);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
  ctx.strokeRect(
    -baseW / 2 + inset,
    -baseH / 2 + inset,
    baseW - inset * 2,
    baseH - inset * 2,
  );

  // Main "UNSOLVED" heavy condensed typography
  const titleFontSize = Math.round(width * 0.155);
  ctx.font = `900 ${titleFontSize}px "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Dark ink outline for contrast over character
  ctx.lineWidth = Math.max(3, width * 0.012);
  ctx.strokeStyle = 'rgba(18, 6, 8, 0.92)';
  ctx.strokeText('UNSOLVED', 0, -baseH * 0.06);

  ctx.fillStyle = '#EF4444';
  ctx.fillText('UNSOLVED', 0, -baseH * 0.06);

  // Sub-stamp date classification line
  const subFontSize = Math.round(width * 0.036);
  ctx.font = `700 ${subFontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#FCA5A5';
  ctx.fillText('FBI CASE #1962 · ALCATRAZ ISLAND', 0, baseH * 0.3);

  ctx.restore();
}

function drawViralCaption(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  segments: CaptionSegment[],
  age: number,
  progress: number,
): void {
  const tokens = tokenizeSegments(segments);
  if (tokens.length === 0) return;

  const fontSize = Math.round(width * 0.086);
  const lineHeight = fontSize * 1.14;
  const maxLineWidth = width * 0.84;
  const wordGap = fontSize * 0.24;

  // Pop-in spring curve for the caption block (0 -> 140ms)
  const popScale =
    age < 0.11
      ? 0.82 + (age / 0.11) * 0.25
      : age < 0.2
        ? 1.07 - ((age - 0.11) / 0.09) * 0.07
        : 1.0;

  const opacity = Math.min(1, age / 0.07);

  ctx.save();
  ctx.font = `900 ${fontSize}px "Barlow Condensed", "Arial Black", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Wrap tokens into balanced lines (max 2-3 lines)
  const lines: Array<{ tokens: Array<WordToken & { width: number; index: number }>; width: number }> = [];
  let currentLine: Array<WordToken & { width: number; index: number }> = [];
  let currentWidth = 0;

  tokens.forEach((tok, idx) => {
    const w = ctx.measureText(tok.text).width;
    const nextW = currentLine.length === 0 ? w : currentWidth + wordGap + w;
    if (nextW > maxLineWidth && currentLine.length > 0) {
      lines.push({ tokens: currentLine, width: currentWidth });
      currentLine = [{ ...tok, width: w, index: idx }];
      currentWidth = w;
    } else {
      currentLine.push({ ...tok, width: w, index: idx });
      currentWidth = nextW;
    }
  });
  if (currentLine.length > 0) {
    lines.push({ tokens: currentLine, width: currentWidth });
  }

  // Position at Y ≈ 75% from top (Shorts safe zone)
  const anchorX = width * 0.5;
  const anchorY = height * 0.755;
  const totalBlockH = lines.length * lineHeight;

  ctx.translate(anchorX, anchorY);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = opacity;

  // Active speaking word index sweeps across progress
  const activeWordIdx = Math.min(tokens.length - 1, Math.floor(progress * tokens.length * 1.12));

  lines.forEach((line, lineIdx) => {
    let cursorX = -line.width / 2;
    const lineY = -totalBlockH / 2 + lineIdx * lineHeight + lineHeight * 0.5;

    for (const word of line.tokens) {
      const isCurrent = word.index === activeWordIdx;
      const wordScale = isCurrent ? 1.06 : 1.0;
      const wordCenterX = cursorX + word.width * 0.5;

      ctx.save();
      ctx.translate(wordCenterX, lineY);
      ctx.scale(wordScale, wordScale);

      // Clean soft drop shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      ctx.shadowBlur = Math.max(6, fontSize * 0.16);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(3, fontSize * 0.08);

      // Crisp black stroke outline
      ctx.lineWidth = Math.max(4, fontSize * 0.14);
      ctx.strokeStyle = '#090A0D';
      ctx.strokeText(word.text, -word.width * 0.5, 0);

      // Remove shadow for crisp top fill
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (word.highlight) {
        ctx.fillStyle = '#FACC15'; // Warm vibrant viral gold/yellow
      } else {
        ctx.fillStyle = '#FFFFFF';
      }
      ctx.fillText(word.text, -word.width * 0.5, 0);

      ctx.restore();
      cursorX += word.width + wordGap;
    }
  });

  ctx.restore();
}
