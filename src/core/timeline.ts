import type {
  AssetKind,
  AssetSlotId,
  BackgroundAssetId,
  CaptionCue,
  SceneBeat,
  SceneId,
  SpriteCharacterId,
} from '../types/studio';

export const TOTAL_DURATION = 34.0;
export const TIMECODE_FPS = 30;
export const TARGET_FPS = 30;
export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1920;

export const BACKGROUND_ASSET_IDS: BackgroundAssetId[] = [
  'bg_cell',
  'bg_pipes',
  'bg_rooftop',
  'bg_bay',
  'map_bay',
];

export const SPRITE_ASSET_IDS: SpriteCharacterId[] = [
  '0',
  '1',
  '1b_spoon',
  '2',
  '3',
  '4',
  '4b_raft',
  '5',
  'guard',
  'climber',
];

export const DEFAULT_ASSET_META: Array<{
  id: AssetSlotId;
  kind: AssetKind;
  fileName: string;
  role: string;
  sceneUsage: string;
  defaultUrl: string;
}> = [
  // 5 Full-Bleed 9:16 Illustrated Backgrounds (never run gray-cutout)
  {
    id: 'bg_cell',
    kind: 'background',
    fileName: 'bg_cell.png',
    role: 'Stone Alcatraz cell interior with lantern & bars',
    sceneUsage: 'Beats 1–4 & 8 · Cell Scenes',
    defaultUrl: '/assets/aistudio/bg_cell_073ba44d.png',
  },
  {
    id: 'bg_pipes',
    kind: 'background',
    fileName: 'bg_pipes.png',
    role: 'Multi-story vertical plumbing shaft & roof hatch',
    sceneUsage: 'Beat 5 · 30-Ft Pipe Climb',
    defaultUrl: '/assets/aistudio/bg_pipes_429d217c.png',
  },
  {
    id: 'bg_rooftop',
    kind: 'background',
    fileName: 'bg_rooftop.png',
    role: 'Moonlit rooftop with open hatch & watchtower',
    sceneUsage: 'Beat 6 · Rooftop & Raincoats',
    defaultUrl: '/assets/aistudio/bg_rooftop_5c2260cb.png',
  },
  {
    id: 'bg_bay',
    kind: 'background',
    fileName: 'bg_bay.png',
    role: 'Choppy SF Bay waves with Alcatraz lighthouse',
    sceneUsage: 'Beats 7A & 8 · Night Bay',
    defaultUrl: '/assets/aistudio/bg_bay_8aff97ec.png',
  },
  {
    id: 'map_bay',
    kind: 'background',
    fileName: 'map_bay.png',
    role: 'Vintage top-down parchment map of SF Bay',
    sceneUsage: 'Beat 7B · Escape Route Map',
    defaultUrl: '/assets/aistudio/map_bay_02623ecd.png',
  },

  // 10 Cutout Character / Action Sprites
  {
    id: '0',
    kind: 'sprite',
    fileName: '0.png',
    role: 'Standing smirking hero with bent spoon',
    sceneUsage: 'Beat 8 · Unsolved Finale',
    defaultUrl: '/assets/aistudio/0_2bf7656b.jpg',
  },
  {
    id: '1',
    kind: 'sprite',
    fileName: '1.png',
    role: 'Spoon strike impact frame (wall edge right)',
    sceneUsage: 'Beat 1 · 2-Frame Excavation',
    defaultUrl: '/assets/aistudio/1_dec804a5.png',
  },
  {
    id: '1b_spoon',
    kind: 'sprite',
    fileName: '1b_spoon.png',
    role: 'Spoon wind-up frame (arm raised back)',
    sceneUsage: 'Beat 1 · 2-Frame Excavation',
    defaultUrl: '/assets/aistudio/1b_spoon_57cb4579.png',
  },
  {
    id: '2',
    kind: 'sprite',
    fileName: '2.png',
    role: 'Decoy dummy head on bed with lantern',
    sceneUsage: 'Beats 2–3 · Guard & Fake Head',
    defaultUrl: '/assets/aistudio/2_9a75cd32.png',
  },
  {
    id: '3',
    kind: 'sprite',
    fileName: '3.png',
    role: 'Winking hero squeezing through vent hole',
    sceneUsage: 'Beat 4 · Concrete Vent Crawl',
    defaultUrl: '/assets/aistudio/3_71c738e4.png',
  },
  {
    id: '4',
    kind: 'sprite',
    fileName: '4.png',
    role: 'Three inmates in raincoat raft (stroke A)',
    sceneUsage: 'Beat 7A · 2-Frame Rowing',
    defaultUrl: '/assets/aistudio/4_8bc245f3.png',
  },
  {
    id: '4b_raft',
    kind: 'sprite',
    fileName: '4b_raft.png',
    role: 'Three inmates in raincoat raft (stroke B)',
    sceneUsage: 'Beat 7A · 2-Frame Rowing',
    defaultUrl: '/assets/aistudio/4b_raft_4a3a2037.png',
  },
  {
    id: '5',
    kind: 'sprite',
    fileName: '5.png',
    role: 'Hero lookout with wooden spyglass',
    sceneUsage: 'Beat 6 · Rooftop & 50 Raincoats',
    defaultUrl: '/assets/aistudio/5_e2a31be3.png',
  },
  {
    id: 'guard',
    kind: 'sprite',
    fileName: 'guard.png',
    role: 'Grumpy prison guard holding flashlight',
    sceneUsage: 'Beat 2 · Guard Patrol',
    defaultUrl: '/assets/aistudio/guard_16fec0b9.png',
  },
  {
    id: 'climber',
    kind: 'sprite',
    fileName: 'climber.png',
    role: 'Hero climbing vertical iron pipe upward',
    sceneUsage: 'Beat 5 · 30-Ft Pipe Climb',
    defaultUrl: '/assets/aistudio/climber_ccadf8d7.png',
  },
];

export const SCENE_BEATS: SceneBeat[] = [
  {
    index: 1,
    id: 'hook-excavation',
    title: '2-Frame Spoon Excavation',
    shortLabel: '01 Hook',
    start: 0.0,
    end: 3.5,
    primaryAssets: ['bg_cell', '1b_spoon', '1'],
    directorNote:
      'True 2-frame spoon animation alternating 1b_spoon and 1.png flush to the right edge over bg_cell with recoil shake, mortar dust, and STOLEN SPOON badge.',
    accentHex: '#F59E0B',
  },
  {
    index: 2,
    id: 'guard-patrol',
    title: 'Guard Patrol & Bed Trick',
    shortLabel: '02 Guard',
    start: 3.5,
    end: 8.0,
    primaryAssets: ['bg_cell', '2', 'guard'],
    directorNote:
      'Hand-drawn guard.png struts in from left, sweeps volumetric flashlight beam onto 2.png, pops ? then ✓ comic bubble, and walks briskly off right.',
    accentHex: '#38BDF8',
  },
  {
    index: 3,
    id: 'decoy-callouts',
    title: 'The Fake Head Reveal',
    shortLabel: '03 Decoy',
    start: 8.0,
    end: 12.0,
    primaryAssets: ['bg_cell', '2'],
    directorNote:
      'Spring zoom into 2.png over darkened bg_cell with warm flickering lantern halo, floating motes, and stacked SOAP → TOILET PAPER → REAL HAIR tags.',
    accentHex: '#FB923C',
  },
  {
    index: 4,
    id: 'vent-crawl',
    title: 'Concrete Vent Crawl',
    shortLabel: '04 Vent',
    start: 12.0,
    end: 16.0,
    primaryAssets: ['bg_cell', '3'],
    directorNote:
      '3.png winking hero crawls with squash-and-stretch wiggle over zoomed bg_cell with smooth horizontal 2.5D parallax camera glide.',
    accentHex: '#A78BFA',
  },
  {
    index: 5,
    id: 'pipe-climb',
    title: '30-Ft Vertical Pipe Climb',
    shortLabel: '05 Climb',
    start: 16.0,
    end: 21.0,
    primaryAssets: ['bg_pipes', 'climber'],
    directorNote:
      'bg_pipes.png (1.45x) pans downward as climber.png hops up the pipe toward the moonlit roof hatch with steam puffs and 10 FT → 20 FT → 30 FT · ROOF! signs.',
    accentHex: '#FBBF24',
  },
  {
    index: 6,
    id: 'rooftop-raincoats',
    title: 'Moonlit Roof & 50 Raincoats',
    shortLabel: '06 Roof',
    start: 21.0,
    end: 25.5,
    primaryAssets: ['bg_rooftop', '5'],
    directorNote:
      '5.png spyglass lookout pops in over bg_rooftop with animated searchlight beam, 0→50 RAINCOATS counter, and fast whip-pan downward into the bay.',
    accentHex: '#60A5FA',
  },
  {
    index: 7,
    id: 'bay-route-map',
    title: '2-Frame Raft & Escape Map',
    shortLabel: '07 Bay Map',
    start: 25.5,
    end: 30.5,
    primaryAssets: ['bg_bay', '4', '4b_raft', 'map_bay'],
    directorNote:
      'Sub-beat 7A: 2-frame rowing (4/4b_raft) over choppy bg_bay with lighthouse sweep. Sub-beat 7B: whip-cut to map_bay with animated crimson route & 1.25 MILES TO SHORE.',
    accentHex: '#2DD4BF',
  },
  {
    index: 8,
    id: 'unsolved-finale',
    title: 'Unsolved Finale & Loop',
    shortLabel: '08 Unsolved',
    start: 30.5,
    end: 34.0,
    primaryAssets: ['bg_bay', 'bg_cell', '0'],
    directorNote:
      'Empty bg_bay with eerie lighthouse beam cuts to smirking 0.png over dim bg_cell, UNSOLVED stamp slam, DID THEY SURVIVE?, and seamless loop whip-zoom.',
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
export const WHOOSH_TIMES = [3.5, 8.0, 12.0, 16.0, 21.0, 24.8, 25.5, 28.0, 31.7, 33.65];

// In-world callout pop timestamps for crisp audio ticks
export const CALLOUT_POP_TIMES = [
  0.85, // STOLEN SPOON
  8.65, // SOAP
  9.55, // TOILET PAPER
  10.45, // REAL HAIR
  16.85, // 10 FT
  18.25, // 20 FT
  19.65, // 30 FT · ROOF!
  21.55, // 50 RAINCOATS counter
  28.35, // 1.25 MILES TO SHORE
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
    if (dt >= 0 && dt < 0.32) {
      const val = Math.exp(-dt * 11.5);
      if (val > impulse) impulse = val;
    }
  }
  return impulse;
}

/**
 * Beat 1 True 2-Frame Spoon Animation locked to SPOON_STRIKE_TIMES:
 * Holds `1b_spoon` (arm raised wind-up) right before each strike and snaps crisply
 * to `1` (strike impact) for 0.22s on impact.
 */
export function evaluateSpoonFrame(seconds: number): '1' | '1b_spoon' {
  for (const hitTime of SPOON_STRIKE_TIMES) {
    const dt = seconds - hitTime;
    if (dt >= 0 && dt < 0.22) {
      return '1';
    }
  }
  return '1b_spoon';
}

/**
 * Beat 7A True 2-Frame Rowing Animation alternating crisply every 0.25s between `4` and `4b_raft`.
 */
export function evaluateRaftFrame(seconds: number): '4' | '4b_raft' {
  const local = Math.max(0, seconds - 25.5);
  return Math.floor(local / 0.25) % 2 === 0 ? '4' : '4b_raft';
}

export interface GuardPatrolState {
  active: boolean;
  guardX: number;
  bobY: number;
  tiltZ: number;
  flashlightIntensity: number;
  flashlightAimX: number;
  flashlightAimY: number;
  questionBubble: number; // 0..1 spring scale
  checkBubble: number; // 0..1 spring scale
  bedSpotLit: number; // 0..1 how strongly flashlight illuminates 2.png
}

/**
 * Beat 2 (3.5s - 8.0s): Illustrated guard.png enters briskly from left, stops left-of-center,
 * shines volumetric flashlight cone onto 2.png right-of-center, pops '?' then green '✓',
 * and walks briskly off to the right.
 */
export function evaluateGuardPatrolState(seconds: number): GuardPatrolState {
  if (seconds < 3.5 || seconds >= 8.0) {
    return {
      active: false,
      guardX: -3.4,
      bobY: 0,
      tiltZ: 0,
      flashlightIntensity: 0,
      flashlightAimX: 0.65,
      flashlightAimY: -0.35,
      questionBubble: 0,
      checkBubble: 0,
      bedSpotLit: 0,
    };
  }
  const local = seconds - 3.5; // 0..4.5s
  let guardX = -3.4;
  let walking = false;

  if (local < 1.05) {
    const p = easeOutCubic(local / 1.05);
    guardX = -3.4 + p * 2.66; // stops cleanly left-of-center at -0.74
    walking = true;
  } else if (local < 3.4) {
    guardX = -0.74 + Math.sin((local - 1.05) * 1.5) * 0.04;
    walking = false;
  } else {
    const p = easeInOutCubic((local - 3.4) / 1.1);
    guardX = -0.74 + p * 4.44; // walks briskly off to the right
    walking = true;
  }

  const walkFreq = 15.0;
  const bobY = walking
    ? Math.abs(Math.sin(local * walkFreq)) * 0.14
    : Math.sin(local * 3.4) * 0.02;
  const tiltZ = walking ? Math.sin(local * walkFreq) * 0.065 : -0.025;

  // Flashlight activates as guard approaches, locks onto 2.png (right-of-center x ≈ 0.62)
  const aimSweep = Math.max(0, Math.min(1, (local - 0.75) / 0.85));
  const subtleInspect =
    local >= 1.6 && local < 3.2 ? Math.sin((local - 1.6) * 4.2) * 0.16 : 0;
  const flashlightAimX = -0.15 + easeOutCubic(aimSweep) * 0.82 + subtleInspect;
  const flashlightAimY = -0.42 + Math.cos(local * 2.8) * 0.08;

  const fadeIn = Math.min(1, local / 0.35);
  const fadeOut = local > 3.55 ? Math.max(0, 1 - (local - 3.55) / 0.65) : 1;
  const flashlightIntensity = fadeIn * fadeOut;

  // Bed dummy head at x ≈ 0.62 brightens smoothly as beam lands on it
  const beamDist = Math.abs(flashlightAimX - 0.62);
  const bedSpotLit = Math.max(0, 1 - beamDist / 1.15) * flashlightIntensity;

  // '?' bubble pops 1.45s -> 2.65s; green '✓' pops 2.72s -> 3.90s
  const questionBubble =
    local >= 1.45 && local < 2.65
      ? easeOutBack(Math.min(1, (local - 1.45) / 0.22))
      : 0;
  const checkBubble =
    local >= 2.72 && local < 3.9
      ? easeOutBack(Math.min(1, (local - 2.72) / 0.22))
      : 0;

  return {
    active: true,
    guardX,
    bobY,
    tiltZ,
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
  bgPanY: number; // downward pan of scaled bg_pipes.png (positive -> negative)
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
      bgPanY: 0,
      hopOffset: 0,
      wiggleZ: 0,
      steamPulse: 0,
      floorIndex: 0,
    };
  }
  const local = seconds - 16.0; // 0..5.0s
  const progress = Math.max(0, Math.min(1, local / 5.0));
  const eased = easeInOutCubic(progress);
  // Pan bg_pipes.png downward (+1.45 -> -1.45) so viewer climbs UP 3 full stories toward roof hatch
  const bgPanY = 1.45 - eased * 2.9;
  const hopPhase = local * 8.6;
  const hopOffset = Math.abs(Math.sin(hopPhase)) * 0.16;
  const wiggleZ = Math.sin(hopPhase) * 0.055;
  const steamPulse = (local * 1.4) % 1;
  const floorIndex: 0 | 1 | 2 | 3 =
    local >= 3.65 ? 3 : local >= 2.25 ? 2 : local >= 0.85 ? 1 : 0;

  return {
    active: true,
    progress,
    bgPanY,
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
  whipDown: number; // 0..1 during final 0.7s (24.8s..25.5s)
}

export function evaluateRooftopState(seconds: number): RooftopState {
  if (seconds < 21.0 || seconds >= 25.5) {
    return {
      active: false,
      localTime: 0,
      raincoatCount: 0,
      counterPop: 0,
      whipDown: 0,
    };
  }
  const local = seconds - 21.0; // 0..4.5s
  const countP = Math.max(0, Math.min(1, (local - 0.45) / 2.25));
  const raincoatCount = Math.round(easeOutCubic(countP) * 50);
  const counterPop =
    local >= 0.4 && local < 3.85
      ? easeOutBack(Math.min(1, (local - 0.4) / 0.24))
      : 0;
  // Final 0.7s (24.8s - 25.5s): fast whip-pan downward into the bay
  const whipDown = local >= 3.8 ? easeInOutCubic((local - 3.8) / 0.7) : 0;

  return {
    active: true,
    localTime: local,
    raincoatCount,
    counterPop,
    whipDown,
  };
}

export interface BayRouteMapState {
  active: boolean;
  phase: 'none' | 'raft-rowing' | 'vintage-map';
  localTime: number;
  raftFrame: '4' | '4b_raft';
  mapZoom: number; // 1.04 -> 1.14 in Sub-beat 7B
  routeProgress: number; // 0..1 animated crimson dashed route in Sub-beat 7B
  showDistanceTag: boolean;
  distanceTagScale: number;
  cutFlash: number; // 0..1 snappy whip-cut flash at 28.0s
}

export function evaluateBayRouteMapState(seconds: number): BayRouteMapState {
  if (seconds < 25.5 || seconds >= 30.5) {
    return {
      active: false,
      phase: 'none',
      localTime: 0,
      raftFrame: '4',
      mapZoom: 1.04,
      routeProgress: 0,
      showDistanceTag: false,
      distanceTagScale: 0,
      cutFlash: 0,
    };
  }
  const local = seconds - 25.5; // 0..5.0s
  const phase: 'raft-rowing' | 'vintage-map' =
    local < 2.5 ? 'raft-rowing' : 'vintage-map';
  const raftFrame = evaluateRaftFrame(seconds);

  const mapLocal = Math.max(0, local - 2.5); // 0..2.5s across 28.0..30.5s
  const mapProgress = Math.min(1, mapLocal / 2.5);
  const mapZoom = 1.04 + easeInOutCubic(mapProgress) * 0.1;

  const routeProgress =
    phase === 'vintage-map'
      ? easeOutCubic(Math.max(0, Math.min(1, (mapLocal - 0.12) / 2.05)))
      : 0;
  const showDistanceTag = phase === 'vintage-map' && mapLocal >= 0.35;
  const distanceTagScale = showDistanceTag
    ? easeOutBack(Math.min(1, (mapLocal - 0.35) / 0.24))
    : 0;

  const cutDist = Math.abs(local - 2.5);
  const cutFlash = cutDist < 0.12 ? (1 - cutDist / 0.12) * 0.36 : 0;

  return {
    active: true,
    phase,
    localTime: local,
    raftFrame,
    mapZoom,
    routeProgress,
    showDistanceTag,
    distanceTagScale,
    cutFlash,
  };
}

export interface FinaleVisualState {
  phase: 'none' | 'empty-bay' | 'smirk-stamp';
  activeSprite: '0' | null;
  flashIntensity: number;
  stampVisible: boolean;
  stampAge: number;
  stampScale: number;
  questionCalloutVisible: boolean;
  questionCalloutScale: number;
  loopWhipProgress: number; // 0..1 in final 0.35s (33.65s..34.0s)
  vignetteStrength: number;
}

export function evaluateFinaleState(seconds: number): FinaleVisualState {
  const t = clampTime(seconds);
  if (t < 30.5) {
    return {
      phase: 'none',
      activeSprite: null,
      flashIntensity: 0,
      stampVisible: false,
      stampAge: 0,
      stampScale: 1,
      questionCalloutVisible: false,
      questionCalloutScale: 0,
      loopWhipProgress: 0,
      vignetteStrength: 0.24,
    };
  }

  const local = t - 30.5; // 0..3.5s
  const cutTime = 1.2; // 31.7s crisp whip-cut from empty bay -> 0.png over dim bg_cell
  const phase: 'empty-bay' | 'smirk-stamp' =
    local < cutTime ? 'empty-bay' : 'smirk-stamp';
  const activeSprite: '0' | null = phase === 'smirk-stamp' ? '0' : null;

  const cutDist = Math.abs(local - cutTime);
  const flashIntensity = cutDist < 0.13 ? (1 - cutDist / 0.13) * 0.45 : 0;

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

  // Final 0.35s (33.65s - 34.0s): clean whip-zoom into bg_cell for seamless loop to 0.0s
  const loopWhipProgress =
    local >= 3.15 ? easeInOutCubic((local - 3.15) / 0.35) : 0;

  const vignetteStrength = 0.28 + Math.min(0.12, (local / 3.5) * 0.12);

  return {
    phase,
    activeSprite,
    flashIntensity,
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
 * Deterministic 2.5D paper-theater camera choreography across all 8 beats (0.0s - 34.0s).
 * Engineered so full-bleed background planes at Z = -2.8 never reveal dark edges while foreground
 * character cutouts at Z = -0.35..+0.55 achieve genuine parallax depth separation.
 */
export function evaluateCameraRig(seconds: number): CameraRigPose {
  const t = clampTime(seconds);
  const { scene, localTime, progress } = getSceneAtTime(t);

  switch (scene.id) {
    case 'hook-excavation': {
      const strike = evaluateSpoonStrikeImpulse(t);
      const zoom = easeInOutCubic(progress);
      const snap = easeOutCubic(Math.min(1, localTime / 0.25));
      const shakeX = strike * Math.sin(t * 94) * 0.095;
      const shakeY = strike * Math.cos(t * 110) * 0.08;
      const shakeRoll = strike * Math.sin(t * 78) * 0.022;
      return {
        sceneId: scene.id,
        posX: -0.14 * (1 - snap) + 0.08 * zoom + shakeX,
        posY: 0.04 + 0.06 * zoom + shakeY,
        posZ: 6.45 - 0.55 * zoom - strike * 0.14,
        lookX: 0.04 * zoom,
        lookY: 0.02,
        lookZ: 0,
        rollZ: -0.008 + 0.012 * zoom + shakeRoll,
        fov: 42 - 2.0 * zoom,
        shakeMag: strike,
      };
    }

    case 'guard-patrol': {
      const whip = easeOutCubic(Math.min(1, localTime / 0.3));
      const subtleParallax = Math.sin(progress * Math.PI) * 0.16;
      return {
        sceneId: scene.id,
        posX: 0.38 * (1 - whip) - 0.08 + subtleParallax,
        posY: 0.04,
        posZ: 6.65 - 0.25 * progress,
        lookX: 0.02,
        lookY: -0.02,
        lookZ: 0,
        rollZ: 0.014 * (1 - whip),
        fov: 42,
        shakeMag: 0,
      };
    }

    case 'decoy-callouts': {
      const springZoom = easeOutBack(Math.min(1, localTime / 0.58));
      const creep = easeInOutCubic(progress);
      return {
        sceneId: scene.id,
        posX: Math.sin(progress * Math.PI) * 0.08,
        posY: 0.06 + 0.12 * creep,
        posZ: 6.5 - 0.85 * Math.min(1.06, springZoom) - 0.35 * creep,
        lookX: 0,
        lookY: -0.05 + 0.1 * creep,
        lookZ: 0,
        rollZ: -0.01 * creep,
        fov: 41 - 1.5 * creep,
        shakeMag: 0,
      };
    }

    case 'vent-crawl': {
      const glide = easeInOutCubic(progress);
      const entryWhip = easeOutCubic(Math.min(1, localTime / 0.32));
      return {
        sceneId: scene.id,
        posX: -0.32 * (1 - entryWhip) - 0.28 + 0.56 * glide,
        posY: 0.04 + 0.08 * Math.sin(progress * Math.PI),
        posZ: 6.35 - 0.42 * glide,
        lookX: 0.06 * (glide - 0.5),
        lookY: 0.04,
        lookZ: 0,
        rollZ: -0.014 + 0.028 * glide,
        fov: 41.5,
        shakeMag: 0,
      };
    }

    case 'pipe-climb': {
      const climb = evaluatePipeClimbState(t);
      return {
        sceneId: scene.id,
        posX: Math.sin(localTime * 2.1) * 0.08,
        posY: 0.04 + climb.progress * 0.16,
        posZ: 6.55 - climb.progress * 0.52,
        lookX: 0,
        lookY: 0.06 + climb.progress * 0.12,
        lookZ: 0,
        rollZ: Math.sin(localTime * 3.0) * 0.01,
        fov: 42,
        shakeMag: 0,
      };
    }

    case 'rooftop-raincoats': {
      const roof = evaluateRooftopState(t);
      const burstUp = easeOutCubic(Math.min(1, localTime / 0.36));
      if (roof.whipDown > 0) {
        const s = roof.whipDown;
        return {
          sceneId: scene.id,
          posX: 0.06 * s,
          posY: 0.08 - s * 1.15,
          posZ: 6.2 - s * 0.85,
          lookX: 0,
          lookY: -s * 1.35,
          lookZ: 0,
          rollZ: -0.03 * s,
          fov: 42 + 4.5 * s,
          shakeMag: 0,
        };
      }
      return {
        sceneId: scene.id,
        posX: -0.18 + 0.36 * progress,
        posY: -0.28 * (1 - burstUp) + 0.08,
        posZ: 6.55 - 0.35 * progress,
        lookX: 0.02,
        lookY: 0.04,
        lookZ: 0,
        rollZ: -0.008 + 0.016 * progress,
        fov: 42,
        shakeMag: 0,
      };
    }

    case 'bay-route-map': {
      const bay = evaluateBayRouteMapState(t);
      if (bay.phase === 'vintage-map') {
        // Locked clean perpendicular framing over map_bay.png so 2D overlay route coordinates stay 100% aligned
        return {
          sceneId: scene.id,
          posX: 0,
          posY: 0,
          posZ: 6.45,
          lookX: 0,
          lookY: 0,
          lookZ: 0,
          rollZ: 0,
          fov: 42,
          shakeMag: 0,
        };
      }
      const sway = Math.sin(localTime * 2.2) * 0.14;
      const heave = Math.cos(localTime * 2.8) * 0.06;
      return {
        sceneId: scene.id,
        posX: sway,
        posY: 0.02 + heave,
        posZ: 6.45 - 0.25 * Math.min(1, localTime / 2.5),
        lookX: sway * 0.2,
        lookY: -0.04,
        lookZ: 0,
        rollZ: Math.sin(localTime * 2.0) * 0.018,
        fov: 42,
        shakeMag: 0,
      };
    }

    case 'unsolved-finale': {
      const finale = evaluateFinaleState(t);
      if (finale.phase === 'empty-bay') {
        const subP = Math.min(1, localTime / 1.2);
        return {
          sceneId: scene.id,
          posX: -0.14 + 0.28 * subP,
          posY: 0.04,
          posZ: 6.45 - 0.38 * subP,
          lookX: 0,
          lookY: 0.02,
          lookZ: 0,
          rollZ: 0.01 * Math.sin(localTime * 2.4),
          fov: 42,
          shakeMag: 0,
        };
      }
      const afterCut = Math.max(0, localTime - 1.2);
      const stampShake =
        finale.stampVisible && finale.stampAge < 0.3
          ? Math.exp(-finale.stampAge * 13) * 0.13
          : 0;
      const shakeX = stampShake * Math.sin(t * 95);
      const shakeY = stampShake * Math.cos(t * 112);
      const zoom = easeOutCubic(Math.min(1, afterCut / 0.85));
      const loopWhip = finale.loopWhipProgress;

      return {
        sceneId: scene.id,
        posX: shakeX - loopWhip * 0.22,
        posY: 0.04 + 0.06 * zoom + shakeY,
        posZ: 6.4 - 0.45 * zoom - loopWhip * 1.15,
        lookX: loopWhip * 0.08,
        lookY: 0.05,
        lookZ: 0,
        rollZ: 0.008 * zoom + stampShake * 0.12 - loopWhip * 0.03,
        fov: 41 + loopWhip * 6.5,
        shakeMag: stampShake,
      };
    }
  }
}

/**
 * Maps uploaded filenames to any of the 15 asset slots or voiceover audio.
 * Supports names like "bg_cell.png", "bg_pipes.png", "bg_rooftop.png", "bg_bay.png", "map_bay.png",
 * "1b_spoon.png", "4b_raft.png", "guard.png", "climber.png", "0.png".."5.png", and "voice.mp3".
 */
export function parseAssetTargetFromFilename(
  filename: string,
): { kind: 'asset'; slot: AssetSlotId } | { kind: 'audio' } | null {
  const clean = filename.trim().toLowerCase();
  const isImage = /\.(png|jpe?g|webp|gif|avif)$/.test(clean);
  const isAudio = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/.test(clean);

  if (isAudio || (clean.includes('voice') && !isImage)) {
    return { kind: 'audio' };
  }
  if (!isImage) return null;

  // Match named backgrounds & multi-char sprites first before single-digit 0-5 fallback
  if (clean.includes('bg_cell') || clean.includes('cell_bg')) {
    return { kind: 'asset', slot: 'bg_cell' };
  }
  if (clean.includes('bg_pipes') || clean.includes('pipes_bg')) {
    return { kind: 'asset', slot: 'bg_pipes' };
  }
  if (clean.includes('bg_rooftop') || clean.includes('rooftop')) {
    return { kind: 'asset', slot: 'bg_rooftop' };
  }
  if (clean.includes('map_bay') || clean.includes('bay_map')) {
    return { kind: 'asset', slot: 'map_bay' };
  }
  if (clean.includes('bg_bay')) {
    return { kind: 'asset', slot: 'bg_bay' };
  }
  if (clean.includes('1b_spoon') || clean.includes('1b')) {
    return { kind: 'asset', slot: '1b_spoon' };
  }
  if (clean.includes('4b_raft') || clean.includes('4b')) {
    return { kind: 'asset', slot: '4b_raft' };
  }
  if (clean.includes('guard')) {
    return { kind: 'asset', slot: 'guard' };
  }
  if (clean.includes('climber')) {
    return { kind: 'asset', slot: 'climber' };
  }

  const digitMatch = clean.match(/(?:^|[^0-9a-z])([0-5])(?:[^0-9a-z]|$)/);
  if (digitMatch) {
    return { kind: 'asset', slot: digitMatch[1] as SpriteCharacterId };
  }
  const leadingDigit = clean.match(/^([0-5])(?:[_.-]|$)/);
  if (leadingDigit) {
    return { kind: 'asset', slot: leadingDigit[1] as SpriteCharacterId };
  }

  return null;
}
