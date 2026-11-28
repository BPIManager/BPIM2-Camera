import type { GUIDE_KEYS } from "@/lib/vision/guides";
import type { OcrLine } from "@/types/recognition";
import type { PlaySide } from "@/types/storage";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Gray {
  width: number;
  height: number;
  data: Uint8Array;
}

export type Corner = "nw" | "ne" | "sw" | "se";

/** 0〜1 に正規化した矩形（カメラ表示領域に対する割合） */
export interface NormRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 撮影枠。それぞれ、画面のこの部分を枠に重ねて撮ってもらう */
export type GuideLayout = Record<GuideKey, NormRect>;

/** 保存されたキャリブレーション結果（旧版の 1P/2P 別の保存値。移行にだけ使う） */
export type CustomGuides = Partial<Record<PlaySide, Partial<GuideLayout>>>;

export type GuideRects = Record<GuideKey, Rect>;

/** 読みたい欄 */
export type PanelRegion = "useOption" | "fastSlow" | "missCount" | "clearType" | "clearTypeWide";

/** OCR の 1 行（位置は画素） */
export interface ScanLine {
  text: string;
  confidence: number;
  box: { x: number; y: number; width: number; height: number };
}

export type AnchorKind =
  | "best"
  | "current"
  | "clearType"
  | "djLevel"
  | "scoreLabel"
  | "missCount"
  | "great1"
  | "great2"
  | "good"
  | "bad"
  | "poor"
  | "difficulty"
  | "notes"
  | "songTitle";

export interface Anchor {
  kind: AnchorKind;
  x: number;
  y: number;
}

/** 相似変換（拡大 s・回転 θ・移動 t）。q = s R(θ) p + t */
export interface Similarity {
  s: number;
  cos: number;
  sin: number;
  tx: number;
  ty: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface CanonicalLayout {
  /** 基準の写真での、手がかりの文字の位置（画素） */
  anchors: Partial<Record<AnchorKind, Point>>;
  /** 基準の写真での、枠（画素） */
  frames: Record<GuideKey, { x: number; y: number; width: number; height: number }>;
}

export interface FrameFit {
  layout: GuideLayout;
  /** 当てはめに使った手がかりの数 */
  used: number;
  transform: Similarity;
}

export interface RegionReads {
  score: readonly OcrLine[];
  title: readonly OcrLine[];
  judge: readonly OcrLine[];
}

export interface Plausibility {
  score: boolean;
  title: boolean;
  judge: boolean;
  /** 3 つとも、それらしい */
  all: boolean;
}

export interface GateResult {
  /** いま、枠に画面が合っていて（静止して）、撮影を待っているところ */
  detected: boolean;
  /** 撮影してよい */
  trigger: boolean;
}

export interface Tilt {
  /** 時計回りに回せば文字の行が水平になる角度（度）。0 なら補正不要 */
  angle: number;
  /** 補正の確からしさ。水平（0 度）のときの行の締まりに対する、最良の角度の比（1 に近いほど、傾いていても差がない） */
  gain: number;
}

export type GuideKey = (typeof GUIDE_KEYS)[number];

export interface StabilityOptions {
  /** 連続何フレーム静止していたら撮影可とするか */
  requiredFrames: number;
  maxDiff: number;
  minSharpness: number;
}
