import type { OcrBackend } from "./setup";

/** モデルの組。small は本読み、tiny は自動撮影の下見 */
export type ModelSet = "small" | "tiny";

export interface ModelFiles {
  detection: string;
  recognition: string;
  charactersDictionary: string;
}

/** 削除の判断に使う、いまの設定 */
export interface AssetContext {
  /** 使っている読み取りの処理 */
  backend: OcrBackend;
  autoCapture: boolean;
}

export interface AssetGroup {
  id: "runtime-gpu" | "runtime-cpu" | "model-small" | "model-tiny";
  label: string;
  description: string;
  /** このグループのファイル名（URL の最後の部分。取得先が違っても同じファイルとみなす） */
  files: readonly string[];
  needed: (ctx: AssetContext) => boolean;
}

/** 取得の進み具合。total は分からなければ 0 */
export interface AssetProgress {
  url: string;
  loaded: number;
  total: number;
  done: boolean;
}

/** キャッシュにあるファイル。legacy は以前の版のキャッシュのもの */
export interface CachedAsset {
  url: string;
  bytes: number;
  legacy: boolean;
}

/** 取得するものの 1 項目（画面に、名前と大きさを出す） */
export interface PrefetchItem {
  label: string;
  urls: string[];
  /** まだ取得していない分の大きさ（バイト。分からなければ目安） */
  bytes: number;
  /** すべて取得済み */
  cached: boolean;
}
