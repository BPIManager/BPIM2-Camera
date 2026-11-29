import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { crossGroupValues, evidenceScoreValues, mergeReads, rawFromPaddle } from "@/lib/recognition/paddle/fromPaddle";
import { parseJudgeReads } from "@/lib/recognition/paddle/parse";
import type { OcrLine } from "@/types/recognition";
import { loadLabMaster } from "./labCommon";

/**
 * 実験の 1 件の読みを再生し、EX の決まり方を出す: LABEL=x ID=cap/... pnpm eval labReplay → internal/lab/replay.txt
 * 読みは ocrLab の結果（reads。「文字(確度)[箱]」）から戻す
 */
const parseLine = (s: string): OcrLine => {
  const m = /^(.*)\((\d+)\)\[([^\]]*)\]$/.exec(s);
  if (!m) return { text: s, confidence: 0, box: { x: 0, y: 0, width: 0, height: 0 } };
  const [x, y, width, height] = m[3]!.split(",").map(Number);
  return { text: m[1]!, confidence: Number(m[2]), box: { x: x!, y: y!, width: width!, height: height! } };
};

it("labReplay", () => {
  const rows = JSON.parse(readFileSync(`internal/lab/${process.env.LABEL}.json`, "utf8")) as { id: string; steps: string[]; reads: { title: string[]; score: string[][]; judge: string[] } }[];
  const row = rows.find((r) => r.id === process.env.ID)!;
  const master = loadLabMaster();
  const title = row.reads.title.map(parseLine);
  const score = row.reads.score.map((s) => s.map(parseLine));
  const scoreGroups = row.steps.filter((s) => s.startsWith("score:")).map((s) => (/raw/.test(s) ? "raw" : "color") as "raw" | "color");
  const judge = [row.reads.judge.map(parseLine)];
  const raw = rawFromPaddle({ title, score, scoreGroups, judge }, master);
  const out = [
    `steps ${row.steps.join(" | ")}`,
    `groups ${scoreGroups.join(",")}`,
    `cross ${JSON.stringify(crossGroupValues(score, scoreGroups))}`,
    `evidence ${JSON.stringify(evidenceScoreValues(score))}`,
    `judgePool ${JSON.stringify(mergeReads(judge.flatMap((l) => parseJudgeReads(l))))}`,
    `result ex=${raw?.exScore.value} cand=${JSON.stringify(raw?.exCandidates)} notes=${raw?.notes}`,
  ];
  writeFileSync("internal/lab/replay.txt", out.join("\n"));
});
