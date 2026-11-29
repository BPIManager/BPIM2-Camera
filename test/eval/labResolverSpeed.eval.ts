import { readFileSync } from "node:fs";
import { it } from "vitest";
import { resolveChart } from "@/lib/songs/resolver";
import type { OcrLine } from "@/types/recognition";
import { loadLabMaster } from "./labCommon";

/** 総合点の照合 1 回の時間（曲名の読み 2 回分）: pnpm eval labResolverSpeed */
it("labResolverSpeed", () => {
  const titles = JSON.parse(readFileSync("internal/lab/titles-small.json", "utf8")) as Record<string, Record<string, OcrLine[]>>;
  const master = loadLabMaster();
  const inputs = Object.values(titles).map((p) => [...(p.gray1200 ?? []), ...(p.raw900 ?? [])].map((l) => l.text));
  const t0 = performance.now();
  for (const lines of inputs) resolveChart(lines, master);
  const ms = (performance.now() - t0) / inputs.length;
  process.stderr.write(`master ${master.length} 譜面（SP ${master.filter((m) => m.playStyle === "SP").length}）・${inputs.length} 件・1 回 ${ms.toFixed(1)} ms\n`);
}, 600_000);
