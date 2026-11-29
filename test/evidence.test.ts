import { describe, expect, it } from "vitest";
import { evidenceScoreValues } from "@/lib/recognition/paddle/fromPaddle";
import type { OcrLine } from "@/types/recognition";

const line = (text: string, confidence: number): OcrLine => ({ text, confidence, box: { x: 0, y: 0, width: 1, height: 1 } });
/** スコア欄の段階ごとの読み（1 段階 1 行） */
const reads = (...xs: [string, number][]) => xs.map(([t, c]) => [line(t, c)]);

describe("複数の読みが指している値（evidenceScoreValues）", () => {
  it("何度も確かに読めた値を返す", () => {
    expect(evidenceScoreValues(reads(["1928", 100], ["1928", 99]))).toEqual([1928]);
  });

  it("同じくらい読まれた別の値があれば、決めない", () => {
    expect(evidenceScoreValues(reads(["1928", 100], ["1928", 99], ["1920", 93], ["1920", 90]))).toEqual([]);
  });

  it("別の値の読みの回数が、根拠の値の半分に満たなければ、競り合いとみなさない（r2/4e60242d）", () => {
    const r = reads(["1928", 100], ["1920", 93], ["1928", 100], ["1928", 100], ["192日", 86], ["1928", 99]);
    expect(evidenceScoreValues(r)).toEqual([1928]);
  });
});
