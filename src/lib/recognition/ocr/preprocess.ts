import type { Variant } from "@/types/recognition";

/** 明るさの下位・上位 1% を端にして、グレースケールの濃淡を伸ばす（極端な画素に引きずられない） */
function stretchGray(rgba: Uint8ClampedArray<ArrayBufferLike>): Uint8ClampedArray<ArrayBuffer> {
  const hist = new Uint32Array(256);
  const n = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) hist[(rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8]++;
  const cut = Math.max(1, Math.floor(n * 0.01));
  let lo = 0;
  let acc = 0;
  while (lo < 255 && (acc += hist[lo]) < cut) lo++;
  let hi = 255;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < cut) hi--;
  const span = Math.max(1, hi - lo);
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const y = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
    out[i] = out[i + 1] = out[i + 2] = ((y - lo) * 255) / span;
    out[i + 3] = 255;
  }
  return out;
}

export const VARIANTS: readonly Variant[] = ["white", "cyan", "contrast", "bright"];

type Pred = (r: number, g: number, b: number) => boolean;

/** cyanAdaptive の既定: 水色の色味の画素のうち、明るさの上位この割合を残す */
export const ADAPTIVE_CYAN_TOP = 0.35;
/** 水色の色味（B・G が R より十分大きく、B が G よりあまり小さくない）。明るさは問わない */
const CYAN_HUE: Pred = (r, g, b) => b - r >= 25 && g - r >= 15 && b >= g - 30;

/**
 * 今回スコアの水色の数字を、画像ごとに決めたしきい値で抜き出す（#60）。水色の色味の画素の明るさ（min(G, B)）を並べ、上位 top の割合を残す。
 * 固定のしきい値（cyanFill）は、暗く写った写真・色かぶり・数字の中身が白く飛んだ写真で外れる
 */
function adaptiveCyan(rgba: Uint8ClampedArray, top: number): Uint8ClampedArray<ArrayBuffer> {
  const hist = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < rgba.length; i += 4)
    if (CYAN_HUE(rgba[i], rgba[i + 1], rgba[i + 2])) {
      hist[Math.min(rgba[i + 1], rgba[i + 2])]++;
      count++;
    }
  // 明るいほうから数えて、上位 top の割合に入る明るさの下限
  let th = 256;
  for (let acc = 0; th > 0 && acc < count * top; ) acc += hist[--th];
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const v = count > 0 && CYAN_HUE(r, g, b) && Math.min(g, b) >= th ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}

const PREDICATES: Record<Exclude<Variant, "contrast" | "gray" | "cyanAdaptive">, Pred> = {
  /** 白い文字（判定数・曲名・ノーツ数・難易度表示） */
  white: (r, g, b) => Math.min(r, g, b) > 185,
  /** 今回スコアの水色の数字 */
  cyan: (r, g, b) => b > 170 && g > 130 && r < 110,
  /**
   * 今回スコアの水色の数字の「中身」だけ（明るい水色）。暗い縁取りや、左隣の前回スコア（白）、ピンクの背景は除く。
   * 写真でも、縁取りだけが残ったり、太くつぶれたりしにくい
   */
  cyanFill: (r, g, b) => g > 195 && b > 200 && r < g - 45 && b >= g - 10,
  /** cyanFill より緩い条件。暗めに写った写真用 */
  cyanFillLoose: (r, g, b) => g > 170 && b > 180 && r < g - 25 && b - r > 50,
  /** 明るい色全般（黄・オレンジ・白のラベルや数字） */
  bright: (r, g, b) => Math.max(r, g, b) > 200 && r + g + b > 480,
};

/** 条件を満たす画素を黒、それ以外を白にする。文字が黒、背景が白で OCR に渡しやすい */
export function maskVariant(rgba: Uint8ClampedArray, variant: Variant, top = ADAPTIVE_CYAN_TOP): Uint8ClampedArray<ArrayBuffer> {
  if (variant === "gray") return stretchGray(rgba);
  if (variant === "cyanAdaptive") return adaptiveCyan(rgba, top);
  const out = new Uint8ClampedArray(rgba.length);
  if (variant === "contrast") {
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      const y = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < rgba.length; i += 4) {
      const y = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
      const v = 255 - ((y - lo) * 255) / span;
      out[i] = out[i + 1] = out[i + 2] = v;
      out[i + 3] = 255;
    }
    return out;
  }
  const pred = PREDICATES[variant];
  for (let i = 0; i < rgba.length; i += 4) {
    const v = pred(rgba[i], rgba[i + 1], rgba[i + 2]) ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}
