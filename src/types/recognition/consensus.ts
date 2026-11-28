import type { RANKS } from "@/lib/recognition/consensus/ranks";

/** EX の候補を作る独立した情報源 */
export type SourceId = "score" | "judge" | "judgeSum" | "rankGap" | "diff";

/** 画面から読めた観測値。読めなかった項目は省く。値は読み誤りを含みうる */
export interface Observations {
  /** 譜面のノーツ数（曲特定の結果） */
  notes: number;
  /** スコア欄の数字の読み（前処理や読み取り器ごとに複数あってよい） */
  score?: number[];
  /** ジャッジ表。PG と GR があれば EX を作れ、5 種すべてが読めれば合計をノーツ数と照合できる */
  judge?: { pg?: number; gr?: number; gd?: number; bd?: number; poor?: number };
  /** DJ LEVEL 行の差分表示（`AAA +0104`・`MAX -0201`）。符号が読めないときは null */
  rankGap?: { rank: Rank; sign: "+" | "-" | null; gap: number };
  /** 今回の DJ LEVEL（ランクの文字）。EX の範囲の制約に使う */
  currentRank?: Rank;
  /** スコア欄の下の差分表示（`+3304`）と、ベストスコア。EX ＝ ベスト ＋ 差分 */
  diff?: { value: number; best: number };
}

export interface Candidate {
  value: number;
  sources: SourceId[];
  /** 情報源の重みの合計。2 以上で独立した裏付けが 2 つ以上ある */
  weight: number;
}

export type ConsensusStatus = "confirmed" | "ambiguous" | "insufficient";

export interface ConsensusResult {
  status: ConsensusStatus;
  /** confirmed のときだけ値が入る */
  value: number | null;
  /** 重み順の候補（UI の候補チップ用）。制約に反する値は含まない */
  ranked: Candidate[];
  /** 制約に反して捨てた候補とその理由（デバッグ・評価用） */
  rejected: { value: number; source: SourceId; reason: string }[];
}

export type Rank = (typeof RANKS)[number];
