import type { RADAR_CATEGORIES } from "@/lib/analysis/summary";

/** 譜面 → 最も高いレーダーの項目。データは SP の ☆11・☆12（BPIM2 の topElements）だけ */
export type RadarTop = ReadonlyMap<string, RadarCategory>;

/** 平均と、平均のもとになった件数 */
export interface Mean {
  value: number;
  n: number;
}

export interface CategorySummary {
  category: RadarCategory;
  /** プレー（記録）の数 */
  plays: number;
  /** 譜面の数（同じ譜面を何度もプレーしても 1） */
  charts: number;
  /** BPI の平均（算出できた記録だけ） */
  bpi: Mean | null;
  /** スコア率（EX ÷ 理論値）の平均。0〜1 */
  scoreRate: Mean | null;
  /** FAST 率（FAST ÷（FAST＋SLOW））の平均。FAST・SLOW を入力した記録だけ。0〜1 */
  fastRate: Mean | null;
  /** ミスカウントの平均。入力（読み取り）した記録だけ */
  missCount: Mean | null;
}

export type RadarCategory = (typeof RADAR_CATEGORIES)[number];
