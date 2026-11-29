import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { rawFromPaddle } from "@/lib/recognition/paddle/fromPaddle";
import { resolveResult } from "@/lib/recognition/resolve";
import type { OcrLine } from "@/types/recognition";
import { loadLabMaster, loadTruth } from "./labCommon";
import { DEFAULT_WEIGHTS, resolveChart, type ResolverWeights } from "./labResolver";

/**
 * 曲の照合を、OCR をやり直さずに比べる（internal/lab/titles-<MODEL>.json の読みを使う）: pnpm eval labResolver
 * 現状（難易度・レベル・ノーツ数で絞り込んでから曲名）と、実験（総合点）を、同じ読みで比べる。結果は internal/lab/resolver.txt
 */
it("labResolver", () => {
  const model = process.env.MODEL ?? "small";
  const titles = JSON.parse(readFileSync(`internal/lab/titles-${model}.json`, "utf8")) as Record<string, Record<string, OcrLine[]>>;
  const master = loadLabMaster();
  const truth = loadTruth();
  const weights: ResolverWeights = { ...DEFAULT_WEIGHTS, ...(process.env.WEIGHTS ? JSON.parse(process.env.WEIGHTS) : {}) };
  const out: string[] = [];
  const tally: Record<string, { ok: number; bad: number; none: number }> = {};
  const add = (k: string, ok: boolean | null) => {
    const t = (tally[k] ??= { ok: 0, bad: 0, none: 0 });
    if (ok === null) t.none++;
    else if (ok) t.ok++;
    else t.bad++;
  };
  for (const [id, passes] of Object.entries(titles)) {
    const want = truth[id]?.songId;
    if (want == null) continue;
    const gray = passes.gray1200 ?? [];
    const both = [...gray, ...(passes.raw900 ?? [])];
    for (const [k, lines] of [
      ["gray", gray],
      ["both", both],
    ] as const) {
      // 現状: 認識器と同じ組み立て（曲名だけ）
      const raw = rawFromPaddle({ title: lines, score: [], judge: [] }, master);
      const cur = raw ? resolveResult(raw, master).chart : null;
      add(`current-${k}`, cur ? cur.songId === want : null);
      const exp = resolveChart(lines, master, weights);
      const expId = exp.confident ? exp.entry!.songId : null;
      add(`soft-${k}`, expId === null ? null : expId === want);
      // 現状で決まらなければ、総合点で決める
      const combo = cur?.songId ?? expId;
      add(`combo-${k}`, combo == null ? null : combo === want);
      if (k === "both" && expId !== want)
        out.push(`${id} want=${master.find((m) => m.songId === want)?.title} cur=${cur?.title ?? "-"} soft=${exp.confident ? exp.entry!.title : "-"} top=${exp.top.map((t) => `${t.entry.title}/${t.entry.difficulty}${t.entry.level}/${t.entry.notes}:${t.total.toFixed(2)}`).join(" ; ")} | ${lines.map((l) => l.text).join(" / ")}`);
    }
  }
  writeFileSync(
    "internal/lab/resolver.txt",
    [`weights ${JSON.stringify(weights)}`, ...Object.entries(tally).map(([k, v]) => `${k.padEnd(14)} ok ${v.ok}  bad ${v.bad}  none ${v.none}`), "", ...out].join("\n"),
  );
});
