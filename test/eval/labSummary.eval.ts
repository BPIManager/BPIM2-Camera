import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { loadTruth, summarize, type LabRow } from "./labCommon";

/**
 * 実験の結果（internal/lab/<LABEL>.json）を、いまの正解で集計し直す: LABELS=a,b pnpm eval labSummary
 * 正解（truth.json）を足したあとも、過去の実験を同じ基準で比べられる。結果は internal/lab/report.tsv
 */
it("labSummary", () => {
  const truth = loadTruth();
  const notes: Record<string, string> = existsSync("internal/lab/notes.json") ? JSON.parse(readFileSync("internal/lab/notes.json", "utf8")) : {};
  const labels = (process.env.LABELS ?? Object.keys(notes).join(",")).split(",").filter(Boolean);
  const head = ["label", "n", "calls", "infMs", "infP90", "detMs", "recMs", "exTruth", "exOk", "exBad", "exNone", "exConfirmedAll", "songTruth", "songOk", "songBad", "note"];
  const lines = [head.join("\t")];
  for (const label of labels) {
    if (!existsSync(`internal/lab/${label}.json`)) continue;
    const rows = JSON.parse(readFileSync(`internal/lab/${label}.json`, "utf8")) as LabRow[];
    const s = summarize(label, rows, truth) as Record<string, unknown>;
    lines.push(head.map((k) => (k === "note" ? (notes[label] ?? "") : String(s[k]))).join("\t"));
  }
  writeFileSync("internal/lab/report.tsv", lines.join("\n") + "\n");
});
