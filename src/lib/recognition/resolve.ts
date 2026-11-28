import type { ChartRef, RawResult } from "@/types/domain";
import { isExScoreInRange, verifyExScore, verifyJudgeTotal } from "@/lib/domain/score";
import { matchChart } from "@/lib/songs/matcher";
import type { SongMasterEntry } from "@/types/songs";

import type { ResolveIssue, Resolution } from "@/types/recognition";
export function toChartRef(e: SongMasterEntry): ChartRef {
  return {
    songId: e.songId,
    title: e.title,
    playStyle: e.playStyle,
    difficulty: e.difficulty,
    level: e.level,
    notes: e.notes,
  };
}

/** 読み取り結果を曲マスタと照合し、EX スコアを検算する。☆の高低は問わない */
export function resolveResult(
  raw: RawResult,
  master: readonly SongMasterEntry[],
  aliases: ReadonlyMap<string, number> = new Map(),
): Resolution {
  const issues: ResolveIssue[] = [];

  const aliased = raw.titleText ? aliases.get(raw.titleText) : undefined;
  const aliasEntry = aliased !== undefined ? master.find((s) => s.songId === aliased) : undefined;
  const outcome = aliasEntry
    ? { candidates: [{ entry: aliasEntry, score: 1 }], confident: true }
    : matchChart(master, raw);

  const top = outcome.candidates[0]?.entry ?? null;
  if (!top) issues.push("song-not-found");
  else if (!outcome.confident) issues.push("song-ambiguous");

  const ex = raw.exScore.value;
  if (ex === null) issues.push("ex-missing");
  else {
    if (top && !isExScoreInRange(ex, top.notes)) issues.push("ex-out-of-range");
    if (raw.judge && !verifyExScore(ex, raw.judge)) issues.push("ex-mismatch");
  }
  if (top && raw.judge && !verifyJudgeTotal(raw.judge, top.notes)) issues.push("judge-total-mismatch");

  return {
    chart: outcome.confident && top ? toChartRef(top) : null,
    candidates: outcome.candidates,
    exScore: ex,
    exCandidates: raw.exCandidates ?? [],
    issues,
    autoConfirm: issues.length === 0,
  };
}
