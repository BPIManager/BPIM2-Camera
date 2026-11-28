import type { ChartRef, ResultRecord } from "@/types/domain";

import type { RadarTop, Mean, CategorySummary, RadarCategory } from "@/types/analysis";
/** 楽曲のレーダーの項目（BPIM2 と同じ並び） */
export const RADAR_CATEGORIES = ["NOTES", "CHORD", "PEAK", "CHARGE", "SCRATCH", "SOFLAN"] as const;
export const radarKey = (chart: Pick<ChartRef, "title" | "difficulty">) => `${chart.title}___${chart.difficulty}`;

export function radarOf(chart: ChartRef, top: RadarTop): RadarCategory | null {
  if (chart.playStyle !== "SP") return null;
  return top.get(radarKey(chart)) ?? null;
}

const mean = (xs: readonly number[]): Mean | null => (xs.length === 0 ? null : { value: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length });

/**
 * 履歴の記録を、譜面の最も高いレーダーの項目ごとにまとめる。レーダーの項目が分からない譜面（☆10 以下・DP など）は数えない。
 * 返り値は RADAR_CATEGORIES の順で、記録のない項目も含める（plays 0）
 */
export function summarizeByRadar(records: readonly ResultRecord[], top: RadarTop): { rows: CategorySummary[]; uncategorized: number } {
  const groups = new Map<RadarCategory, ResultRecord[]>();
  let uncategorized = 0;
  for (const r of records) {
    const c = radarOf(r.chart, top);
    if (!c) {
      uncategorized++;
      continue;
    }
    groups.set(c, [...(groups.get(c) ?? []), r]);
  }
  const rows = RADAR_CATEGORIES.map((category): CategorySummary => {
    const rs = groups.get(category) ?? [];
    return {
      category,
      plays: rs.length,
      charts: new Set(rs.map((r) => r.chart.songId)).size,
      bpi: mean(rs.flatMap((r) => (r.bpiStatus === "calculated" && r.bpi !== null ? [r.bpi] : []))),
      scoreRate: mean(rs.flatMap((r) => (r.chart.notes > 0 ? [r.exScore / (r.chart.notes * 2)] : []))),
      fastRate: mean(rs.flatMap((r) => (r.fast != null && r.slow != null && r.fast + r.slow > 0 ? [r.fast / (r.fast + r.slow)] : []))),
      missCount: mean(rs.flatMap((r) => (r.missCount != null ? [r.missCount] : []))),
    };
  });
  return { rows, uncategorized };
}
