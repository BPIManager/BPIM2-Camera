import type { GuideKey, Rect, Size } from "@/types/vision";

export interface CameraOption {
  deviceId: string;
  label: string;
}

export type CameraState = "idle" | "starting" | "ready" | "denied" | "unsupported";

/** ズームの範囲。digital は、端末のカメラがズームに対応していないときの代用（映像を拡大して、中央を使う） */
export interface ZoomInfo {
  min: number;
  max: number;
  step: number;
  digital: boolean;
}

export interface Snapshot {
  image: Blob;
  regions?: Record<GuideKey, Blob>;
  /** 枠の位置（image の画素）。パネルの中のほかの欄（使用オプションなど）の位置を求めるのに使う */
  frames?: Record<GuideKey, Rect>;
}

/** 下見用の切り出し。判定表は広めの範囲（表示の座標）と、切り出した画像の大きさ */
export interface PreviewRegions {
  crops: Record<GuideKey, ImageData>;
  judge: { area: Rect; size: Size };
}
