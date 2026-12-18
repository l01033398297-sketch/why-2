export type BackgroundAssetId =
  | 'bg_cell'
  | 'bg_pipes'
  | 'bg_rooftop'
  | 'bg_bay'
  | 'map_bay';

export type SpriteCharacterId =
  | '0'
  | '1'
  | '1b_spoon'
  | '2'
  | '3'
  | '4'
  | '4b_raft'
  | '5'
  | 'guard'
  | 'climber';

export type AssetSlotId = BackgroundAssetId | SpriteCharacterId;
export type AssetKind = 'background' | 'sprite';

export interface StudioAssetSlot {
  id: AssetSlotId;
  kind: AssetKind;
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
  | 'hook-excavation'
  | 'guard-patrol'
  | 'decoy-callouts'
  | 'vent-crawl'
  | 'pipe-climb'
  | 'rooftop-raincoats'
  | 'bay-route-map'
  | 'unsolved-finale';

export interface SceneBeat {
  index: number;
  id: SceneId;
  title: string;
  shortLabel: string;
  start: number;
  end: number;
  primaryAssets: AssetSlotId[];
  directorNote: string;
  accentHex: string;
}

export interface CaptionSegment {
  text: string;
  highlight?: boolean;
  alert?: boolean;
}

export interface CaptionCue {
  id: string;
  start: number;
  end: number;
  segments: CaptionSegment[];
}

export type ExportFps = 30 | 60;

export interface GuideSettings {
  showSafeZones: boolean;
  showIgCrop: boolean;
  showMobileUi: boolean;
  showCaptions: boolean;
  autoCutoutBg: boolean;
  atmosphericGrade: boolean;
  moodBlend: number; // 0..100, default 40
}

export interface ExportProgress {
  active: boolean;
  progress: number; // 0..1
  currentTime: number;
  totalDuration: number;
  statusText: string;
  mimeType: string;
  fps: ExportFps;
  error: string | null;
}
