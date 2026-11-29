import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { judgeFromReads } from "@/lib/recognition/paddle/fromPaddle";
import { digitRuns, scoreCandidates } from "@/lib/recognition/paddle/parse";
import type { OcrLine } from "@/types/recognition";
import { loadTruth } from "./labCommon";

/**
 * 段階ごとの読みの正しさと、2 つの段階が一致したときの正しさ: pnpm eval labPassStats → internal/lab/pass-stats.txt
 * 入力は labPasses の結果（全サンプル × 全段階）。どの一致なら確定してよいかを、実データで決める
 */
type Passes = Record<string, Record<string, { lines: OcrLine[]; ms: number }>>;

/** その読みで最も確度の高い 3〜4 桁の値と、その確度 */
export function topValue(lines: readonly OcrLine[]): { v: number; conf: number } | null {
  let best: { v: number; conf: number } | null = null;
  for (const l of lines)
    for (const run of digitRuns([l.text]))
      for (const c of scoreCandidates(run)) {
        const v = Number(c);
        if (c.length < 3 || v < 100) continue;
        if (!best || l.confidence > best.conf) best = { v, conf: l.confidence };
      }
  return best;
}

it("labPassStats", () => {
  const file = process.env.PASSES ?? "internal/lab/passes-small.json";
  const passes = JSON.parse(readFileSync(file, "utf8")) as Passes;
  const truth = loadTruth();
  const ids = Object.keys(passes).filter((id) => truth[id]?.ex != null);
  const names = Object.keys(passes[ids[0]!] ?? {});
  const out: string[] = [`${file}  n=${ids.length}`];
  // 判定表から作った EX（PG×2＋GR）も、1 つの読みとして扱う（スコア欄の読みとの一致は使わず、ラベル付きの行だけ）
  const judgeValue = (id: string, n: string) => {
    const j = judgeFromReads([passes[id]![n]!.lines], new Set());
    return j?.pg !== undefined && j.gr !== undefined ? j.pg * 2 + j.gr : null;
  };
  const value = (id: string, n: string) => (n.startsWith("judge") ? judgeValue(id, n) : (topValue(passes[id]![n]!.lines)?.v ?? null));
  out.push("", "段階            正   誤   読めず  推論ms(平均)");
  for (const n of names) {
    let ok = 0;
    let bad = 0;
    let none = 0;
    let ms = 0;
    for (const id of ids) {
      const v = value(id, n);
      ms += passes[id]![n]!.ms;
      if (v === null) none++;
      else if (v === truth[id]!.ex) ok++;
      else bad++;
    }
    out.push(`${n.padEnd(14)} ${String(ok).padStart(4)} ${String(bad).padStart(4)} ${String(none).padStart(6)}  ${Math.round(ms / ids.length)}`);
  }
  out.push("", "2 つの段階が一致したとき（一致して正 / 一致して誤 / 合計の推論ms）");
  const pairs: { a: string; b: string; ok: number; bad: number; ms: number }[] = [];
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const a = names[i]!;
      const b = names[j]!;
      let ok = 0;
      let bad = 0;
      let ms = 0;
      for (const id of ids) {
        const va = value(id, a);
        const vb = value(id, b);
        ms += passes[id]![a]!.ms + passes[id]![b]!.ms;
        if (va !== null && va === vb) {
          if (va === truth[id]!.ex) ok++;
          else bad++;
        }
      }
      pairs.push({ a, b, ok, bad, ms: Math.round(ms / ids.length) });
    }
  for (const p of pairs.sort((x, y) => y.ok - x.ok || x.bad - y.bad)) out.push(`${(p.a + " + " + p.b).padEnd(30)} ${String(p.ok).padStart(4)} ${String(p.bad).padStart(4)}  ${p.ms}`);
  writeFileSync("internal/lab/pass-stats.txt", out.join("\n"));
});
