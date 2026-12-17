import type { CaptionCue, SceneBeat, SceneId, SpriteSlotId } from '../types/studio';

export const TOTAL_DURATION = 34.0;
export const TIMECODE_FPS = 30;
export const TARGET_FPS = 30;
export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1920;

export const DEFAULT_SPRITE_META: Array<{
  id: SpriteSlotId;
  fileName: string;
  role: string;
  sceneUsage: string;
  defaultUrl: string;
}> = [
  {
    id: 0,
    fileName: '0.png',
    role: 'Standing inmate with bent spoon',
    sceneUsage: 'Beat 8 · Unsolved Finale',
    defaultUrl: '/assets/aistudio/0_2bf7656b.jpg',
  },
  {
    id: 1,
    fileName: '1.png',
    role: 'Chipping stone wall with spoon',
    sceneUsage: 'Beat 1 · Wall Excavation',
    defaultUrl: '/assets/aistudio/1_dec804a5.png',
  },
  {
    id: 2,
    fileName: '2.png',
    role: 'Decoy dummy head with lantern',
    sceneUsage: 'Beats 2–3 · Guard & Fake Head',
    defaultUrl: '/assets/aistudio/2_9a75cd32.png',
  },
  {
    id: 3,
    fileName: '3.png',
    role: 'Squeezing through wall vent hole',
    sceneUsage: 'Beat 4 · Concrete Vent',
    defaultUrl: '/assets/aistudio/3_71c738e4.png',
  },
  {
    id: 4,
    fileName: '4.png',
    role: 'Three inmates on raincoat raft',
    sceneUsage: 'Beat 7 · Bay Escape & Map',
    defaultUrl: '/assets/aistudio/4_ad2bf492.png',
  },
  {
    id: 5,
    fileName: '5.png',
    role: 'Lookout with wooden spyglass',
    sceneUsage: 'Beat 6 · Rooftop & 50 Raincoats',
    defaultUrl: '/assets/aistudio/5_e2a31be3.png',
  },
];

export const SCENE_BEATS: SceneBeat[] = [
  {
    index: 1,
    id: 'hook-excavation',
    title: 'Wall Excavation',
    shortLabel: '01 Hook',
    start: 0.0,
    end: 3.5,
    primarySprites: [1],
    directorNote: 'Squash-and-stretch spoon excavation cracks a 3D wall grille open with concrete bursts and STOLEN SPOON badge.',
    accentHex: '#F59E0B',
  },
  {
    index: 2,
    id: 'guard-patrol',
    title: 'Guard Patrol',
    shortLabel: '02 Guard',
    start: 3.5,
    end: 8.0,
    primarySprites: [2],
    directorNote: 'Cutaway cell + corridor: cartoon Guard walks past bars, sweeps flashlight, pauses with ?, fooled with ✓.',
    accentHex: '#38BDF8',
  },
  {
    index: 3,
    id: 'decoy-callouts',
    title: 'Fake Head Reveal',
    shortLabel: '03 Decoy',
    start: 8.0,
    end: 12.0,
    primarySprites: [2],
    directorNote: 'Spring zoom into dummy head under flickering lantern with sequential SOAP, TOILET PAPER, REAL HAIR callouts.',
    accentHex: '#FB923C',
  },
  {
    index: 4,
    id: 'vent-crawl',
    title: 'Concrete Vent',
    shortLabel: '04 Vent',
    start: 12.0,
    end: 16.0,
    primarySprites: [3],
    directorNote: 'Glide through cutaway wall into warm-lit stone duct with bouncing crawl motion and swinging hinged vent grille.',
    accentHex: '#A78BFA',
  },
  {
    index: 5,
    id: 'pipe-climb',
    title: '30-Ft Pipe Shaft',
    shortLabel: '05 Climb',
    start: 16.0,
    end: 21.0,
    primarySprites: [0],
    directorNote: 'Derinkuyu-style vertical race up 3-story cutaway plumbing shaft with steam valves and 10 FT → 20 FT → 30 FT signs.',
    accentHex: '#FBBF24',
  },
  {
    index: 6,
    id: 'rooftop-raincoats',
    title: 'Roof & 50 Raincoats',
    shortLabel: '06 Roof',
    start: 21.0,
    end: 25.5,
    primarySprites: [5],
    directorNote: 'Burst onto moonlit Alcatraz roof with watchtower beams, 0→50 RAINCOATS counter, then fast drainpipe swoop.',
    accentHex: '#60A5FA',
  },
  {
    index: 7,
    id: 'bay-route-map',
    title: 'Bay & Escape Map',
    shortLabel: '07 Bay Map',
    start: 25.5,
    end: 30.5,
    primarySprites: [4],
    directorNote: 'Energetic raft rowing with splash bursts pulls up into semi-aerial 3D route map with 1.25 MILES TO SHORE.',
    accentHex: '#2DD4BF',
  },
  {
    index: 8,
    id: 'unsolved-finale',
    title: 'Unsolved Finale',
    shortLabel: '08 Unsolved',
    start: 30.5,
    end: 34.0,
    primarySprites: [0],
    directorNote: 'Empty waves with bobbing oar whip-cut to smirking inmate, UNSOLVED stamp slam, DID THEY SURVIVE?, seamless loop.',
    accentHex: '#EF4444',
  },
];

// High-retention 1-to-2-word rapid-pop captions synced across 0.0s–34.0s
export const DEFAULT_CAPTION_CUES: CaptionCue[] = [
  // Beat 1 (0.0–3.5s)
  { id: 'c01', start: 0.05, end: 0.62, segments: [{ text: 'THEY BROKE OUT' }] },
  { id: 'c02', start: 0.62, end: 1.18, segments: [{ text: "OF AMERICA'S" }] },
  { id: 'c03', start: 1.18, end: 1.78, segments: [{ text: 'MOST INESCAPABLE', highlight: true }] },
  { id: 'c04', start: 1.78, end: 2.30, segments: [{ text: 'PRISON...' }] },
  { id: 'c05', start: 2.30, end: 2.75, segments: [{ text: 'WITH A' }] },
  { id: 'c06', start: 2.75, end: 3.48, segments: [{ text: 'STOLEN SPOON', highlight: true }] },

  // Beat 2 (3.5–8.0s)
  { id: 'c07', start: 3.55, end: 4.45, segments: [{ text: 'GUARDS CHECKED' }] },
  { id: 'c08', start: 4.45, end: 5.25, segments: [{ text: 'THE CELLS' }] },
  { id: 'c09', start: 5.25, end: 6.15, segments: [{ text: 'EVERY NIGHT...' }] },
  { id: 'c10', start: 6.15, end: 7.05, segments: [{ text: 'AND WALKED' }] },
  { id: 'c11', start: 7.05, end: 7.95, segments: [{ text: 'RIGHT PAST!', highlight: true }] },

  // Beat 3 (8.0–12.0s)
  { id: 'c12', start: 8.05, end: 8.78, segments: [{ text: 'BECAUSE UNDER' }] },
  { id: 'c13', start: 8.78, end: 9.52, segments: [{ text: 'THOSE BLANKETS' }] },
  { id: 'c14', start: 9.52, end: 10.35, segments: [{ text: 'WERE ' }, { text: 'FAKE HEADS', highlight: true }] },
  { id: 'c15', start: 10.35, end: 11.12, segments: [{ text: 'MADE OF ' }, { text: 'SOAP', highlight: true }] },
  { id: 'c16', start: 11.12, end: 11.95, segments: [{ text: 'AND ' }, { text: 'REAL HAIR', highlight: true }] },

  // Beat 4 (12.0–16.0s)
  { id: 'c17', start: 12.05, end: 12.85, segments: [{ text: 'MEANWHILE,' }] },
  { id: 'c18', start: 12.85, end: 13.85, segments: [{ text: 'THE REAL INMATES' }] },
  { id: 'c19', start: 13.85, end: 14.90, segments: [{ text: 'SQUEEZED THROUGH' }] },
  { id: 'c20', start: 14.90, end: 15.95, segments: [{ text: 'CONCRETE VENTS...', highlight: true }] },

  // Beat 5 (16.0–21.0s)
  { id: 'c21', start: 16.05, end: 17.25, segments: [{ text: 'CLIMBED ' }, { text: '30 FEET', highlight: true }] },
  { id: 'c22', start: 17.25, end: 18.55, segments: [{ text: 'UP THE PIPES' }] },
  { id: 'c23', start: 18.55, end: 19.75, segments: [{ text: 'STRAIGHT TO' }] },
  { id: 'c24', start: 19.75, end: 20.95, segments: [{ text: 'THE ' }, { text: 'ROOF!', highlight: true }] },

  // Beat 6 (21.0–25.5s)
  { id: 'c25', start: 21.05, end: 22.25, segments: [{ text: 'STITCHED ' }, { text: '50 RAINCOATS', highlight: true }] },
  { id: 'c26', start: 22.25, end: 23.35, segments: [{ text: 'INTO A RAFT' }] },
  { id: 'c27', start: 23.35, end: 24.45, segments: [{ text: 'AND SLID DOWN' }] },
  { id: 'c28', start: 24.45, end: 25.45, segments: [{ text: 'TO THE WATER!', highlight: true }] },

  // Beat 7 (25.5–30.5s)
  { id: 'c29', start: 25.55, end: 26.50, segments: [{ text: 'THEY PADDLED' }] },
  { id: 'c30', start: 26.50, end: 27.35, segments: [{ text: 'INTO THE' }] },
  { id: 'c31', start: 27.35, end: 28.45, segments: [{ text: 'FREEZING BAY', highlight: true }] },
  { id: 'c32', start: 28.45, end: 29.45, segments: [{ text: 'THROUGH SWEEPING' }] },
  { id: 'c33', start: 29.45, end: 30.45, segments: [{ text: 'SEARCHLIGHTS...' }] },

  // Beat 8 (30.5–34.0s)
  { id: 'c34', start: 30.52, end: 31.22, segments: [{ text: 'OFFICIALS SAID' }] },
  { id: 'c35', start: 31.22, end: 31.85, segments: [{ text: 'THEY DROWNED.' }] },
  { id: 'c36', start: 31.85, end: 32.50, segments: [{ text: 'ZERO BODIES', alert: true }] },
  { id: 'c37', start: 32.50, end: 33.10, segments: [{ text: 'EVER FOUND.' }] },
  { id: 'c38', start: 33.10, end: 33.95, segments: [{ text: 'DID THEY SURVIVE?', highlight: true }] },
];

// Punchy rapid spoon excavation strikes across Beat 1 (0.0–3.5s)
export const SPOON_STRIKE_TIMES = [0.28, 0.76, 1.24, 1.72, 2.20, 2.68, 3.12];

// Key beat transition whoosh timestamps
export const WHOOSH_TIMES = [3.5, 8.0, 12.0, 16.0, 21.0, 24.5, 25.5, 31.7, 33.58];

// In-world callout pop timestamps for crisp audio ticks
export const CALLOUT_POP_TIMES = [
  0.85, // STOLEN SPOON
  8.65, // SOAP
  9.55, // TOILET PAPER
  10.45, // REAL HAIR
  17.0, // 10 FT
  18.35, // 20 FT
  19.75, // 30 FT · ROOF!
  21.55, // 50 RAINCOATS counter
  28.65, // 1.25 MILES TO SHORE
];

export function clampTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(TOTAL_DURATION, t));
}

export function formatTimecode(seconds: number, fps = TIMECODE_FPS): string {
  const clamped = clampTime(seconds);
  const totalFrames = Math.floor(clamped * fps + 1e-6);
  const ff = totalFrames % fps;
  const totalSec = Math.floor(totalFrames / fps);
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

export function getSceneAtTime(seconds: number): {
  scene: SceneBeat;
  localTime: number;
  progress: number;
} {
  const t = clampTime(seconds);
  for (let i = 0; i < SCENE_BEATS.length; i++) {
    const beat = SCENE_BEATS[i];
    const isLast = i === SCENE_BEATS.length - 1;
    if (t >= beat.start && (isLast ? t <= beat.end : t < beat.end)) {
      const duration = Math.max(0.001, beat.end - beat.start);
      const localTime = t - beat.start;
      return {
        scene: beat,
        localTime,
        progress: Math.max(0, Math.min(1, localTime / duration)),
      };
    }
  }
  const fallback = SCENE_BEATS[0];
  return { scene: fallback, localTime: 0, progress: 0 };
}

export function getCaptionAtTime(
  seconds: number,
  cues: CaptionCue[] = DEFAULT_CAPTION_CUES,
): { cue: CaptionCue; progress: number; age: number } | null {
  const t = clampTime(seconds);
  for (const cue of cues) {
    if (t >= cue.start && t < cue.end) {
      const dur = Math.max(0.001, cue.end - cue.start);
      return {
        cue,
        progress: Math.max(0, Math.min(1, (t - cue.start) / dur)),
        age: t - cue.start,
      };
    }
  }
  return null;
}

export function easeOutBack(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function easeInOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Decaying 0..1 strike impulse right after each rapid spoon hit in Beat 1.
 */
export function evaluateSpoonStrikeImpulse(seconds: number): number {
  if (seconds < 0 || seconds > 3.55) return 0;
  let impulse = 0;
  for (const hitTime of SPOON_STRIKE_TIMES) {
    const dt = seconds - hitTime;
    if (dt >= 0 && dt < 0.36) {
      const val = Math.exp(-dt * 10.5);
      if (val > impulse) impulse = val;
    }
  }
  return impulse;
}

/**
 * Returns 0..1 progress of how wide the concrete wall grille has cracked open across Beat 1.
 */
export function evaluateExcavationCrackProgress(seconds: number): number {
  if (seconds <= 0) return 0;
  if (seconds >= 3.5) return 1;
  let hits = 0;
  for (const hitTime of SPOON_STRIKE_TIMES) {
    if (seconds >= hitTime) hits++;
  }
  const continuous = seconds / 3.5;
  return Math.min(1, continuous * 0.45 + (hits / SPOON_STRIKE_TIMES.length) * 0.55);
}

export interface GuardPatrolState {
  active: boolean;
  guardX: number;
  bobY: number;
  tiltZ: number;
  facingRight: boolean;
  flashlightIntensity: number;
  flashlightAimX: number;
  flashlightAimY: number;
  questionBubble: number; // 0..1 spring scale
  checkBubble: number; // 0..1 spring scale
  bedSpotLit: number; // 0..1 how strongly flashlight hits 2.png
}

/**
 * Beat 2 (3.5s - 8.0s): Guard walks briskly in from left, pauses outside bars, sweeps flashlight
 * onto 2.png, shows '?' bubble, gets fooled with green '✓', then struts briskly away to right.
 */
export function evaluateGuardPatrolState(seconds: number): GuardPatrolState {
  if (seconds < 3.5 || seconds >= 8.0) {
    return {
      active: false,
      guardX: -4.5,
      bobY: 0,
      tiltZ: 0,
      facingRight: true,
      flashlightIntensity: 0,
      flashlightAimX: 0,
      flashlightAimY: -0.2,
      questionBubble: 0,
      checkBubble: 0,
      bedSpotLit: 0,
    };
  }
  const local = seconds - 3.5; // 0..4.5s
  let guardX = -3.2;
  let walking = false;

  if (local < 1.15) {
    // Brisk walk in from left corridor
    const p = easeOutCubic(local / 1.15);
    guardX = -3.2 + p * 2.15; // ends at -1.05 outside left bars
    walking = true;
  } else if (local < 3.35) {
    // Stops outside bars to inspect the sleeping decoy
    guardX = -1.05 + Math.sin((local - 1.15) * 1.4) * 0.06;
    walking = false;
  } else {
    // Fooled! Struts briskly off to the right
    const p = easeInOutCubic((local - 3.35) / 1.15);
    guardX = -1.05 + p * 4.55;
    walking = true;
  }

  const walkFreq = 15.5;
  const bobY = walking ? Math.abs(Math.sin(local * walkFreq)) * 0.16 : Math.sin(local * 3.5) * 0.025;
  const tiltZ = walking ? Math.sin(local * walkFreq) * 0.08 : -0.04;

  // Sweeping flashlight cone aimed into the cell onto 2.png
  const sweepP = Math.max(0, Math.min(1, (local - 0.65) / 2.65));
  const flashlightAimX = -1.6 + Math.sin(sweepP * Math.PI * 1.15) * 2.35;
  const flashlightAimY = -0.35 + Math.cos(sweepP * Math.PI * 2) * 0.22;
  const flashlightFadeOut = local > 3.5 ? Math.max(0, 1 - (local - 3.5) / 0.8) : 1;
  const flashlightIntensity = Math.min(1, local / 0.35) * flashlightFadeOut;

  // How strongly beam illuminates bed at center (x ≈ 0.25)
  const beamDist = Math.abs(flashlightAimX - 0.25);
  const bedSpotLit = Math.max(0, 1 - beamDist / 1.85) * flashlightIntensity;

  // '?' bubble pops 1.45s -> 2.65s; green '✓' pops 2.72s -> 3.85s
  const questionBubble =
    local >= 1.45 && local < 2.65
      ? easeOutBack(Math.min(1, (local - 1.45) / 0.22))
      : 0;
  const checkBubble =
    local >= 2.72 && local < 3.95
      ? easeOutBack(Math.min(1, (local - 2.72) / 0.22))
      : 0;

  return {
    active: true,
    guardX,
    bobY,
    tiltZ,
    facingRight: true,
    flashlightIntensity,
    flashlightAimX,
    flashlightAimY,
    questionBubble,
    checkBubble,
    bedSpotLit,
  };
}

export interface PipeClimbState {
  active: boolean;
  progress: number; // 0..1 across 16.0..21.0s
  climbY: number; // 0..18 world vertical units
  hopOffset: number;
  wiggleZ: number;
  steamPulse: number;
  floorIndex: 0 | 1 | 2 | 3; // 1 = 10 FT, 2 = 20 FT, 3 = 30 FT · ROOF!
}

export function evaluatePipeClimbState(seconds: number): PipeClimbState {
  if (seconds < 16.0 || seconds >= 21.0) {
    return {
      active: false,
      progress: 0,
      climbY: 0,
      hopOffset: 0,
      wiggleZ: 0,
      steamPulse: 0,
      floorIndex: 0,
    };
  }
  const local = seconds - 16.0; // 0..5.0s
  const progress = Math.max(0, Math.min(1, local / 5.0));
  const climbY = easeInOutCubic(progress) * 16.5;
  const hopPhase = local * 8.5;
  const hopOffset = Math.abs(Math.sin(hopPhase)) * 0.28;
  const wiggleZ = Math.sin(hopPhase) * 0.095;
  const steamPulse = (local * 1.4) % 1;
  const floorIndex: 0 | 1 | 2 | 3 =
    local >= 3.65 ? 3 : local >= 2.25 ? 2 : local >= 0.85 ? 1 : 0;

  return {
    active: true,
    progress,
    climbY,
    hopOffset,
    wiggleZ,
    steamPulse,
    floorIndex,
  };
}

export interface RooftopState {
  active: boolean;
  localTime: number;
  raincoatCount: number; // 0..50
  counterPop: number;
  inflationPuff: number;
  drainpipeSwoop: number; // 0..1 from 24.5s..25.5s
}

export function evaluateRooftopState(seconds: number): RooftopState {
  if (seconds < 21.0 || seconds >= 25.5) {
    return {
      active: false,
      localTime: 0,
      raincoatCount: 0,
      counterPop: 0,
      inflationPuff: 0,
      drainpipeSwoop: 0,
    };
  }
  const local = seconds - 21.0; // 0..4.5s
  const countP = Math.max(0, Math.min(1, (local - 0.5) / 2.2));
  const raincoatCount = Math.round(easeOutCubic(countP) * 50);
  const counterPop = local >= 0.45 && local < 3.45
    ? easeOutBack(Math.min(1, (local - 0.45) / 0.24))
    : 0;
  const inflationPuff = Math.sin(local * 11) * 0.5 + 0.5;
  const drainpipeSwoop = local >= 3.45 ? easeInOutCubic((local - 3.45) / 1.05) : 0;

  return {
    active: true,
    localTime: local,
    raincoatCount,
    counterPop,
    inflationPuff,
    drainpipeSwoop,
  };
}

export interface BayRouteMapState {
  active: boolean;
  localTime: number;
  aerialPull: number; // 0..1 from 28.0s..30.5s
  routeProgress: number; // 0..1 animated dashed red route
  showDistanceTag: boolean;
  distanceTagScale: number;
}

export function evaluateBayRouteMapState(seconds: number): BayRouteMapState {
  if (seconds < 25.5 || seconds >= 30.5) {
    return {
      active: false,
      localTime: 0,
      aerialPull: 0,
      routeProgress: 0,
      showDistanceTag: false,
      distanceTagScale: 0,
    };
  }
  const local = seconds - 25.5; // 0..5.0s
  const aerialPull = local >= 2.5 ? easeInOutCubic((local - 2.5) / 2.2) : 0;
  const routeProgress = local >= 2.75 ? easeOutCubic(Math.min(1, (local - 2.75) / 1.95)) : 0;
  const showDistanceTag = local >= 3.1;
  const distanceTagScale = showDistanceTag
    ? easeOutBack(Math.min(1, (local - 3.1) / 0.26))
    : 0;

  return {
    active: true,
    localTime: local,
    aerialPull,
    routeProgress,
    showDistanceTag,
    distanceTagScale,
  };
}

export interface FinaleVisualState {
  phase: 'none' | 'empty-bay' | 'smirk-stamp';
  activeSprite: 0 | null;
  flashIntensity: number;
  searchlightFrozen: boolean;
  stampVisible: boolean;
  stampAge: number;
  stampScale: number;
  questionCalloutVisible: boolean;
  questionCalloutScale: number;
  loopWhipProgress: number; // 0..1 in final 0.45s
  vignetteStrength: number;
}

export function evaluateFinaleState(seconds: number): FinaleVisualState {
  const t = clampTime(seconds);
  if (t < 30.5) {
    return {
      phase: 'none',
      activeSprite: null,
      flashIntensity: 0,
      searchlightFrozen: false,
      stampVisible: false,
      stampAge: 0,
      stampScale: 1,
      questionCalloutVisible: false,
      questionCalloutScale: 0,
      loopWhipProgress: 0,
      vignetteStrength: 0.28,
    };
  }

  const local = t - 30.5; // 0..3.5s
  const cutTime = 1.2; // 31.7s whip-cut from empty bay + oar -> 0.png smirking inmate
  const phase: 'empty-bay' | 'smirk-stamp' = local < cutTime ? 'empty-bay' : 'smirk-stamp';
  const activeSprite: 0 | null = phase === 'smirk-stamp' ? 0 : null;

  const cutDist = Math.abs(local - cutTime);
  const flashIntensity = cutDist < 0.14 ? (1 - cutDist / 0.14) * 0.52 : 0;

  const searchlightFrozen = local >= 1.55;
  const stampStart = 1.65; // 32.15s absolute
  const stampVisible = local >= stampStart;
  const stampAge = Math.max(0, local - stampStart);
  const stampScale = stampVisible
    ? stampAge < 0.16
      ? 2.2 - (stampAge / 0.16) * 1.28
      : stampAge < 0.3
        ? 0.92 + ((stampAge - 0.16) / 0.14) * 0.08
        : 1.0
    : 2.2;

  const questionStart = 2.15; // 32.65s absolute
  const questionCalloutVisible = local >= questionStart;
  const questionCalloutScale = questionCalloutVisible
    ? easeOutBack(Math.min(1, (local - questionStart) / 0.24))
    : 0;

  // Final 0.45s whip-zoom back toward masonry for seamless loop to 0.0s
  const loopWhipProgress = local >= 3.05 ? easeInOutCubic((local - 3.05) / 0.45) : 0;

  // Keep vignette mobile-friendly (max 0.42)
  const vignetteStrength = 0.30 + Math.min(0.12, (local / 3.5) * 0.12);

  return {
    phase,
    activeSprite,
    flashIntensity,
    searchlightFrozen,
    stampVisible,
    stampAge,
    stampScale,
    questionCalloutVisible,
    questionCalloutScale,
    loopWhipProgress,
    vignetteStrength,
  };
}

export interface CameraRigPose {
  sceneId: SceneId;
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  rollZ: number;
  fov: number;
  shakeMag: number;
}

/**
 * Deterministic high-energy 2.5D cutaway camera choreography across all 8 beats (0.0s - 34.0s).
 */
export function evaluateCameraRig(seconds: number): CameraRigPose {
  const t = clampTime(seconds);
  const { scene, localTime, progress } = getSceneAtTime(t);

  switch (scene.id) {
    case 'hook-excavation': {
      const strike = evaluateSpoonStrikeImpulse(t);
      const zoom = easeInOutCubic(progress);
      // Fast snap-in on opening 0.25s + rhythmic impact recoil shakes
      const snap = easeOutCubic(Math.min(1, localTime / 0.28));
      const shakeX = strike * Math.sin(t * 92) * 0.15;
      const shakeY = strike * Math.cos(t * 108) * 0.12;
      const shakeRoll = strike * Math.sin(t * 76) * 0.032;
      return {
        sceneId: scene.id,
        posX: -0.45 * (1 - snap) + 0.25 * zoom + shakeX,
        posY: 0.12 + 0.16 * zoom + shakeY,
        posZ: 7.45 - 1.55 * zoom - strike * 0.2,
        lookX: 0.22 * zoom,
        lookY: 0.08 + 0.1 * zoom,
        lookZ: 0,
        rollZ: -0.02 + 0.03 * zoom + shakeRoll,
        fov: 43 - 3.5 * zoom,
        shakeMag: strike,
      };
    }

    case 'guard-patrol': {
      // Fast snappy whip-pan in first 0.35s revealing cutaway cell + hallway simultaneously
      const whip = easeOutCubic(Math.min(1, localTime / 0.35));
      const subtleTrack = Math.sin(progress * Math.PI) * 0.22;
      return {
        sceneId: scene.id,
        posX: 2.2 * (1 - whip) - 0.12 + subtleTrack,
        posY: 0.35,
        posZ: 8.35 - 0.45 * progress,
        lookX: 0.08,
        lookY: -0.05,
        lookZ: 0,
        rollZ: 0.04 * (1 - whip),
        fov: 44,
        shakeMag: 0,
      };
    }

    case 'decoy-callouts': {
      // Snappy spring zoom straight into the dummy head
      const springZoom = easeOutBack(Math.min(1, localTime / 0.65));
      const creep = easeInOutCubic(progress);
      return {
        sceneId: scene.id,
        posX: 0.05 + Math.sin(progress * Math.PI) * 0.1,
        posY: 0.15 + 0.25 * creep,
        posZ: 7.4 - 1.85 * Math.min(1.06, springZoom) - 0.75 * creep,
        lookX: 0.04,
        lookY: -0.06 + 0.32 * creep,
        lookZ: 0,
        rollZ: -0.015 * creep,
        fov: 42 - 3 * creep,
        shakeMag: 0,
      };
    }

    case 'vent-crawl': {
      // Camera glides through the cutaway wall into the jagged stone duct
      const glide = easeInOutCubic(progress);
      const entryWhip = easeOutCubic(Math.min(1, localTime / 0.35));
      return {
        sceneId: scene.id,
        posX: -1.4 * (1 - entryWhip) - 0.55 + 1.25 * glide,
        posY: 0.08 + 0.22 * Math.sin(progress * Math.PI),
        posZ: 7.2 - 1.05 * glide,
        lookX: 0.15 * (glide - 0.4),
        lookY: 0.16,
        lookZ: 0,
        rollZ: -0.03 + 0.06 * glide,
        fov: 43,
        shakeMag: 0,
      };
    }

    case 'pipe-climb': {
      // Derinkuyu-style vertical race UPWARD along 3-story cutaway plumbing shaft
      const climb = evaluatePipeClimbState(t);
      const whip = easeOutCubic(Math.min(1, localTime / 0.32));
      return {
        sceneId: scene.id,
        posX: 0.18 * Math.sin(localTime * 2.2) + 1.1 * (1 - whip),
        posY: climb.climbY + 0.4,
        posZ: 7.65 - 0.45 * Math.sin(progress * Math.PI),
        lookX: 0,
        lookY: climb.climbY + 0.75,
        lookZ: 0,
        rollZ: -0.018 * Math.sin(localTime * 3.1),
        fov: 45,
        shakeMag: 0,
      };
    }

    case 'rooftop-raincoats': {
      const roof = evaluateRooftopState(t);
      const burstUp = easeOutCubic(Math.min(1, localTime / 0.42));
      if (roof.drainpipeSwoop > 0) {
        // Fast downward swoop along exterior drainpipe straight to rocky shoreline
        const s = roof.drainpipeSwoop;
        return {
          sceneId: scene.id,
          posX: 0.45 * s,
          posY: 0.45 - s * 4.8,
          posZ: 7.2 - 1.1 * s,
          lookX: 0.2 * s,
          lookY: 0.2 - s * 5.2,
          lookZ: 0,
          rollZ: -0.06 * s,
          fov: 44 + 7 * s,
          shakeMag: 0,
        };
      }
      return {
        sceneId: scene.id,
        posX: -0.25 + 0.55 * progress,
        posY: -1.1 * (1 - burstUp) + 0.45,
        posZ: 7.45 - 0.5 * progress,
        lookX: 0.08,
        lookY: 0.25,
        lookZ: 0,
        rollZ: -0.015 + 0.025 * progress,
        fov: 43,
        shakeMag: 0,
      };
    }

    case 'bay-route-map': {
      const bay = evaluateBayRouteMapState(t);
      const sway = Math.sin(localTime * 2.1) * 0.22 * (1 - bay.aerialPull);
      const heave = Math.cos(localTime * 2.6) * 0.12 * (1 - bay.aerialPull);
      // 25.5–28.0s low choppy water -> 28.0–30.5s smooth pull UP and BACK into semi-aerial 3D map
      const a = bay.aerialPull;
      return {
        sceneId: scene.id,
        posX: sway + a * 0.55,
        posY: 0.25 + heave + a * 5.85,
        posZ: 7.55 + a * 5.2,
        lookX: sway * 0.2,
        lookY: -0.18 - a * 0.75,
        lookZ: -a * 3.8,
        rollZ: Math.sin(localTime * 1.8) * 0.038 * (1 - a),
        fov: 44 + a * 4,
        shakeMag: 0,
      };
    }

    case 'unsolved-finale': {
      const finale = evaluateFinaleState(t);
      if (finale.phase === 'empty-bay') {
        const subP = Math.min(1, localTime / 1.2);
        return {
          sceneId: scene.id,
          posX: -0.35 + 0.7 * subP,
          posY: 0.55,
          posZ: 6.8 - 0.65 * subP,
          lookX: 0,
          lookY: -0.65,
          lookZ: 0,
          rollZ: 0.02 * Math.sin(localTime * 2.2),
          fov: 43,
          shakeMag: 0,
        };
      }
      const afterCut = Math.max(0, localTime - 1.2);
      const stampShake =
        finale.stampVisible && finale.stampAge < 0.3
          ? Math.exp(-finale.stampAge * 13) * 0.18
          : 0;
      const shakeX = stampShake * Math.sin(t * 95);
      const shakeY = stampShake * Math.cos(t * 112);
      const zoom = easeOutCubic(Math.min(1, afterCut / 0.8));
      const loopWhip = finale.loopWhipProgress;

      return {
        sceneId: scene.id,
        posX: shakeX - loopWhip * 0.9,
        posY: 0.22 + 0.12 * zoom + shakeY,
        posZ: 6.75 - 0.85 * zoom - loopWhip * 2.4,
        lookX: loopWhip * 0.45,
        lookY: 0.24,
        lookZ: 0,
        rollZ: 0.012 * zoom + stampShake * 0.16 - loopWhip * 0.08,
        fov: 41 + loopWhip * 11,
        shakeMag: stampShake,
      };
    }
  }
}

/**
 * Matches uploaded filenames like "0.png", "3_custom.webp", "voice.mp3", "narration.wav".
 */
export function parseAssetTargetFromFilename(
  filename: string,
): { kind: 'sprite'; slot: SpriteSlotId } | { kind: 'audio' } | null {
  const clean = filename.trim().toLowerCase();
  if (/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/.test(clean) || clean.includes('voice')) {
    if (!/\.(png|jpe?g|webp|gif|avif)$/.test(clean)) {
      return { kind: 'audio' };
    }
  }
  const match = clean.match(/(?:^|[^0-9])([0-5])(?:[^0-9]|$)/);
  if (match && /\.(png|jpe?g|webp|gif|avif)$/.test(clean)) {
    return { kind: 'sprite', slot: Number(match[1]) as SpriteSlotId };
  }
  return null;
}
