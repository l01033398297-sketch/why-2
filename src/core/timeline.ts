import type { CaptionCue, SceneBeat, SceneId, SpriteSlotId } from '../types/studio';

export const TOTAL_DURATION = 28.5;
export const TARGET_FPS = 60;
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
    sceneUsage: 'Finale Cut & Card',
    defaultUrl: '/assets/aistudio/0_2bf7656b.jpg',
  },
  {
    id: 1,
    fileName: '1.png',
    role: 'Chipping stone wall with spoon',
    sceneUsage: 'Scene 1 · The Hook',
    defaultUrl: '/assets/aistudio/1_dec804a5.png',
  },
  {
    id: 2,
    fileName: '2.png',
    role: 'Decoy dummy head with lantern',
    sceneUsage: 'Scenes 2–3 · Bed Trick',
    defaultUrl: '/assets/aistudio/2_9a75cd32.png',
  },
  {
    id: 3,
    fileName: '3.png',
    role: 'Squeezing through wall vent hole',
    sceneUsage: 'Scene 4 · Vent Crawl',
    defaultUrl: '/assets/aistudio/3_71c738e4.png',
  },
  {
    id: 4,
    fileName: '4.png',
    role: 'Three inmates on raincoat raft',
    sceneUsage: 'Scene 5 · Ocean Escape',
    defaultUrl: '/assets/aistudio/4_ad2bf492.png',
  },
  {
    id: 5,
    fileName: '5.png',
    role: 'Lookout with wooden spyglass',
    sceneUsage: 'Scene 6 · Unsolved',
    defaultUrl: '/assets/aistudio/5_e2a31be3.png',
  },
];

export const SCENE_BEATS: SceneBeat[] = [
  {
    index: 1,
    id: 'hook',
    title: 'The Hook',
    shortLabel: '01 Hook',
    start: 0.0,
    end: 3.5,
    primarySprites: [1],
    directorNote: 'Camera zooms forward with rhythmic spoon-strike shakes and bursting 3D stone dust.',
    accentHex: '#F59E0B',
  },
  {
    index: 2,
    id: 'bed-trick',
    title: 'The Bed Trick',
    shortLabel: '02 Bed Trick',
    start: 3.5,
    end: 7.5,
    primarySprites: [2],
    directorNote: 'Camera slides onto the cell cot as a guard flashlight SpotLight sweeps left to right.',
    accentHex: '#38BDF8',
  },
  {
    index: 3,
    id: 'decoy-reveal',
    title: 'Decoy Reveal',
    shortLabel: '03 Decoy',
    start: 7.5,
    end: 12.0,
    primarySprites: [2],
    directorNote: 'Slow dramatic zoom into the papier-mâché dummy head under warm flickering lantern glow.',
    accentHex: '#FB923C',
  },
  {
    index: 4,
    id: 'vent-crawl',
    title: 'Wall Vent Crawl',
    shortLabel: '04 Vent',
    start: 12.0,
    end: 17.0,
    primarySprites: [3],
    directorNote: 'Smooth cut to the jagged stone tunnel with layered parallax pan and perspective rotation.',
    accentHex: '#A78BFA',
  },
  {
    index: 5,
    id: 'ocean-raft',
    title: 'Ocean Raft Escape',
    shortLabel: '05 Raft',
    start: 17.0,
    end: 23.0,
    primarySprites: [4],
    directorNote: 'Stitched raincoat raft rocks on animated 3D waves amid sea fog and a sweeping lighthouse beam.',
    accentHex: '#2DD4BF',
  },
  {
    index: 6,
    id: 'unsolved-mystery',
    title: 'Unsolved Mystery',
    shortLabel: '06 Unsolved',
    start: 23.0,
    end: 28.5,
    primarySprites: [5, 0],
    directorNote: 'Dynamic cut from spyglass lookout to smirking inmate, freezing searchlight with UNSOLVED stamp.',
    accentHex: '#EF4444',
  },
];

export const DEFAULT_CAPTION_CUES: CaptionCue[] = [
  {
    id: 'c1',
    start: 0.1,
    end: 1.8,
    segments: [
      { text: 'IN 1962, THREE MEN BROKE OUT OF ' },
      { text: 'ALCATRAZ', highlight: true },
    ],
  },
  {
    id: 'c2',
    start: 1.8,
    end: 3.5,
    segments: [
      { text: 'USING NOTHING BUT A ' },
      { text: 'STOLEN SPOON', highlight: true },
    ],
  },
  {
    id: 'c3',
    start: 3.6,
    end: 5.7,
    segments: [
      { text: 'EVERY NIGHT, GUARDS CHECKED THE CELLS...' },
    ],
  },
  {
    id: 'c4',
    start: 5.7,
    end: 7.5,
    segments: [
      { text: 'AND SAW THEM ' },
      { text: 'FAST ASLEEP', highlight: true },
    ],
  },
  {
    id: 'c5',
    start: 7.6,
    end: 9.8,
    segments: [
      { text: 'EXCEPT THEY WERE ' },
      { text: 'FAKE HEADS', highlight: true },
    ],
  },
  {
    id: 'c6',
    start: 9.8,
    end: 12.0,
    segments: [
      { text: 'MADE OF SOAP, PAINT, AND ' },
      { text: 'REAL HAIR', highlight: true },
    ],
  },
  {
    id: 'c7',
    start: 12.1,
    end: 14.6,
    segments: [
      { text: 'THEY CRAWLED THROUGH A ' },
      { text: 'CHIPPED AIR VENT', highlight: true },
    ],
  },
  {
    id: 'c8',
    start: 14.6,
    end: 17.0,
    segments: [
      { text: 'STRAIGHT ONTO THE PRISON ROOF' },
    ],
  },
  {
    id: 'c9',
    start: 17.1,
    end: 20.0,
    segments: [
      { text: 'STITCHING ' },
      { text: '50 RAINCOATS', highlight: true },
      { text: ' INTO A RAFT' },
    ],
  },
  {
    id: 'c10',
    start: 20.0,
    end: 23.0,
    segments: [
      { text: 'THEY VANISHED INTO THE ' },
      { text: 'FREEZING BAY', highlight: true },
    ],
  },
  {
    id: 'c11',
    start: 23.1,
    end: 25.5,
    segments: [
      { text: 'NO BODIES WERE EVER FOUND...' },
    ],
  },
  {
    id: 'c12',
    start: 25.5,
    end: 28.4,
    segments: [
      { text: 'THE CASE REMAINS ' },
      { text: 'UNSOLVED', highlight: true },
    ],
  },
];

export const SPOON_STRIKE_TIMES = [0.42, 1.05, 1.68, 2.28, 2.86];

export function clampTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(TOTAL_DURATION, t));
}

export function formatTimecode(seconds: number, fps = TARGET_FPS): string {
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

/**
 * Returns a decaying 0..1 strike impulse right after each rhythmic spoon hit in Scene 1.
 */
export function evaluateSpoonStrikeImpulse(seconds: number): number {
  if (seconds < 0 || seconds > 3.5) return 0;
  let impulse = 0;
  for (const hitTime of SPOON_STRIKE_TIMES) {
    const dt = seconds - hitTime;
    if (dt >= 0 && dt < 0.34) {
      const val = Math.exp(-dt * 12.5);
      if (val > impulse) impulse = val;
    }
  }
  return impulse;
}

export interface FinaleVisualState {
  activeSprite: 5 | 0;
  flashIntensity: number;
  searchlightFrozen: boolean;
  stampVisible: boolean;
  stampAge: number;
  stampScale: number;
  vignetteStrength: number;
}

export function evaluateFinaleState(seconds: number): FinaleVisualState {
  const t = clampTime(seconds);
  if (t < 23.0) {
    return {
      activeSprite: 5,
      flashIntensity: 0,
      searchlightFrozen: false,
      stampVisible: false,
      stampAge: 0,
      stampScale: 1,
      vignetteStrength: 0.48,
    };
  }
  const local = t - 23.0; // 0..5.5s
  // Quick dynamic cut from 5.png (spyglass) to 0.png (smirking character) at 25.15s
  const cutTime = 2.15;
  const activeSprite: 5 | 0 = local < cutTime ? 5 : 0;
  const cutDist = Math.abs(local - cutTime);
  const flashIntensity = cutDist < 0.14 ? (1 - cutDist / 0.14) * 0.65 : 0;

  // Searchlight freezes at 25.55s right before stamp slam at 25.75s
  const searchlightFrozen = local >= 2.55;
  const stampStart = 2.75; // 25.75s absolute
  const stampVisible = local >= stampStart;
  const stampAge = Math.max(0, local - stampStart);
  // Crisp slam-in curve: starts large (2.15x), settles to 1.0x with subtle recoil
  const stampScale = stampVisible
    ? stampAge < 0.18
      ? 2.15 - (stampAge / 0.18) * 1.22
      : stampAge < 0.32
        ? 0.93 + ((stampAge - 0.18) / 0.14) * 0.07
        : 1.0
    : 2.15;

  const vignetteStrength = 0.54 + Math.min(0.32, (local / 5.5) * 0.32);

  return {
    activeSprite,
    flashIntensity,
    searchlightFrozen,
    stampVisible,
    stampAge,
    stampScale,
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

function easeInOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Deterministic 2.5D camera choreography for every moment in the 0.0s - 28.5s timeline.
 */
export function evaluateCameraRig(seconds: number): CameraRigPose {
  const t = clampTime(seconds);
  const { scene, localTime, progress } = getSceneAtTime(t);

  switch (scene.id) {
    case 'hook': {
      const strike = evaluateSpoonStrikeImpulse(t);
      const zoom = easeInOutCubic(progress);
      const shakeX = strike * Math.sin(t * 78) * 0.12;
      const shakeY = strike * Math.cos(t * 92) * 0.1;
      const shakeRoll = strike * Math.sin(t * 64) * 0.025;
      return {
        sceneId: scene.id,
        posX: 0.15 * zoom + shakeX,
        posY: 0.12 + 0.18 * zoom + shakeY,
        posZ: 7.4 - 1.55 * zoom - strike * 0.16,
        lookX: 0.25 * zoom,
        lookY: 0.1 + 0.15 * zoom,
        lookZ: 0,
        rollZ: -0.015 + 0.025 * zoom + shakeRoll,
        fov: 42 - 3 * zoom,
        shakeMag: strike,
      };
    }

    case 'bed-trick': {
      // Camera slides smoothly from left to center onto sleeping bed
      const slide = easeOutCubic(Math.min(1, localTime / 1.4));
      const drift = Math.sin(progress * Math.PI) * 0.18;
      return {
        sceneId: scene.id,
        posX: -1.35 * (1 - slide) + drift,
        posY: 0.28 - 0.1 * progress,
        posZ: 7.5 - 0.55 * progress,
        lookX: -0.35 * (1 - slide),
        lookY: -0.08,
        lookZ: 0,
        rollZ: 0.015 * (1 - slide),
        fov: 42,
        shakeMag: 0,
      };
    }

    case 'decoy-reveal': {
      // Dramatic slow zoom directly into the dummy head in 2.png
      const zoom = easeInOutCubic(progress);
      return {
        sceneId: scene.id,
        posX: 0.04 * Math.sin(progress * Math.PI),
        posY: 0.18 + 0.24 * zoom,
        posZ: 6.95 - 2.35 * zoom,
        lookX: 0.02,
        lookY: -0.08 + 0.34 * zoom,
        lookZ: 0,
        rollZ: -0.018 * zoom,
        fov: 42 - 4 * zoom,
        shakeMag: 0,
      };
    }

    case 'vent-crawl': {
      // Parallax pan + perspective rotation around jagged vent hole
      const pan = easeInOutCubic(progress);
      return {
        sceneId: scene.id,
        posX: -0.95 + 1.85 * pan,
        posY: 0.05 + 0.28 * Math.sin(progress * Math.PI),
        posZ: 7.1 - 0.8 * pan,
        lookX: 0.18 * (pan - 0.5),
        lookY: 0.15,
        lookZ: 0,
        rollZ: -0.03 + 0.06 * pan,
        fov: 43,
        shakeMag: 0,
      };
    }

    case 'ocean-raft': {
      // Gentle nautical sway syncing with choppy waves
      const sway = Math.sin(localTime * 1.75) * 0.24;
      const heave = Math.cos(localTime * 2.2) * 0.14;
      const roll = Math.sin(localTime * 1.55 + 0.6) * 0.042;
      const push = easeInOutCubic(progress);
      return {
        sceneId: scene.id,
        posX: sway,
        posY: 0.22 + heave,
        posZ: 7.75 - 1.15 * push,
        lookX: sway * 0.25,
        lookY: -0.15 + heave * 0.3,
        lookZ: 0,
        rollZ: roll,
        fov: 44 - 2 * push,
        shakeMag: 0,
      };
    }

    case 'unsolved-mystery': {
      const finale = evaluateFinaleState(t);
      if (finale.activeSprite === 5) {
        const subP = Math.min(1, localTime / 2.15);
        return {
          sceneId: scene.id,
          posX: -0.35 + 0.65 * easeOutCubic(subP),
          posY: 0.3 + 0.15 * subP,
          posZ: 7.0 - 0.9 * subP,
          lookX: 0.1,
          lookY: 0.35,
          lookZ: 0,
          rollZ: -0.02 + 0.025 * subP,
          fov: 41,
          shakeMag: 0,
        };
      }
      // After quick cut to 0.png (smirking character)
      const afterCut = Math.max(0, localTime - 2.15);
      const stampShake =
        finale.stampVisible && finale.stampAge < 0.28
          ? Math.exp(-finale.stampAge * 14) * 0.16
          : 0;
      const shakeX = stampShake * Math.sin(t * 95);
      const shakeY = stampShake * Math.cos(t * 110);
      const zoom = easeOutCubic(Math.min(1, afterCut / 1.4));
      return {
        sceneId: scene.id,
        posX: shakeX,
        posY: 0.2 + 0.14 * zoom + shakeY,
        posZ: 6.7 - 0.85 * zoom,
        lookX: 0,
        lookY: 0.24,
        lookZ: 0,
        rollZ: 0.012 * zoom + stampShake * 0.15,
        fov: 40,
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
