import { isNearestBoundary, rankRange, rankThreshold } from "./ranks";

import type { SourceId, Observations, Candidate, ConsensusResult } from "@/types/recognition";
const WEIGHT: Record<SourceId, number> = { score: 1, judge: 1, judgeSum: 1, rankGap: 1, diff: 1 };
/** 合計がノーツ数と合わなかったジャッジ表は、読み誤りの疑いがあるので重みを半分にする */
const INCONSISTENT_JUDGE = 0.5;

interface Raw {
  value: number;
  source: SourceId;
  weight: number;
}

/** 観測値から、情報源ごとに EX の候補を作る。ありえない観測から作った候補は、reject に理由を渡して作らない */
function generate(o: Observations, reject: (value: number, source: SourceId, reason: string) => void): Raw[] {
  const out: Raw[] = [];
  const add = (value: number, source: SourceId, weight = WEIGHT[source]) => out.push({ value, source, weight });

  for (const v of o.score ?? []) add(v, "score");

  const j = o.judge;
  // 読めた判定の数（PG〜BAD）の合計がノーツ数を超えるなら、どれかを読み誤っている（1660 を 1669 と読み、スコア欄の誤読 3496 と一致した #60）。
  // POOR は空 POOR を含み、ノーツ数を超えうるので数えない
  const judgeTotal = j ? [j.pg, j.gr, j.gd, j.bd].reduce<number>((a, n) => a + (n ?? 0), 0) : 0;
  if (j?.pg !== undefined && j.gr !== undefined && judgeTotal > o.notes) reject(j.pg * 2 + j.gr, "judge", "判定の数の合計がノーツ数を超える");
  else if (j?.pg !== undefined && j.gr !== undefined) {
    const ex = j.pg * 2 + j.gr;
    const all = [j.pg, j.gr, j.gd, j.bd, j.poor];
    if (all.every((n) => n !== undefined)) {
      const sum = (all as number[]).reduce((a, b) => a + b, 0);
      if (sum === o.notes) {
        // 5 種の合計がノーツ数と一致すれば、独立した検算が通ったとみなす
        add(ex, "judge");
        add(ex, "judgeSum");
      } else {
        add(ex, "judge", INCONSISTENT_JUDGE);
      }
    } else {
      add(ex, "judge");
    }
  }

  const g = o.rankGap;
  if (g) {
    const t = rankThreshold(g.rank, o.notes);
    // 符号が読めないときは両方を候補にし、範囲と最近接の制約で絞る
    if (g.sign !== "-") add(t + g.gap, "rankGap");
    if (g.sign !== "+") add(t - g.gap, "rankGap");
  }

  if (o.diff) add(o.diff.best + o.diff.value, "diff");
  return out;
}

/**
 * 複数の独立した読みから EX スコアを決める。ノーツ数から EX の範囲と DJ LEVEL の基準点が分かるので、ありえない値を先に除き、残った値を独立した情報源の重みの合計で比べる。
 * 重み 2 以上（独立した裏付け 2 つ以上）で、次点と 1 以上差があるときだけ確定する。
 */
export function decideExScore(o: Observations): ConsensusResult {
  const rejected: ConsensusResult["rejected"] = [];
  const max = o.notes * 2;
  const range = o.currentRank ? rankRange(o.currentRank, o.notes) : null;

  const valid: Raw[] = [];
  for (const r of generate(o, (value, source, reason) => rejected.push({ value, source, reason }))) {
    const reject = (reason: string) => rejected.push({ value: r.value, source: r.source, reason });
    if (!Number.isInteger(r.value) || r.value < 0 || r.value > max) reject("範囲外（0〜ノーツ数×2）");
    else if (range && (r.value < range.min || r.value > range.max)) reject(`今回のランク ${o.currentRank} の範囲外`);
    else if (r.source === "rankGap" && o.rankGap && !isNearestBoundary(o.rankGap.rank, r.value, o.notes)) reject("差分の基準が最も近い基準点でない");
    else valid.push(r);
  }

  const byValue = new Map<number, Candidate>();
  for (const r of valid) {
    const c = byValue.get(r.value) ?? { value: r.value, sources: [], weight: 0 };
    // 同じ情報源が複数の読みで同じ値を出しても、一度だけ数える
    if (!c.sources.includes(r.source)) {
      c.sources.push(r.source);
      c.weight += r.weight;
    }
    byValue.set(r.value, c);
  }

  const ranked = [...byValue.values()].sort((a, b) => b.weight - a.weight || b.sources.length - a.sources.length);
  const [top, second] = ranked;
  if (!top) return { status: "insufficient", value: null, ranked, rejected };
  const lead = top.weight - (second?.weight ?? 0);
  if (top.weight >= 2 && lead >= 1) return { status: "confirmed", value: top.value, ranked, rejected };
  return { status: top.weight >= 2 ? "ambiguous" : "insufficient", value: null, ranked, rejected };
}
