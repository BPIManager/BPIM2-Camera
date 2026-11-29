import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, PASSES, scorePassCount } from "@/lib/recognition/paddle/paddleRecognizer";

describe("スコア欄・判定表の段階", () => {
  it("既定の段階は、画像ごとのしきい値の色の抜き出しと元の画像を先に読み、judge1600・loose を使わない", () => {
    expect(DEFAULT_PLAN.slice(0, 2)).toEqual(["adaptive300", "raw300"]);
    expect(DEFAULT_PLAN).not.toContain("judge1600");
    expect(DEFAULT_PLAN).not.toContain("loose");
    for (const name of DEFAULT_PLAN) expect(PASSES[name]).toBeDefined();
  });

  it("画像ごとのしきい値の段階は 1 つだけ（同じ前処理の読みどうしの一致は、誤りやすい）", () => {
    expect(DEFAULT_PLAN.filter((n) => PASSES[n]?.kind === "score" && PASSES[n].mask === "cyanAdaptive")).toHaveLength(1);
  });

  it("読み直しの回数の分母は、plan のスコア欄の段階（傾き補正を除く）の数", () => {
    expect(scorePassCount(DEFAULT_PLAN)).toBe(5);
    expect(scorePassCount(["judge700", "cyan", "scoreDeskew", "unknown"])).toBe(1);
  });
});
