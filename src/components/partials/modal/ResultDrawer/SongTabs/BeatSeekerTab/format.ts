import type { locate } from "@/lib/beatSeeker/tiers";

/** しきい値の表記。1,000 以上は整数、それ未満は小数第 1 位まで（Rate-Tier の 459.5 など） */
export const thresholdText = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString("ja-JP") : String(Math.round(v * 10) / 10));

/** 帯の中での位置（0〜100%）。範囲の外は端に寄せる */
export const pct = (v: number, floor: number, ceil: number) => Math.min(100, Math.max(0, ((v - floor) / (ceil - floor)) * 100));

/** ティア名（「Master II」）の中のスペースでは折り返さない（「Ancient / I」と分かれないように）。「 → 」の前後では折り返してよい */
export const keepTogether = (text: string) =>
  text
    .split(" → ")
    .map((part) => part.replace(/ /g, " "))
    .join(" → ");

/** ゲージの説明。いまのティアの範囲・色・線の意味 */
export const gaugeHint = (pos: ReturnType<typeof locate>, before: number | null) =>
  `${pos.tier.name} の範囲（${thresholdText(pos.bandFloor)}〜${pos.bandCeil === null ? "上限なし" : thresholdText(pos.bandCeil)}）の中での位置です。${before === null ? "" : "青は登録前、"}緑は今回で伸びる分、太い線は登録後、細い線は登録前の位置です。I〜V は段の下限です。`;
