export type SpriteSlotId = 0 | 1 | 2 | 3 | 4 | 5;

export interface SpriteAssetSlot {
  id: SpriteSlotId;
  fileName: string;
  role: string;
  sceneUsage: string;
  defaultUrl: string;
  currentUrl: string | null;
  sourceLabel: string;
  isCustom: boolean;
  isFallback: boolean;
  width: number;
  height: number;
}

export interface VoiceoverAsset {
  url: string | null;
  fileName: string | null;
  duration: number | null;
  volume: number;
  muted: boolean;
  offsetSeconds: number;
}

export type SceneId =
  | 'hook'
  | 'bed-trick'
  | 'decoy-reveal'
  | 'vent-crawl'
  | 'ocean-raft'
  | 'unsolved-mystery';

export interface SceneBeat {
  index: number;
  id: SceneId;
  title: string;
  shortLabel: string;
  start: number;
  end: number;
  primarySprites: SpriteSlotId[];
  directorNote: string;
  accentHex: string;
}

export interface CaptionSegment {
  text: string;
  highlight?: boolean;
}

export interface CaptionCue {
  id: string;
  start: number;
  end: number;
  segments: CaptionSegment[];
}

export interface GuideSettings {
  showSafeZones: boolean;
  showIgCrop: boolean;
  showMobileUi: boolean;
  showCaptions: boolean;
  autoCutoutBg: boolean;
}

export interface ExportProgress {
  active: boolean;
  progress: number; // 0..1
  currentTime: number;
  totalDuration: number;
  statusText: string;
  mimeType: string;
  error: string | null;
}
