import type { CurvePoint } from "@/lib/bpi/client";
import type { RefLine } from "@/lib/bpi/refLine";
import { chartRankBorders, djRankPair } from "@/lib/domain/djRank";

export interface Bar {
  label: string;
  score: number;
  you: boolean;
  /** 自己歴代のゴースト */
  ghost?: boolean;
}

export const PAD_X = 8;
export const TOP = 26;
export const BOTTOM = 18;
/** YOU の吹き出し（2 行）の大きさ */
export const NOTE_W = 66;
export const NOTE_H = 28;

/** 同じスコアのときの並び（YOU、ゴースト、BPI の棒の順） */
const ORDER = (b: Bar) => (b.you ? 2 : b.ghost ? 1 : 0);

interface Input {
  curve: readonly CurvePoint[];
  exScore: number;
  maxScore: number;
  refLine: RefLine | null;
  best: number | null;
  /** 描く領域の大きさ */
  width: number;
  height: number;
}

/** 棒グラフの配置。スコアから縦の位置を決め、棒・DJ ランクの境界・参照線・YOU の吹き出しの位置を求める */
export function layoutChart({ curve, exScore, maxScore, refLine, best, width: W, height: H }: Input) {
  const zero = curve.find((c) => c.bpi === 0)?.score ?? 0;
  const yMin = Math.max(0, Math.floor(zero - maxScore * 0.08));
  // 満点まで取らず、いちばん高い棒（や参照線）の少し上までにする。上の余白を作らない
  const top = Math.max(exScore, best ?? 0, ...curve.map((c) => c.score), refLine?.score ?? 0);
  const yMax = Math.min(maxScore, Math.ceil(top + maxScore * 0.01));
  const plotH = H - TOP - BOTTOM;
  const yOf = (score: number) => TOP + plotH * (1 - (Math.min(Math.max(score, yMin), yMax) - yMin) / (yMax - yMin || 1));

  const bars: Bar[] = [
    ...curve.map((c) => ({ label: String(c.bpi), score: c.score, you: false })),
    { label: "YOU", score: exScore, you: true },
    ...(best === null ? [] : [{ label: "BEST", score: best, you: false, ghost: true }]),
  ].sort((a, b) => b.score - a.score || ORDER(b) - ORDER(a));
  const slot = (W - PAD_X * 2) / bars.length;
  const barW = slot * 0.64;

  // DJ ランクの境界（A・AA・AAA・MAX-）。描く範囲の外のものは描かない（BPIM2 の曲詳細と同じ）
  const borders = chartRankBorders(maxScore)
    .filter((b) => b.score > yMin && b.score <= yMax)
    .map((b) => ({ ...b, y: yOf(b.score) }));

  // YOU の棒から線を引いて、「いまのランク / 次のランク」を空いている右側に出す。右に置く余地がない（YOU が右端に近い）ときは、右上に置く
  const you = bars.findIndex((b) => b.you);
  const youLeft = PAD_X + slot * you + (slot - barW) / 2;
  const youCx = youLeft + barW / 2;
  const youY = yOf(exScore);
  const noteX = W - PAD_X - NOTE_W;
  const roomRight = noteX - (youLeft + barW) >= 10;
  const noteY = roomRight ? Math.min(Math.max(youY - NOTE_H / 2, 2), Math.max(2, H - BOTTOM - NOTE_H)) : 2;
  const noteMidY = noteY + NOTE_H / 2;
  const leader = roomRight
    ? `M${youLeft + barW} ${youY} L${noteX} ${Math.min(Math.max(youY, noteY + 3), noteY + NOTE_H - 3)}`
    : youCx >= noteX
      ? `M${youCx} ${youY - 15} V${noteY + NOTE_H}`
      : `M${youCx} ${youY - 15} V${noteMidY} H${noteX}`;

  return {
    bars,
    slot,
    barW,
    plotH,
    yOf,
    borders,
    // 範囲外の線は描かない
    ref: refLine && refLine.score > yMin && refLine.score <= yMax ? { ...refLine, y: yOf(refLine.score) } : null,
    note: { x: noteX, y: noteY, leader, rank: djRankPair(exScore, maxScore) },
  };
}

export type ChartLayout = ReturnType<typeof layoutChart>;
