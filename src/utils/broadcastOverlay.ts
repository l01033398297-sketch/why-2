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
 * Evaluates a point on a quadratic Bezier curve at parameter t in [0, 1].
 */
function evalQuadBezier(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
): { x: number; y: number } {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

/**
 * Renders the complete 2D broadcast Shorts layer directly onto a 2D canvas:
 * - Light mobile-friendly vignette
 * - Beat 7B animated glowing crimson dashed escape route locked to map_bay.png geography
 * - Clean comic callout badges, elevation signposts, and counters (zero misaligned pointer arrows)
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
  const bay = evaluateBayRouteMapState(time);
  const { scene, localTime } = getSceneAtTime(time);

  // 1. Subtle atmospheric vignette (capped at 0.40 opacity so artwork shines)
  const vigMax = Math.min(0.4, finale.vignetteStrength);
  const cx = width * 0.5;
  const cy = height * 0.48;
  const outerR = Math.hypot(width * 0.58, height * 0.56);
  const grad = ctx.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(8, 12, 18, 0)');
  grad.addColorStop(0.74, `rgba(8, 12, 18, ${(vigMax * 0.36).toFixed(3)})`);
  grad.addColorStop(1, `rgba(6, 10, 16, ${vigMax.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle bottom contrast scrim strictly for caption legibility
  const bottomScrim = ctx.createLinearGradient(0, height * 0.68, 0, height);
  bottomScrim.addColorStop(0, 'rgba(6, 10, 16, 0)');
  bottomScrim.addColorStop(0.62, 'rgba(6, 10, 16, 0.22)');
  bottomScrim.addColorStop(1, 'rgba(6, 10, 16, 0.42)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  // 2. Beat 7B Vintage Bay Map Route Overlay (drawn under badges/captions)
  if (bay.active && bay.phase === 'vintage-map') {
    drawVintageMapEscapeRoute(ctx, width, height, time, bay.mapZoom, bay.routeProgress);
  }

  // 3. In-world Comic Callout Badges, Counters & Elevation Signposts
  drawInWorldGraphics(ctx, width, height, time);

  // 4. Snappy whip-pan / cut flash & seamless loop end transition
  let flash = Math.max(finale.flashIntensity, bay.cutFlash);
  if (localTime < 0.11 && scene.index > 1) {
    flash = Math.max(flash, (1 - localTime / 0.11) * 0.2);
  }
  if (finale.loopWhipProgress > 0.35) {
    flash = Math.max(flash, (finale.loopWhipProgress - 0.35) * 0.36);
  }
  if (flash > 0.005) {
    ctx.fillStyle = `rgba(248, 240, 224, ${flash.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 5. Retro "UNSOLVED" Stamp + "DID THEY SURVIVE?" Comment-Bait Callout (Beat 8)
  if (finale.stampVisible) {
    drawUnsolvedStamp(ctx, width, height, finale.stampScale, finale.stampAge);
  }
  if (finale.questionCalloutVisible && finale.questionCalloutScale > 0.02) {
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.63,
      'DID THEY SURVIVE?',
      width,
      finale.questionCalloutScale,
      '#FEF3C7',
      '#B45309',
      '#0B0D12',
      0.025,
    );
  }

  // 6. High-Retention 1–2 Word Kinetic Pop Captions (Y = 74% Safe Zone)
  if (showCaptions) {
    const active = getCaptionAtTime(time, captions);
    if (active) {
      drawViralCaption(ctx, width, height, active.cue.segments, active.age);
    }
  }
}

/**
 * Beat 7B (28.0s - 30.5s): Animated glowing crimson dashed escape route curve locked to
 * map_bay.png geography:
 * - Start: Alcatraz Island (66% X, 73% Y)
 * - Control point: open bay water (52% X, 54% Y)
 * - End: San Francisco shoreline (32% X, 36% Y)
 * Scales cleanly around screen center in sync with map_bay's 1.04x -> 1.14x cinematic zoom!
 */
function drawVintageMapEscapeRoute(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  mapZoom: number,
  routeProgress: number,
): void {
  // Subtle zoom factor relative to base 1.04x framing so pin stays locked to Alcatraz Island
  const zoomRel = mapZoom / 1.04;
  const project = (nx: number, ny: number) => ({
    x: width * (0.5 + (nx - 0.5) * zoomRel),
    y: height * (0.5 + (ny - 0.5) * zoomRel),
  });

  const p0 = project(0.66, 0.73); // Alcatraz Island
  const pc = project(0.56, 0.51); // Control point curving across open bay water
  const p1 = project(0.32, 0.36); // San Francisco shoreline

  ctx.save();

  // Draw animated crimson dashed escape curve up to routeProgress
  if (routeProgress > 0.01) {
    const steps = 48;
    const maxStep = Math.max(2, Math.round(steps * routeProgress));

    const buildPath = () => {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i <= maxStep; i++) {
        const u = (i / maxStep) * routeProgress;
        const pt = evalQuadBezier(p0.x, p0.y, pc.x, pc.y, p1.x, p1.y, u);
        ctx.lineTo(pt.x, pt.y);
      }
    };

    const dashLen = Math.max(10, width * 0.028);
    const gapLen = Math.max(7, width * 0.019);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([dashLen, gapLen]);

    // Soft crimson outer glow
    ctx.save();
    ctx.shadowColor = 'rgba(239, 68, 68, 0.92)';
    ctx.shadowBlur = Math.max(10, width * 0.028);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.7)';
    ctx.lineWidth = Math.max(7, width * 0.019);
    buildPath();
    ctx.stroke();
    ctx.restore();

    // Crisp dark ink under-stroke for high contrast over vintage map
    ctx.strokeStyle = '#120A0C';
    ctx.lineWidth = Math.max(6, width * 0.016);
    buildPath();
    ctx.stroke();

    // Bright glowing crimson dashed core
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = Math.max(3.5, width * 0.0095);
    buildPath();
    ctx.stroke();

    ctx.setLineDash([]);
  }

  // Pulsing pin marker at Alcatraz Island (66% X, 73% Y)
  const pulse = 0.5 + 0.5 * Math.sin(time * 8.5);
  const basePinR = Math.max(6, width * 0.016);

  // Expanding pulse ring
  ctx.beginPath();
  ctx.arc(p0.x, p0.y, basePinR * (1.35 + pulse * 1.1), 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(239, 68, 68, ${(0.75 - pulse * 0.55).toFixed(2)})`;
  ctx.lineWidth = Math.max(2, width * 0.0055);
  ctx.stroke();

  // Solid crimson pin dot with ink border
  ctx.beginPath();
  ctx.arc(p0.x, p0.y, basePinR, 0, Math.PI * 2);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.strokeStyle = '#0D0E12';
  ctx.lineWidth = Math.max(2.5, width * 0.0065);
  ctx.stroke();

  // Crisp "ALCATRAZ" map callout label tucked neatly below-right of the pin
  const lblFont = Math.round(width * 0.036);
  ctx.font = `900 ${lblFont}px "Barlow Condensed", sans-serif`;
  const lblText = 'ALCATRAZ';
  const lblW = ctx.measureText(lblText).width + width * 0.036;
  const lblH = lblFont + width * 0.022;
  const lblX = Math.min(width * 0.8, p0.x + width * 0.04);
  const lblY = p0.y + width * 0.095;

  ctx.fillStyle = 'rgba(13, 16, 22, 0.88)';
  ctx.strokeStyle = '#F5E6C8';
  ctx.lineWidth = Math.max(2, width * 0.0045);
  ctx.beginPath();
  ctx.roundRect(lblX - lblW / 2, lblY - lblH / 2, lblW, lblH, width * 0.01);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FEF3C7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lblText, lblX, lblY + lblFont * 0.04);

  // Bright gold moving raft dot traveling along the dashed escape curve
  if (routeProgress > 0.02) {
    const tip = evalQuadBezier(p0.x, p0.y, pc.x, pc.y, p1.x, p1.y, routeProgress);
    const raftR = Math.max(7, width * 0.0185);

    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.95)';
    ctx.shadowBlur = Math.max(10, width * 0.03);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, raftR, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(tip.x, tip.y, raftR, 0, Math.PI * 2);
    ctx.strokeStyle = '#0B0D12';
    ctx.lineWidth = Math.max(3, width * 0.0075);
    ctx.stroke();

    // Inner bright specular dot
    ctx.beginPath();
    ctx.arc(tip.x - raftR * 0.22, tip.y - raftR * 0.22, raftR * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF9C3';
    ctx.fill();
  }

  ctx.restore();
}

function drawInWorldGraphics(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
): void {
  // BEAT 1 (0.85s - 3.48s): Clean comic badge at top-left safe zone (X = 28%, Y = 17%) — NO pointer arrows
  if (time >= 0.85 && time < 3.48) {
    const pop = easeOutBack(Math.min(1, (time - 0.85) / 0.24));
    drawComicBadge(
      ctx,
      width * 0.28,
      height * 0.17,
      'STOLEN SPOON',
      width,
      pop,
      '#FACC15',
      '#0B0D12',
      '#0B0D12',
      -0.04,
    );
  }

  // BEAT 3 (8.65s - 11.98s): 3 crisp comic ingredient badges neatly stacked/staggered
  // across upper safe zone (Y = 16% - 28%) — NO random pointer lines!
  if (time >= 8.65 && time < 11.98) {
    const items: Array<{
      start: number;
      label: string;
      xFrac: number;
      yFrac: number;
      rot: number;
    }> = [
      { start: 8.65, label: 'SOAP', xFrac: 0.27, yFrac: 0.165, rot: -0.04 },
      { start: 9.55, label: 'TOILET PAPER', xFrac: 0.62, yFrac: 0.222, rot: 0.03 },
      { start: 10.45, label: 'REAL HAIR', xFrac: 0.34, yFrac: 0.28, rot: -0.025 },
    ];

    for (const item of items) {
      if (time >= item.start) {
        const pop = easeOutBack(Math.min(1, (time - item.start) / 0.24));
        drawComicBadge(
          ctx,
          width * item.xFrac,
          height * item.yFrac,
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

  // BEAT 5 (16.0s - 21.0s): Bold amber/wood elevation signposts along right edge (X = 74%)
  const climb = evaluatePipeClimbState(time);
  if (climb.active && climb.floorIndex > 0) {
    const signs: Array<{
      idx: 1 | 2 | 3;
      start: number;
      label: string;
      yFrac: number;
      bg: string;
    }> = [
      { idx: 1, start: 16.85, label: '10 FT', yFrac: 0.54, bg: '#D97706' },
      { idx: 2, start: 18.25, label: '20 FT', yFrac: 0.39, bg: '#EA580C' },
      { idx: 3, start: 19.65, label: '30 FT · ROOF!', yFrac: 0.24, bg: '#FACC15' },
    ];

    for (const sign of signs) {
      if (time >= sign.start) {
        const pop = easeOutBack(Math.min(1, (time - sign.start) / 0.24));
        const isTop = sign.idx === 3;
        drawElevationSignpost(
          ctx,
          width * 0.77,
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

  // BEAT 6 (21.0s - 25.5s): Animated counter badge 0 -> 50 RAINCOATS at (X = 50%, Y = 19%)
  const roof = evaluateRooftopState(time);
  if (roof.active && roof.counterPop > 0.02) {
    const countLabel = `${roof.raincoatCount} RAINCOATS`;
    const pulse = roof.raincoatCount === 50 ? 1 + Math.sin(time * 16) * 0.035 : 1;
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.19,
      countLabel,
      width,
      roof.counterPop * pulse,
      '#FACC15',
      '#0B0D12',
      '#0B0D12',
      -0.02,
    );
  }

  // BEAT 7B (28.35s - 30.5s): Bold comic distance badge at (X = 50%, Y = 16%)
  const bay = evaluateBayRouteMapState(time);
  if (
    bay.active &&
    bay.phase === 'vintage-map' &&
    bay.showDistanceTag &&
    bay.distanceTagScale > 0.02
  ) {
    drawComicBadge(
      ctx,
      width * 0.5,
      height * 0.16,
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

  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.beginPath();
  ctx.roundRect(
    -boxW / 2 + width * 0.01,
    -boxH / 2 + width * 0.012,
    boxW,
    boxH,
    width * 0.016,
  );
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
  const fontSize = Math.round(width * 0.054);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.font = `900 ${fontSize}px "Barlow Condensed", sans-serif`;
  const textW = ctx.measureText(label).width;
  const boxW = textW + width * 0.066;
  const boxH = fontSize + width * 0.03;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.moveTo(-boxW / 2 - width * 0.026 + 4, 4);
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
  ctx.moveTo(-boxW / 2 - width * 0.026, 0);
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
  const stampY = height * 0.505;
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

  const fontSize = Math.round(width * 0.098);
  const lineHeight = fontSize * 1.1;
  const maxLineWidth = width * 0.86;
  const wordGap = fontSize * 0.24;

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
        ctx.fillStyle = '#F87171';
      } else if (word.highlight) {
        ctx.fillStyle = '#FACC15';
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
