import type { OcrEngine } from "./engine";
import type { Recognizer } from "./pipeline";

/** ベンチマークの結果。読み取り 1 回の時間（ms・中央値）。GPU が使えない端末では gpuMs は null */
export interface OcrBenchmarkResult {
  cpuMs: number;
  gpuMs: number | null;
  /** 速かったほう */
  best: OcrBackend;
  at: number;
}

export type BenchmarkProgress =
  | { phase: "prepare"; backend: OcrBackend }
  | { phase: "read"; backend: OcrBackend; run: number; runs: number }
  | { phase: "done"; result: OcrBenchmarkResult };

/** 読み取りの処理。gpu は WebGPU、cpu は WASM（マルチスレッド） */
export type OcrBackend = "gpu" | "cpu";

export interface OcrSetup {
  backend: OcrBackend;
  recognizer: Recognizer;
  /** 実機試験用: 同じ Worker・同じ設定のまま、スコア欄・判定表の段階の構成（PASSES の名前の並び）だけを変えた認識器 */
  withPlan(plan: readonly string[]): Recognizer;
  /** 曲名を読む Worker（取り込んだ画像の全体を読んで、枠の位置を推定するのにも使う） */
  engine: OcrEngine;
  /** モデルの読み込みを済ませておく。実際に使っている処理を返す（GPU を頼んでも、使えなければ CPU になる） */
  warmUp(): Promise<OcrBackend>;
  /** Worker を止めて、メモリを返す */
  dispose(): void;
}

export type BenchmarkState =
  | { status: "idle" }
  | { status: "running"; message: string }
  | { status: "done"; result: OcrBenchmarkResult }
  | { status: "error"; message: string };
