import { describe, expect, it } from "vitest";
import { decideExScore } from "@/lib/recognition/consensus/engine";
import { approximatePairs } from "@/lib/recognition/fromRegions";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";

/** 画素の並び（RGB）から RGBA を作る */
const rgba = (pixels: [number, number, number][]) => Uint8ClampedArray.from(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));
/** 抜き出した（黒にした）画素の番号 */
const kept = (out: Uint8ClampedArray) => [...Array(out.length / 4).keys()].filter((i) => out[i * 4] === 0);

// 数字の中身（明るい水色）・縁取り（暗い水色）・ピンクの背景・白の前回スコア
const FILL: [number, number, number] = [90, 230, 240];
const EDGE: [number, number, number] = [30, 120, 160];
const PINK: [number, number, number] = [250, 150, 200];
const WHITE: [number, number, number] = [240, 240, 240];
// 水色の画素のうち、中身が 4 割ほど（実際の写真に近い割合）
const scene = (scale = 1) => rgba([...Array<typeof FILL>(5).fill(FILL), ...Array<typeof EDGE>(8).fill(EDGE), PINK, WHITE].map(([r, g, b]) => [r * scale, g * scale, b * scale]));
const FILL_INDEXES = [0, 1, 2, 3, 4];

describe("画像ごとのしきい値の色の抜き出し（cyanAdaptive）", () => {
  it("水色の画素のうち明るいほうだけ（数字の中身）を残し、縁取り・背景・白は残さない", () => {
    expect(kept(maskVariant(scene(), "cyanAdaptive"))).toEqual(FILL_INDEXES);
  });

  it("暗く写った写真でも、数字の中身を残す（固定のしきい値の cyanFill は何も残らない）", () => {
    expect(kept(maskVariant(scene(0.6), "cyanFill"))).toEqual([]);
    expect(kept(maskVariant(scene(0.6), "cyanAdaptive"))).toEqual(FILL_INDEXES);
  });

  it("水色の画素がなければ、何も残さない", () => {
    expect(kept(maskVariant(rgba([PINK, WHITE, PINK]), "cyanAdaptive"))).toEqual([]);
  });
});

describe("判定表の読み違いで確定しない", () => {
  it("PG〜BAD の合計がノーツ数を超える判定表は、裏付けに使わない（POOR は空 POOR を含むので数えない）", () => {
    const r = decideExScore({ notes: 1826, score: [3496], judge: { pg: 1669, gr: 158 } });
    expect(r.status).not.toBe("confirmed");
    expect(r.rejected.some((x) => x.source === "judge")).toBe(true);
    // POOR だけが多い（空 POOR）のは、ありえる
    expect(decideExScore({ notes: 930, score: [1796], judge: { pg: 867, gr: 62, gd: 1, bd: 0, poor: 20 } }).rejected).toEqual([]);
  });

  it("確度の低い PG の読みは、PG・GR の組から EX を作るのに使わない", () => {
    const low = [
      { n: 1668, conf: 60 },
      { n: 158, conf: 60 },
    ];
    expect(approximatePairs(low, 1826, [3496])).toEqual([]);
    expect(approximatePairs([{ n: 1668, conf: 90 }, { n: 158, conf: 60 }], 1826, [3496])).toEqual([3494]);
  });
});
