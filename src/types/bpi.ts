import type { ChartRef, BpiStatus } from "@/types/domain";

/** BPI 100〜0 の目盛りに必要な EX スコア */
export interface CurvePoint {
  bpi: number;
  score: number;
}

/** アリーナのランク帯ごとの平均 */
export interface ArenaAverage {
  avgExScore: number;
  rate?: number;
  count?: number;
  avgBpi?: number;
}

export interface BpiOutcome {
  status: BpiStatus;
  bpi: number | null;
  estimatedRank: number | null;
  /** 曲の BPI 曲線（チャート用）。API が返さない・算出できない曲は undefined か空 */
  curve?: CurvePoint[];
  arenaAverages?: Record<string, ArenaAverage>;
}

export interface Bpim2Profile {
  userName: string;
  profileImage: string | null;
  /** アリーナのランク（A1〜A5 など）。非公開・未設定は null */
  arenaRank: string | null;
}

/** チャートに重ねる参照線の選択肢。"none" 以外は、A1〜A5（アリーナ平均）か、ライバルの平均・トップ。自己歴代は、線ではなく、棒（ゴースト）で常に出す */
export type RefChoice = string;

export interface RefLine {
  label: string;
  score: number;
}

export interface RefContext {
  arenaAverages?: Record<string, ArenaAverage>;
  /** ライバル（自分を除く）のスコア。取得前・失敗は null */
  rivalScores: readonly number[] | null;
}

/**
 * BPIM2 にスコアを保存する先。最新バージョンと INFINITAS だけを選べる
 * （過去のバージョンへの保存は、記録の誤上書きにつながるので対象にしない）。
 */
export type SyncTarget = "latest" | "inf";

/** 自分のスコア履歴の 1 件 */
export interface HistoryEntry {
  exScore: number;
  bpi: number | null;
  lastPlayed: string | null;
  version: string | null;
  /** クリアランプ（"EX HARD CLEAR" など）。記録がなければ null */
  clearState: string | null;
  missCount: number | null;
  /** 使用オプション（"RANDOM" など）。未設定なら null */
  useOption: string | null;
}

/** 履歴 1 件。同じバージョン内で 1 つ前（古い方）のスコアとの差を持つ */
export interface HistoryRecord extends HistoryEntry {
  scoreDiff: number | null;
}

export interface HistoryGroup {
  version: string;
  records: HistoryRecord[];
}

/** ランキングの 1 行 */
export interface RankRow {
  userId: string;
  userName: string;
  profileImage: string | null;
  exScore: number;
  bpi: number | null;
  isSelf: boolean;
  /** 同点は同順位 */
  rank: number;
}

export type RawRow = { userId: string; userName?: string | null; profileImage?: string | null; exScore: number | null; bpi?: number | null };

export interface SelfInfo {
  userId: string;
  userName: string;
  profileImage: string | null;
}

export interface RankingData {
  rows: RawRow[];
  /** 全体の人数（グローバルのみ） */
  totalCount?: number;
}

export interface Envelope<T> {
  error: boolean;
  body: T | null;
}

/** BPIM2 へのスコア保存の結果 */
export type SyncResult =
  | { kind: "saved" }
  /** 自己ベストを上回っていない（BPIM2 は自己ベストの更新だけを保存する） */
  | { kind: "not-improved" }
  | { kind: "error"; message: string };

/** スコアと一緒に送る値。分からなければ null（BPIM2 は、ミスカウントが null なら最新の記録の値を引き継ぐ） */
export interface SyncExtras {
  useOption: string | null;
  missCount: number | null;
}

/** 総合BPIの変動（BPIM2 のプレビュー）。before は記録した最高値、after は保存した場合 */
export interface TotalBpiChange {
  before: number | null;
  after: number | null;
  delta: number | null;
}

/** BPIM2 に保存した場合の見込み（保存しない）。totalBpi は ☆12 などの対象外では null */
export interface BpimPreview {
  /** 自己ベスト（EX・ランプ・ミスカウント）を上回るか。上回らなければ保存されず、総合BPIも変わらない */
  improved: boolean;
  totalBpi: TotalBpiChange | null;
}

export type SyncStatus = { kind: "idle" } | { kind: "syncing" } | SyncResult;

/** BPI チャートの棒 1 本。BPI の目盛りの棒・今回（YOU）・自己歴代（BEST のゴースト） */
export interface TipBar {
  label: string;
  score: number;
  you: boolean;
  ghost?: boolean;
}

/** ツールチップの 1 行。tone は、今回より高い（あと何点）が up、今回が上回っているが down、それ以外は muted */
export interface TipLine {
  text: string;
  tone: "up" | "down" | "muted";
}

export interface Tip {
  title: string;
  lines: TipLine[];
}

export interface BpiRequest {
  chart: ChartRef;
  exScore: number;
  version: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

/**
 * 曲の ID は 2 系統ある。allSongs（Camera の曲マスタ。☆10 以下のスコアは all-scores 系の API に入っている）と、
 * songs（☆11・☆12 の BPI 対象。scores 系の API に入っていて、ID は allSongs とは別）。
 */
export type SongRoute = { kind: "all"; songId: number } | { kind: "bpi"; songId: number };
