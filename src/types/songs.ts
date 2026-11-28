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
