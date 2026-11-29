import { describe, expect, it } from "vitest";
import { interleave, summarize, type BenchRow } from "./device/summary";

const row = (ms: number, ex: number | null, truthEx: number | null, songId: number | null = 1, truthSong: number | null = 1): BenchRow => ({
  id: `x${ms}`,
  truth: truthEx === null && truthSong === null ? null : { ex: truthEx, songId: truthSong },
  ms,
  calls: 4,
  ex,
  songId,
  steps: [],
});

describe("実機試験の要約", () => {
  it("時間の平均・中央値・上位 10% と、EX・曲の正誤を数える", () => {
    const s = summarize("current", [row(100, 3000, 3000), row(200, 2999, 3000), row(300, null, 3000, null), row(400, 1000, null, 2, null)]);
    expect(s).toMatchObject({ n: 4, msAvg: 250, msP50: 300, msP90: 400, calls: 4, exOk: 1, exBad: 1, exNone: 1, songOk: 2, songBad: 0, songNone: 1 });
  });

  it("構成を 1 件ごとに交互の順（A B B A）で読む", () => {
    expect(interleave(3, 2)).toEqual([
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [2, 0],
      [2, 1],
    ]);
  });
});
