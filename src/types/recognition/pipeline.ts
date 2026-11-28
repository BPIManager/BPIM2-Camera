import type { OcrLine, OcrEngine } from "./engine";
import type { JudgeCounts, PlayStyle, Difficulty, RawResult, ChartRef } from "@/types/domain";
import type { MatchCandidate } from "@/types/songs";
import type { GuideKey } from "@/types/vision";

export interface ChartHints {
  playStyle: PlayStyle;
  difficulty: Difficulty | null;
  level: number | null;
  notes: number | null;
}

/** 読み取りの途中でわかった、曲の確定状況（画面の進行表示用） */
export type SongProgress = { kind: "resolved"; title: string } | { kind: "unresolved" };

/** OCR の読み取りの記録。読んだ文字と確度（括弧内）、確定した結果。精度の改善と、デバッグ表示に使う */
export interface OcrTrace {
  title: string[];
  score: string[][];
  judge: string[];
  /** 認識の結果（曲名・譜面・EX など）。読めなければ null */
  result: unknown;
  ms: number;
  /** 読み取りの各段階。どの段階で曲・EX が確定したか（`resolvedAt`）と、段階ごとの経過を残す */
  steps: OcrStep[];
  resolvedAt: { song: string | null; ex: string | null };
}

/** 読み取りの 1 段階（1 回の OCR）。この段階が終わった時点の状態 */
export interface OcrStep {
  /** 段階の名前（例: title:gray1200・title:deskew:raw900・score:cyanFill700・judge:1200） */
  step: string;
  /** この段階で読んだ行の数（行は title・score・judge の配列に、読んだ順に並ぶ） */
  lines: number;
  /** この段階が終わった時点の経過時間（ms） */
  ms: number;
  /** この時点で曲が確定していたら、その曲名 */
  song: string | null;
  /** この時点で EX が確定していたら、その値 */
  ex: number | null;
}

export interface RecognizeInput {
  /** 撮影・取り込んだ全体画像（履歴・シェア用） */
  full: ImageBitmap;
  /** ガイド枠で切り出したスコア部・曲名帯・判定表（撮影も取り込みも、枠で切り出して渡す） */
  regions?: Record<GuideKey, ImageBitmap>;
  /** いま何をしているか（画面の進行表示用）。段階が変わるたびに呼ばれる */
  onStage?: (label: string) => void;
  /** 曲が確定したとき・曲名の読み取りを尽くしても確定できなかったときに呼ばれる。あとで確定したら、もう一度呼ばれる */
  onSong?: (song: SongProgress) => void;
  /** 読み取りが終わったとき、その記録を渡す（結果の確定・修正のあと、学習サンプルに添えるため） */
  onTrace?: (trace: OcrTrace) => void;
  /** 中止の合図。段階の切れ目（OCR の 1 回が終わるごと）で確かめ、中止されていれば打ち切る */
  signal?: AbortSignal;
}

/**
 * 画面から値を読む。実装は Worker 内（OffscreenCanvas）で動かす。
 * 何も読めなければ null。
 */
export interface Recognizer {
  recognize(input: RecognizeInput): Promise<RawResult | null>;
}

export type ResolveIssue =
  | "song-ambiguous"
  | "song-not-found"
  | "ex-missing"
  | "ex-out-of-range"
  | "ex-mismatch"
  | "judge-total-mismatch";

export interface Resolution {
  chart: ChartRef | null;
  candidates: MatchCandidate[];
  exScore: number | null;
  /** EX 未確定のときの候補（確度順）。1 タップ選択に使い、手入力はその後 */
  exCandidates: number[];
  issues: ResolveIssue[];
  /** 確認操作なしで確定してよい（検算一致＋曲が一意） */
  autoConfirm: boolean;
}

/** 判定表の枠で読めた数字 1 つ（確度は 0〜100。同じ数字が複数回読めたときは最大） */
export interface JudgeRead {
  n: number;
  conf: number;
}

export interface PaddleReadings {
  /** 曲名・譜面の枠の行 */
  title: readonly OcrLine[];
  /** スコア欄の読み。前処理ごとに 1 件 */
  score: readonly (readonly OcrLine[])[];
  /** score の各読みの前処理の種類。色で抜き出した読み（color）と元の画像の読み（raw）は、別の読みとして数える */
  scoreGroups?: readonly ("color" | "raw")[];
  /** 判定表の読み。拡大率を変えた読みが複数あってよい */
  judge?: readonly (readonly OcrLine[])[];
}

export interface PaddleRecognizerOptions {
  /** スコア欄・判定表を読む順（PASSES の名前）。既定は DEFAULT_PLAN */
  plan?: readonly string[];
  /** false なら、画像を PNG に符号化して渡す（既定は画素のまま渡し、符号化・復号を省く） */
  pixels?: boolean;
  /**
   * スコア欄・判定表を読むエンジン（曲名とは別の Worker）。あれば、曲名を読んでいる間にスコア欄・判定表を読み進める。
   * 実機（Android 6 コア）では、同じ種類の読みを 2 つに振り分けるより、曲名と、スコア欄・判定表で分けるほうが速い（同時に読むと 1 回ずつが遅くなるため）。
   */
  passEngine?: OcrEngine;
  /**
   * スコア欄・判定表の読みを、いくつ先まで頼んでおくか。先読みした読みは plan の順に使い、EX が確定した時点で残りは捨てるので、
   * 結果は先読みしないときと同じになる。既定は 0（先読みしない）
   */
  ahead?: number;
  /**
   * 傾き補正のときの、傾きの求め方。title は曲名の枠から求めた傾きを使う（3 か所は同じ写真で共通。文字の行が多く、数字 1 行のスコア欄より推定しやすい）。self はそれぞれの枠から求める。
   * auto（既定）は、曲名の枠の傾きが小さければ（補正しない大きさなら）それぞれの枠から求める。
   */
  tiltSource?: "title" | "self" | "auto";
}

/** スコア欄の読みから作った候補。派生（余計な桁を落としたもの）は、読みそのものより確度を割り引いて扱う */
export interface ScoreCandidate {
  value: string;
  derived: boolean;
}

export interface ScoreVote {
  /** 2 回以上の読み取りで一致し、範囲内の値。なければ null */
  value: number | null;
  /** 確度順の候補（最大 3 件） */
  candidates: number[];
}

export interface JudgeSolution {
  judge: Omit<JudgeCounts, "fast" | "slow">;
  exScore: number;
  /** EX が OCR のトークンにも現れた（独立した 2 つの根拠が一致した） */
  crossChecked: boolean;
}
