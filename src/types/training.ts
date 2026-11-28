import type { OcrTrace } from "@/types/recognition";

export interface TrainingLabel {
  id: string;
  createdAt: number;
  playSide: "1P" | "2P";
  /** 正解の EX スコア。数字の切り出しと分類器の学習に使う */
  exScore: number | null;
  digits: string | null;
  songId: number | null;
  title: string | null;
  level: number | null;
  difficulty: string | null;
  notes: number | null;
  /** ユーザーが確定したか。false のときは正解ラベルがなく、OCR の記録（ocr）だけがある */
  confirmed: boolean;
  autoConfirmed: boolean;
  correctedFields: string[];
  /** 画像を送らない設定のときは、画像の項目がない */
  scoreImage?: string;
  titleImage?: string;
  judgeImage?: string;
  /** パネルの中のほかの欄の切り出し（写っていて、画像を送る設定のときだけ） */
  useOptionImage?: string;
  fastSlowImage?: string;
  missCountImage?: string;
  /** 撮影した写真の全体（R2 へ送ったときだけ。zip には入れない） */
  fullImage?: string;
  /** ユーザーが確定した値（結果画面で入力・選択したもの）。分からなければ null */
  useOption: string | null;
  missCount: number | null;
  fast: number | null;
  slow: number | null;
  /** OCR が読んだ文字と確度・確定した結果（正解ラベルと突き合わせて、読み間違いを調べる） */
  ocr?: OcrTrace;
}

/** 正解ラベル。画像のパスは、zip や R2 のなかでの名前を呼び出し側が決める */
export type LabelImages = Pick<TrainingLabel, "scoreImage" | "titleImage" | "judgeImage" | "useOptionImage" | "fastSlowImage" | "missCountImage" | "fullImage">;

export interface UploadOptions {
  /** 署名付き URL を発行する Worker のエンドポイント（`/v1/upload-urls` までを含む） */
  endpoint: string;
  deviceId: string;
  /** 画像（スコア部・曲名帯・判定表）も送るか。false なら labels.json だけ送る */
  includeImage?: boolean;
  fetchImpl?: typeof fetch;
}

export interface FlushResult {
  uploaded: number;
  /** 送れず、次の機会に回したもの */
  failed: number;
}
