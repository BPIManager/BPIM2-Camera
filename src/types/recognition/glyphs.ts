export interface GlyphTemplate {
  digit: number;
  vector: number[];
}

/** 学習済みモデル。見本の濃度ベクトルの集まり（最近傍法で判定する） */
export interface DigitModel {
  version: string;
  width: number;
  height: number;
  templates: GlyphTemplate[];
}

export interface DigitReading {
  digit: number;
  /** 0〜1。最近傍と次点の差から出す。1 に近いほど迷いがない */
  confidence: number;
  distance: number;
}

export interface NumberReading {
  value: number;
  digits: DigitReading[];
  /** 全桁の確信度の最小値 */
  confidence: number;
}

/** 切り出した 1 文字。0〜1 の濃度ベクトル（GLYPH_W × GLYPH_H） */
export interface Glyph {
  x: number;
  y: number;
  width: number;
  height: number;
  vector: number[];
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  area: number;
}

/** RGBA 画素列に対する前処理。OCR の入力用に「文字だけを残した白地に黒字」の画像を作る */
export type Variant = "contrast" | "white" | "cyan" | "bright" | "cyanFill" | "cyanFillLoose" | "cyanAdaptive" | "gray";

export interface LocatedChain {
  /** 画像上の外接矩形 */
  box: { x: number; y: number; width: number; height: number };
  boxes: Box[];
  /** 数字列らしさ（0〜1）。大きいほど数字列らしい */
  score: number;
}

export interface GlyphScore {
  value: number;
  /** 全桁の確信度の最小値 */
  confidence: number;
}
