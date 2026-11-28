import type { RawResult } from "@/types/domain";
import type { OcrTrace, Resolution } from "@/types/recognition";
import type { GuideKey, PanelRegion } from "@/types/vision";

/** 撮影・取り込み 1 回分の読み取り途中の状態 */
export interface Draft {
  id: string;
  image: Blob;
  source: "camera" | "import";
  /** ガイド枠で切り出したスコア部・曲名帯・判定表（撮影・取り込み）。学習サンプルの元 */
  regions?: Record<GuideKey, Blob>;
  /** パネルの中のほかの欄（使用オプション・FAST/SLOW・ミスカウント）の切り出し。写っていなければ無い。学習サンプルに添える */
  extraCrops?: Partial<Record<PanelRegion, Blob>>;
  /** OCR の読み取りの記録（カメラ撮影のみ）。学習サンプルに添えて送る */
  ocr?: OcrTrace;
  raw: RawResult | null;
  resolution: Resolution | null;
}

/** 結果画面の、上のタブ。BPI（チャート・履歴・ランキング）か、beat-seeker */
export type ResultTab = "bpi" | "beat-seeker";

export type CaptureSource = Draft["source"];
