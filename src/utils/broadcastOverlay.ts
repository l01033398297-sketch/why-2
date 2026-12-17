import type { CaptionCue, CaptionSegment } from '../types/studio';
import {
  easeOutBack,
  evaluateBayRouteMapState,
  evaluateFinaleState,
  evaluatePipeClimbState,
  evaluateRooftopState,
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
  alert: boolean;
}

function tokenizeSegments(segments: CaptionSegment[]): WordToken[] {
  const tokens: WordToken[] = [];
  for (const seg of segments) {
    const parts = seg.text.toUpperCase().trim().split(/\s+/).filter(Boolean);
    for (const part of parts) {
      tokens.push({
        text: part,
        highlight: Boolean(seg.highlight),
        alert: Boolean(seg.alert),
      });
    }
  }
  return tokens;
}

/**
 * Renders the complete 2D broadcast Shorts layer directly onto a 2D canvas:
 * - Light mobile-friendly vignette (max 0.42 opacity)
 * - In-world comic callout badges, pointer lines, elevation signposts, and counters
 * - Distressed crimson "UNSOLVED" rubber stamp + "DID THEY SURVIVE?" comment bait
 * - High-energy 1-to-2-word rapid-pop kinetic subtitles (Y = 74% safe zone)
 * Identical pipeline for live preview AND 1080x1920 video export.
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

  // 1. Lighter mobile-friendly atmospheric vignette (capped at 0.42 opacity)
  const vigMax = Math.min(0.42, finale.vignetteStrength);
  const cx = width * 0.5;
  const cy = height * 0.48;
  const outerR = Math.hypot(width * 0.58, height * 0.56);
  const grad = ctx.createRadialGradient(cx, cy, outerR * 0.42, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(8, 12, 18, 0)');
  grad.addColorStop(0.72, `rgba(8, 12, 18, ${(vigMax * 0.42).toFixed(3)})`);
  grad.addColorStop(1, `rgba(6, 10, 16, ${vigMax.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle bottom contrast gradient strictly for caption legibility
  const bottomScrim = ctx.createLinearGradient(0, height * 0.68, 0, height);
  bottomScrim.addColorStop(0, 'rgba(6, 10, 16, 0)');
  bottomScrim.addColorStop(0.6, 'rgba(6, 10, 16, 0.24)');
  bottomScrim.addColorStop(1, 'rgba(6, 10, 16, 0.44)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  // 2. In-world Comic Callout Badges, Pointer Labels, Counters & Elevation Signposts
  drawInWorldGraphics(ctx, width, height, time);

  // 3. Snappy whip-pan / cut flash & seamless loop end transition
  let flash = finale.flashIntensity;
  if (localTime < 0.12 && scene.index > 1) {
    flash = Math.max(flash, (1 - localTime / 0.12) * 0.22);
  }
  if (finale.loopWhipProgress > 0.4) {
    flash = Math.max(flash, (finale.loopWhipProgress - 0.4) * 0.38);
  }
  if (flash > 0.005) {
    ctx.fillStyle = `rgba(248, 240, 224, ${flash.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 4. Retro "UNSOLVED" Stamp + "DID THEY SURVIVE?" Comment-Bait Callout (Beat 8)
  if (finale.stampVisible) {
    drawUnsolvedStamp(ctx, width, height, finale.stampScale, finale.stampAge);
  }
  if (finale.questionCalloutVisible && finale.questionCalloutScale > 0.02) {
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.635,
      'DID THEY SURVIVE?',
      width,
      finale.questionCalloutScale,
      '#FEF3C7',
      '#B45309',
      '#0B0D12',
      0.03,
    );
  }

  // 5. High-Retention 1–2 Word Kinetic Pop Captions (Y = 74% Safe Zone)
  if (showCaptions) {
    const active = getCaptionAtTime(time, captions);
    if (active) {
      drawViralCaption(ctx, width, height, active.cue.segments, active.age);
    }
  }
}

function drawInWorldGraphics(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
): void {
  // BEAT 1 (0.85s - 3.45s): Comic callout badge "STOLEN SPOON" pointing toward the spoon
  if (time >= 0.85 && time < 3.48) {
    const pop = easeOutBack(Math.min(1, (time - 0.85) / 0.24));
    const bx = width * 0.30;
    const by = height * 0.185;
    drawPointerLine(ctx, bx + width * 0.14, by + width * 0.04, width * 0.64, height * 0.375, width, '#FACC15', pop);
    drawComicBadge(ctx, bx, by, 'STOLEN SPOON', width, pop, '#FACC15', '#0B0D12', '#0B0D12', -0.05);
  }

  // BEAT 3 (8.0s - 12.0s): Sequential pointer labels SOAP -> TOILET PAPER -> REAL HAIR
  if (time >= 8.65 && time < 11.98) {
    const items: Array<{
      start: number;
      label: string;
      bx: number;
      by: number;
      tx: number;
      ty: number;
      rot: number;
    }> = [
      {
        start: 8.65,
        label: 'SOAP',
        bx: width * 0.24,
        by: height * 0.28,
        tx: width * 0.44,
        ty: height * 0.48,
        rot: -0.06,
      },
      {
        start: 9.55,
        label: 'TOILET PAPER',
        bx: width * 0.72,
        by: height * 0.25,
        tx: width * 0.56,
        ty: height * 0.44,
        rot: 0.05,
      },
      {
        start: 10.45,
        label: 'REAL HAIR',
        bx: width * 0.28,
        by: height * 0.19,
        tx: width * 0.47,
        ty: height * 0.36,
        rot: -0.04,
      },
    ];

    for (const item of items) {
      if (time >= item.start) {
        const pop = easeOutBack(Math.min(1, (time - item.start) / 0.24));
        drawPointerLine(ctx, item.bx, item.by + width * 0.04, item.tx, item.ty, width, '#FDE68A', pop);
        drawComicBadge(
          ctx,
          item.bx,
          item.by,
          item.label,
          width,
          pop,
          '#FEF3C7',
          '#111318',
          '#111318',
          item.rot,
        );
      }
    }
  }

  // BEAT 5 (16.0s - 21.0s): Bold wooden/amber elevation signposts along right side (10 FT -> 20 FT -> 30 FT · ROOF!)
  const climb = evaluatePipeClimbState(time);
  if (climb.active && climb.floorIndex > 0) {
    const signs: Array<{ idx: 1 | 2 | 3; start: number; label: string; yFrac: number; bg: string }> = [
      { idx: 1, start: 16.85, label: '10 FT', yFrac: 0.56, bg: '#D97706' },
      { idx: 2, start: 18.25, label: '20 FT', yFrac: 0.40, bg: '#EA580C' },
      { idx: 3, start: 19.65, label: '30 FT · ROOF!', yFrac: 0.24, bg: '#FACC15' },
    ];

    for (const sign of signs) {
      if (time >= sign.start) {
        const pop = easeOutBack(Math.min(1, (time - sign.start) / 0.24));
        const isTop = sign.idx === 3;
        drawElevationSignpost(
          ctx,
          width * 0.74,
          height * sign.yFrac,
          sign.label,
          width,
          pop,
          sign.bg,
          isTop ? '#0B0D12' : '#FFFBEB',
        );
      }
    }
  }

  // BEAT 6 (21.0s - 25.5s): Animated counter badge 0 -> 50 RAINCOATS
  const roof = evaluateRooftopState(time);
  if (roof.active && roof.counterPop > 0.02) {
    const countLabel = `${roof.raincoatCount} RAINCOATS`;
    const pulse = roof.raincoatCount === 50 ? 1 + Math.sin(time * 16) * 0.035 : 1;
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.21,
      countLabel,
      width,
      roof.counterPop * pulse,
      '#FACC15',
      '#0B0D12',
      '#0B0D12',
      -0.025,
    );
  }

  // BEAT 7 (28.6s - 30.5s): Floating aerial map tag "1.25 MILES TO SHORE"
  const bay = evaluateBayRouteMapState(time);
  if (bay.active && bay.showDistanceTag && bay.distanceTagScale > 0.02) {
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.175,
      '1.25 MILES TO SHORE',
      width,
      bay.distanceTagScale,
      '#EF4444',
      '#FFFFFF',
      '#090B0E',
      0.015,
    );
  }
}

function drawPointerLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  progress: number,
): void {
  const p = Math.max(0, Math.min(1, progress));
  const curX = x1 + (x2 - x1) * p;
  const curY = y1 + (y2 - y1) * p;

  ctx.save();
  ctx.lineCap = 'round';
  // Black outline under pointer line
  ctx.strokeStyle = '#090B0F';
  ctx.lineWidth = Math.max(4, width * 0.011);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(curX, curY);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, width * 0.0055);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(curX, curY);
  ctx.stroke();

  // Target anchor dot
  ctx.fillStyle = color;
  ctx.strokeStyle = '#090B0F';
  ctx.lineWidth = Math.max(2, width * 0.006);
  ctx.beginPath();
  ctx.arc(curX, curY, Math.max(4, width * 0.012), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawComicBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  width: number,
  scale: number,
  bgHex: string,
  textHex: string,
  borderHex: string,
  rotationRad: number,
): void {
  const fontSize = Math.round(width * 0.056);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotationRad);
  ctx.scale(scale, scale);

  ctx.font = `900 ${fontSize}px "Barlow Condensed", sans-serif`;
  const textW = ctx.measureText(label).width;
  const padX = width * 0.036;
  const padY = width * 0.018;
  const boxW = textW + padX * 2;
  const boxH = fontSize + padY * 1.7;

  // Hard comic ink shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.beginPath();
  ctx.roundRect(-boxW / 2 + width * 0.01, -boxH / 2 + width * 0.012, boxW, boxH, width * 0.016);
  ctx.fill();

  ctx.fillStyle = bgHex;
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = Math.max(3, width * 0.009);
  ctx.beginPath();
  ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, width * 0.016);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, fontSize * 0.04);
  ctx.restore();
}

function drawElevationSignpost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  width: number,
  scale: number,
  bgHex: string,
  textHex: string,
): void {
  const fontSize = Math.round(width * 0.058);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.font = `900 ${fontSize}px "Barlow Condensed", sans-serif`;
  const textW = ctx.measureText(label).width;
  const boxW = textW + width * 0.07;
  const boxH = fontSize + width * 0.032;

  // Pointed wooden signpost arrow shape pointing left toward shaft
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.moveTo(-boxW / 2 - width * 0.028 + 4, 4);
  ctx.lineTo(-boxW / 2 + 4, -boxH / 2 + 4);
  ctx.lineTo(boxW / 2 + 4, -boxH / 2 + 4);
  ctx.lineTo(boxW / 2 + 4, boxH / 2 + 4);
  ctx.lineTo(-boxW / 2 + 4, boxH / 2 + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bgHex;
  ctx.strokeStyle = '#0D0F14';
  ctx.lineWidth = Math.max(3, width * 0.009);
  ctx.beginPath();
  ctx.moveTo(-boxW / 2 - width * 0.028, 0);
  ctx.lineTo(-boxW / 2, -boxH / 2);
  ctx.lineTo(boxW / 2, -boxH / 2);
  ctx.lineTo(boxW / 2, boxH / 2);
  ctx.lineTo(-boxW / 2, boxH / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, fontSize * 0.04);
  ctx.restore();
}

function drawUnsolvedStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scale: number,
  age: number,
): void {
  const stampX = width * 0.5;
  const stampY = height * 0.51;
  const baseW = width * 0.72;
  const baseH = width * 0.235;
  const alpha = Math.min(1, age / 0.08);

  ctx.save();
  ctx.translate(stampX, stampY);
  ctx.rotate(-0.12);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = width * 0.036;
  ctx.shadowOffsetY = width * 0.012;

  ctx.fillStyle = 'rgba(145, 16, 22, 0.28)';
  ctx.fillRect(-baseW / 2, -baseH / 2, baseW, baseH);

  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = Math.max(4, width * 0.015);
  ctx.strokeRect(-baseW / 2, -baseH / 2, baseW, baseH);

  const inset = width * 0.022;
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = Math.max(2, width * 0.005);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.88)';
  ctx.strokeRect(
    -baseW / 2 + inset,
    -baseH / 2 + inset,
    baseW - inset * 2,
    baseH - inset * 2,
  );

  const titleFontSize = Math.round(width * 0.155);
  ctx.font = `900 ${titleFontSize}px "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  ctx.lineWidth = Math.max(3, width * 0.012);
  ctx.strokeStyle = 'rgba(18, 6, 8, 0.94)';
  ctx.strokeText('UNSOLVED', 0, -baseH * 0.06);

  ctx.fillStyle = '#EF4444';
  ctx.fillText('UNSOLVED', 0, -baseH * 0.06);

  const subFontSize = Math.round(width * 0.035);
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
): void {
  const tokens = tokenizeSegments(segments);
  if (tokens.length === 0) return;

  // Slightly bolder display sizing for rapid 1-2 word viral pops
  const fontSize = Math.round(width * 0.098);
  const lineHeight = fontSize * 1.1;
  const maxLineWidth = width * 0.86;
  const wordGap = fontSize * 0.24;

  // Snappy spring pop-in (0.75 -> 1.12 -> 1.0) on every rapid cue
  const popScale =
    age < 0.09
      ? 0.75 + (age / 0.09) * 0.37
      : age < 0.18
        ? 1.12 - ((age - 0.09) / 0.09) * 0.12
        : 1.0;

  const opacity = Math.min(1, age / 0.045);

  ctx.save();
  ctx.font = `900 ${fontSize}px "Barlow Condensed", "Arial Black", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const lines: Array<{
    tokens: Array<WordToken & { width: number; index: number }>;
    width: number;
  }> = [];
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

  // Positioned cleanly in Shorts safe zone (Y = 74%)
  const anchorX = width * 0.5;
  const anchorY = height * 0.74;
  const totalBlockH = lines.length * lineHeight;

  ctx.translate(anchorX, anchorY);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = opacity;

  lines.forEach((line, lineIdx) => {
    let cursorX = -line.width / 2;
    const lineY = -totalBlockH / 2 + lineIdx * lineHeight + lineHeight * 0.5;

    for (const word of line.tokens) {
      const wordCenterX = cursorX + word.width * 0.5;

      ctx.save();
      ctx.translate(wordCenterX, lineY);

      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = Math.max(6, fontSize * 0.15);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(4, fontSize * 0.085);

      ctx.lineWidth = Math.max(5, fontSize * 0.15);
      ctx.strokeStyle = '#090A0D';
      ctx.strokeText(word.text, -word.width * 0.5, 0);

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      if (word.alert) {
        ctx.fillStyle = '#F87171'; // Alert crimson red
      } else if (word.highlight) {
        ctx.fillStyle = '#FACC15'; // Viral gold yellow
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
