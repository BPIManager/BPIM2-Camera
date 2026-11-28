import type { SyncTarget } from "@/types/bpi";
import type { ResultRecord, ChartRef } from "@/types/domain";
import type { OcrTrace, OcrBenchmarkResult, OcrBackend } from "@/types/recognition";
import type { ResultTab } from "@/types/result";
import type { SongMaster } from "@/types/songs";
import type { GuideLayout } from "@/types/vision";
import type { DBSchema, IDBPDatabase } from "idb";

export type PlaySide = "1P" | "2P";

export interface Settings {
  /** キャリブレーションした撮影枠（1P/2P どちら側かも、この位置が表す）。未設定なら既定値を使う */
  layout: GuideLayout | null;
  /** 枠の基準にした写真の縦横比（幅 / 高さ）。枠はこの写真に対する割合。layout が null なら null */
  layoutAspect: number | null;
  autoCapture: boolean;
  /** 撮影に使うカメラの deviceId。未選択（null）なら背面カメラ */
  cameraId: string | null;
  /** デバッグモード。オンなら、設定画面の下で OCR の読み取り結果（JSON）を確認できる */
  debugMode: boolean;
  saveToCameraRoll: boolean;
  /** BPIM2 にスコアを保存する先の既定（最新バージョン / INFINITAS）。結果画面で、1 件ごとに変えられる */
  syncTarget: SyncTarget;
  /** 結果画面を開いたときのタブ。beat-seeker を選んでいても、連携していなければ BPI を開く */
  resultTab: ResultTab;
  shareImage: "photo" | "card";
  shareTemplate: string;
  statsConsent: boolean | null;
  statsIncludeImage: boolean;
  deviceId: string;
  onboarded: boolean;
  /** 利用規約・プライバシーポリシーに同意した時刻（ms）。未同意は null */
  termsAcceptedAt: number | null;
  /** セットアップウィザードの現在位置。途中で閉じても続きから再開する */
  onboardStep: number;
  /** 読み取りの処理（GPU / CPU）。未設定（ベンチマーク前）なら、WebGPU が使えれば GPU */
  ocrBackend: OcrBackend | null;
  /** 最後に行ったベンチマークの結果 */
  ocrBenchmark: OcrBenchmarkResult | null;
  /** プレーサイド。auto は、枠の配置（スコア欄の枠が左右どちらか）から推定する */
  playSide: PlaySide | "auto";
  /** プレーサイドを選んだ（セットアップ・設定・起動時の確認のどれか）。選んでいなければ、起動時に 1 回だけ確かめる */
  playSideChosen: boolean;
}

/** 読み取り精度の改善に使う学習サンプル。ユーザーが確認・修正した最終値が正解ラベル */
export interface TrainingSample {
  id: string;
  createdAt: number;
  playSide: "1P" | "2P";
  /** ユーザーが確定した譜面（正解ラベル）。まだ確定していない（読み取っただけの）サンプルは null */
  chart: ChartRef | null;
  /** ユーザーが確定した EX スコア（正解ラベル）。まだ確定していなければ null */
  exScore: number | null;
  /** ユーザーが結果を確定したか。読み取りが終わった時点で貯めたものは false。古いサンプルにはない（確定済みとみなす） */
  confirmed?: boolean;
  /** 内容を変えるたびに増やす番号。送信中に確定された場合に、送信済みの印を誤って付けないため */
  rev?: number;
  /** 確認操作なし（自動確定のまま）で保存したか */
  autoConfirmed: boolean;
  /** 手で直した項目（song / exScore）。直す前の読み取りが誤りだった印 */
  correctedFields: string[];
  scoreCrop: Blob;
  titleCrop: Blob;
  /** 判定表の切り出し（PG/GR の学習に使う）。古いサンプルにはない */
  judgeCrop?: Blob;
  /** パネルの中のほかの欄の切り出し（使用オプション・FAST/SLOW・ミスカウントの読み取りの学習に使う）。写っていなければない */
  extraCrops?: { useOption?: Blob; fastSlow?: Blob; missCount?: Blob };
  /** 撮影した写真の全体（縮小し、EXIF を落とした JPEG）。FAST/SLOW などの学習に使う。古いサンプルにはない */
  fullImage?: Blob;
  /** 写真の全体を送り終えたか。大きいので、送れたら端末からは消し（fullImage をなくし）、この印だけ残す */
  fullImageUploaded?: boolean;
  /** ユーザーが確定した、使用オプション・ミスカウント・FAST・SLOW（正解ラベル。分からなければ null） */
  useOption?: string | null;
  missCount?: number | null;
  fast?: number | null;
  slow?: number | null;
  /** サーバーへ送り終えた時刻（ms）。未送信は undefined */
  uploadedAt?: number;
  /** 送信済みのとき、画像も送ったか。画像なし（labels だけ）で送ったあとに、設定で画像を含めるようにしたら、送り直す */
  uploadedWithImage?: boolean;
  /** OCR の読み取りの記録（読んだ文字と確度・確定した結果）。古いサンプルにはない */
  ocr?: OcrTrace;
}

/** IndexedDB のスキーマ（ストア名とその中身） */
export interface CameraDB extends DBSchema {
  history: { key: string; value: ResultRecord; indexes: { "by-date": number } };
  /** 元画像（履歴と同じ id）。統計送信のキュー用に別ストアにする */
  images: { key: string; value: Blob };
  /** OCR 結果の曲名 → 曲 ID。ユーザー修正を次回の照合に使う */
  aliases: { key: string; value: { text: string; songId: number } };
  meta: { key: string; value: unknown };
  master: { key: string; value: SongMaster };
  samples: { key: string; value: TrainingSample; indexes: { "by-date": number } };
}

export type CameraDb = IDBPDatabase<CameraDB>;
