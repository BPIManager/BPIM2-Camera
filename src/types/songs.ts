import type { PlayStyle, Difficulty } from "@/types/domain";

/** 曲マスタ（BPIM2 の allSongs 相当。☆1〜12 全難易度） */
export interface SongMasterEntry {
  songId: number;
  title: string;
  artist?: string;
  playStyle: PlayStyle;
  difficulty: Difficulty;
  level: number;
  notes: number;
}

export interface SongMaster {
  /** データの版。ETag 比較・更新判定に使う */
  version: string;
  songs: SongMasterEntry[];
}

export interface MatchQuery {
  playStyle: PlayStyle;
  difficulty: Difficulty | null;
  level: number | null;
  notes: number | null;
  titleText: string | null;
  /** 曲名の枠に写っていた文字（アーティスト名の候補）。曲データにアーティスト名があれば、曲名と合わせて使う */
  artistTexts?: readonly string[];
}

export interface MatchCandidate {
  entry: SongMasterEntry;
  /** 0〜1 */
  score: number;
}

export interface MatchOutcome {
  candidates: MatchCandidate[];
  /** 確認操作なしで確定してよいか */
  confident: boolean;
}

/** 総合点の照合の重みと、確定の条件 */
export interface ResolverWeights {
  title: number;
  artist: number;
  difficulty: number;
  level: number;
  notes: number;
  /** 1 位と 2 位の点差がこれ以上なら確定 */
  margin: number;
  /** 1 位の曲名の類似度がこれ未満なら、点差があっても確定しない（難易度などだけで決めない） */
  minTitle: number;
}

/** 総合点の照合に使う、曲名の枠の手がかり。崩れた読みもそのまま持つ */
export interface LooseChartHints {
  difficulty: Difficulty | null;
  /** 難易度の語のすぐ後ろで読めた数字（1〜12）。読めなければ null */
  levelText: string | null;
  /** ノーツ数の位置で読めた数字（3 桁以上）。読めなければ null */
  notesText: string | null;
  dp: boolean;
}

export interface ScoredChart {
  entry: SongMasterEntry;
  total: number;
  /** 曲名の類似度（0〜1） */
  title: number;
}

export interface ResolveOutcome {
  entry: SongMasterEntry | null;
  confident: boolean;
  /** 上位 3 件（確かめ用） */
  top: ScoredChart[];
}
