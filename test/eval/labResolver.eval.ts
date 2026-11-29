import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { rawFromPaddle } from "@/lib/recognition/paddle/fromPaddle";
import { resolveResult } from "@/lib/recognition/resolve";
import { DEFAULT_RESOLVER_WEIGHTS, resolveChart } from "@/lib/songs/resolver";
import type { OcrLine } from "@/types/recognition";
import type { ResolverWeights } from "@/types/songs";
import { loadLabMaster, loadTruth } from "./labCommon";

/**
 * 曲の照合を、OCR をやり直さずに比べる（internal/lab/titles-<MODEL>.json の読みを使う）: pnpm eval labResolver
 * 総合点の照合だけ（soft）と、認識器と同じ組み立て（pipeline: 今の照合で決まらなければ総合点）を、同じ読みで比べる。
 * WEIGHTS='{"margin":0.9}' で総合点の重み・条件を変えられる（soft だけに効く）。結果は internal/lab/resolver.txt
 */
it("labResolver", () => {
  const model = process.env.MODEL ?? "small";
  const titles = JSON.parse(readFileSync(`internal/lab/titles-${model}.json`, "utf8")) as Record<string, Record<string, OcrLine[]>>;
  const master = loadLabMaster();
  const truth = loadTruth();
  const weights: ResolverWeights = { ...DEFAULT_RESOLVER_WEIGHTS, ...(process.env.WEIGHTS ? JSON.parse(process.env.WEIGHTS) : {}) };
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
      const raw = rawFromPaddle({ title: lines, score: [], judge: [] }, master);
      const cur = raw ? resolveResult(raw, master).chart : null;
      add(`pipeline-${k}`, cur ? cur.songId === want : null);
      const exp = resolveChart(lines.map((l) => l.text), master, weights);
      const expId = exp.confident ? exp.entry!.songId : null;
      add(`soft-${k}`, expId === null ? null : expId === want);
      if (k === "both" && cur?.songId !== want)
        out.push(`${id} want=${master.find((m) => m.songId === want)?.title} pipeline=${cur?.title ?? "-"} soft=${exp.confident ? exp.entry!.title : "-"} top=${exp.top.map((t) => `${t.entry.title}/${t.entry.difficulty}${t.entry.level}/${t.entry.notes}:${t.total.toFixed(2)}`).join(" ; ")} | ${lines.map((l) => l.text).join(" / ")}`);
    }
  }
  writeFileSync(
    "internal/lab/resolver.txt",
    [`weights ${JSON.stringify(weights)}`, ...Object.entries(tally).map(([k, v]) => `${k.padEnd(14)} ok ${v.ok}  bad ${v.bad}  none ${v.none}`), "", ...out].join("\n"),
  );
}, 600_000);
