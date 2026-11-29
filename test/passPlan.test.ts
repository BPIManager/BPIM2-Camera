import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, PASSES, scorePassCount } from "@/lib/recognition/paddle/paddleRecognizer";

describe("スコア欄・判定表の段階", () => {
  it("既定の段階は、軽い色の抜き出しと元の画像を先に読み、judge1600 を使わない", () => {
    expect(DEFAULT_PLAN.slice(0, 2)).toEqual(["cyan400", "raw300"]);
    expect(DEFAULT_PLAN).not.toContain("judge1600");
    for (const name of DEFAULT_PLAN) expect(PASSES[name]).toBeDefined();
  });

  it("読み直しの回数の分母は、plan のスコア欄の段階（傾き補正を除く）の数", () => {
    expect(scorePassCount(DEFAULT_PLAN)).toBe(6);
    expect(scorePassCount(["judge700", "cyan", "scoreDeskew", "unknown"])).toBe(1);
  });
});
