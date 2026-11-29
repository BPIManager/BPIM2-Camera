import type { RawResult } from "@/types/domain";
import { matchChart } from "@/lib/songs/matcher";
import { resolveChart } from "@/lib/songs/resolver";
import type { SongMasterEntry } from "@/types/songs";
import { decideExScore } from "./consensus/engine";
import type { Observations, JudgeRead, OcrToken } from "@/types/recognition";
import { isReliableGr } from "./judgeRead";
import { editDistance } from "@/lib/songs/normalize";
import { guessTitle } from "./fromTokens";
import { voteScore } from "./scoreVote";
import { parseChartHints } from "./tokens";

/**
 * 曲名帯のトークンとスコア枠の読み取り結果から結果を組み立てる。
 * EX は複数回の読み取りが一致し、かつ譜面のノーツ数から見て範囲内のときだけ確定する。
 */
export function rawFromRegions(
  titleTokens: readonly OcrToken[],
  scoreReadings: readonly (readonly string[])[],
  master: readonly SongMasterEntry[],
  /** 日本語 OCR で読んだ曲名の 1 行（文字ごとに分かれたトークンを連結したもの） */
  japaneseTitle?: string,
  /** スコア欄以外の独立した読み（ジャッジ表・DJ LEVEL 行の差分・ベストとの差分）。あれば合意で EX を決める */
  extras?: Omit<Observations, "notes" | "score">,
  /** true なら、独立した読みの合意でしか EX を確定しない（スコア欄の読みだけの多数決では確定しない） */
  requireConsensus = false,
  /** 前処理の違う複数の読みで、確度の高い読みが一致した値。合意がないときの代わりに、1 つに決まれば採る */
  crossValues: readonly number[] = [],
  /** 判定表の枠で読めた数字すべて。PG・GR の組み合わせから EX を作り、スコア欄の読みと 1 桁違い以内なら裏付けにする */
  judgePool: readonly JudgeRead[] = [],
  /** 複数の読みが指している値（確度の合算が高いもの。前処理の種類は問わない）。PG と矛盾しないときだけ採る */
  strongValues: readonly number[] = [],
  /** 曲名の枠に写っていた文字の行（アーティスト名の候補）。曲データのアーティスト名との照合と、総合点の照合に使う */
  artistTexts: readonly string[] = [],
  /** スコア欄の読みの値 → 最も高い確度（0〜100）。判定表から作った値で上書きしてよいかの判断に使う */
  scoreConfidence: ReadonlyMap<number, number> = new Map(),
): RawResult | null {
  const hints = parseChartHints(titleTokens);
  const titleText = japaneseTitle?.trim() || guessTitle(titleTokens);
  // レベルの読み違い（II を 1 と読むなど）に備え、確定しなければレベルを外して照合し直す
  let match = matchChart(master, { ...hints, titleText, artistTexts });
  if (!match.confident) {
    // 1) ノーツ数が読めていれば、レベルを外して（難易度＋ノーツ数＋曲名）で絞る。2) それも外れたら、レベルとノーツ数を外して曲名で絞る
    const attempts = [
      ...(hints.notes !== null ? [{ ...hints, level: null }] : []),
      ...(titleText || artistTexts.length > 0 ? [{ ...hints, level: null, notes: null }] : []),
    ];
    for (const a of attempts) {
      const relaxed = matchChart(master, { ...a, titleText, artistTexts });
      if (relaxed.confident) {
        match = relaxed;
        break;
      }
    }
  }
  // 3) それでも決まらなければ、絞り込まずに総合点で選ぶ（レベル・ノーツ数の 1 文字の読み違いで正解が消えないように。#58）
  if (!match.confident && artistTexts.length > 0) {
    const loose = resolveChart(artistTexts, master);
    if (loose.confident && loose.entry) match = { candidates: [{ entry: loose.entry, score: 1 }], confident: true };
  }
  // 曲名の弱い一致で範囲を狭めると正しい EX まで除外するので、確定した譜面のノーツ数だけを使う
  const notes = hints.notes ?? (match.confident ? match.candidates[0].entry.notes : null);
  const vote = voteScore(scoreReadings, notes);
  // 独立した読みが 2 つ以上そろえば合意で決める。足りなければ従来どおり、スコア欄の多数決だけで判断する
  const consensus =
    notes !== null && extras
      ? decideExScore({ notes, score: [...new Set(scoreReadings.flatMap((r) => r.map(Number).filter((n) => Number.isInteger(n))))], ...extras })
      : null;
  const scoreNumbers = [...new Set(scoreReadings.flatMap((rd) => rd.map(Number).filter((n) => Number.isInteger(n))))];
  const fallback =
    notes === null
      ? []
      : [
          ...new Set([
            ...crossValues.filter((v) => v >= 100 && v <= notes * 2),
            ...strongValues.filter((v) => v >= 100 && v <= notes * 2 && consistentWithPg(v, notes, judgePool)),
            ...approximatePairs(judgePool, notes, scoreNumbers, scoreConfidence, scoreReadings),
          ]),
        ];
  const decided = consensus?.status === "confirmed" ? consensus.value : requireConsensus ? (fallback.length === 1 ? fallback[0] : null) : vote.value;
  // 歯止め: スコア欄が、ある値を何度も確かに読んでいる（strongValues）のに、別の値に決まりそうなら決めない。
  // 判定表の誤読から作った値が、確かなスコア欄の読みに競り勝つのを防ぐ（#3）
  const guarded = decided !== null && strongValues.length === 1 && strongValues[0] !== decided ? null : decided;
  // 最後の歯止め（#57）: 疑わしい値では確定せず、候補として出してユーザーに選んでもらう
  // スコア欄以外の独立した読みが 2 つ以上そろって指す値は、スコア欄の読みの競り合いでは疑わない
  const independent = consensus?.status === "confirmed" && (consensus.ranked.find((c) => c.value === guarded)?.sources.filter((s) => s !== "score").length ?? 0) >= 2;
  const doubt = guarded === null ? null : doubtfulEx(guarded, notes, independent ? [] : scoreReadings);
  const exValue = doubt ? null : guarded;
  const exCandidates = exValue !== null ? [] : [...new Set([...(doubt ?? []), ...(consensus?.ranked.map((c) => c.value) ?? []), ...vote.candidates])].slice(0, 3);
  if (hints.difficulty === null && hints.notes === null && titleText === null && vote.candidates.length === 0) return null;

  // 譜面が確定していれば、読み取った生の値（レベルの読み違いなど）ではなく、特定した譜面の値を返す
  const chart = match.confident ? match.candidates[0].entry : null;
  return {
    playStyle: chart?.playStyle ?? hints.playStyle,
    difficulty: chart?.difficulty ?? hints.difficulty,
    level: chart?.level ?? hints.level,
    notes: chart?.notes ?? hints.notes,
    titleText: chart?.title ?? titleText,
    exScore: exValue !== null ? { value: exValue, confidence: consensus?.status === "confirmed" ? 0.97 : 0.9 } : { value: null, confidence: exCandidates.length ? 0.3 : 0 },
    bestExScore: null,
    judge: extras?.judge?.pg !== undefined && extras.judge.gr !== undefined ? { pgreat: extras.judge.pg, great: extras.judge.gr, good: extras.judge.gd ?? 0, bad: extras.judge.bd ?? 0, poor: extras.judge.poor ?? 0, fast: null, slow: null } : null,
    missCount: null,
    bestMissCount: null,
    clearType: null,
    bestClearType: null,
    djLevel: null,
    useOption: null,
    isNewRecord: false,
    exCandidates,
  };
}

/** 難易度・レベル・ノーツ数の読み取りだけで譜面が 1 件に絞れるか。絞れれば日本語 OCR は不要 */
export function chartResolvedByHints(titleTokens: readonly OcrToken[], master: readonly SongMasterEntry[]): boolean {
  const hints = parseChartHints(titleTokens);
  if (hints.notes === null || hints.difficulty === null || hints.level === null) return false;
  return matchChart(master, { ...hints, titleText: null }).confident;
}

/** 判定表の PG・GR の組から EX を作るとき、PG の読みに求める確度（0〜100） */
export const MIN_PAIR_PG_CONFIDENCE = 70;

/** これ未満のノーツ数の譜面でだけ、2 桁の EX を確定してよい */
const TWO_DIGIT_EX_MAX_NOTES = 50;

/**
 * 確定しようとする EX が疑わしければ、候補（確定値と、競り合う値）を返す。疑わしくなければ null。
 * - 100 未満（先頭の桁落ちの読み。cap/20261126113732 は 3365 を 21 と確定した）。ノーツ数が 50 未満の譜面は除く
 * - 1 文字違いの別の値が、スコア欄の読みで 2 回以上、かつ確定値以上の回数読まれている（r2/a1184e0c は 2909 と 2989 が競り合っていた）
 */
export function doubtfulEx(ex: number, notes: number | null, readings: readonly (readonly string[])[]): number[] | null {
  if (ex < 100 && !(notes !== null && notes < TWO_DIGIT_EX_MAX_NOTES)) return [ex];
  const counts = new Map<string, number>();
  for (const rd of readings) for (const v of new Set(rd)) counts.set(v, (counts.get(v) ?? 0) + 1);
  const ev = String(ex);
  const own = counts.get(ev) ?? 0;
  const rivals = [...counts].filter(([v, n]) => v !== ev && n >= 2 && n >= own && v.length === ev.length && editDistance(v, ev) === 1).map(([v]) => Number(v));
  return rivals.length > 0 ? [ex, ...rivals] : null;
}

/** スコア欄の読みがこの確度以上なら、判定表から作った 1 桁違いの値で上書きしない（判定表の誤読のほうを疑う） */
export const TRUSTED_SCORE_CONFIDENCE = 95;

/**
 * 判定表で読めた数字から PG・GR の組（EX = PG×2＋GR）を作り、スコア欄の読みと 1 桁違い以内のものを返す。偶然の一致を避けるため、PG＋GR はノーツ数の 90〜100%、PG > GR を条件にする。
 * 判定表の数字は小さく読み違えやすいので、1 桁違いの相手のスコア欄の読みが十分に確か（TRUSTED_SCORE_CONFIDENCE 以上）なら、その値は採らない（実機で 2829 を 2827 と誤確定した #3）。
 */
export function approximatePairs(
  pool: readonly JudgeRead[],
  notes: number,
  scores: readonly number[],
  scoreConfidence: ReadonlyMap<number, number> = new Map(),
  /**
   * スコア欄の読み（前処理ごと）。3 回以上読んでいるのに、1 桁違い以内の値が 1 回の読みにしか出ていなければ採らない
   * （読みがばらばらなときの 1 回だけの読みは、誤読と区別できない。読みが 1〜2 回なら、従来どおり 1 回でも採る）
   */
  readings?: readonly (readonly string[])[],
): number[] {
  const out = new Set<number>();
  for (const pgRead of pool) {
    for (const grRead of pool) {
      const pg = pgRead.n;
      const gr = grRead.n;
      const sum = pg + gr;
      if (pg < 100 || pg <= gr || !isReliableGr(grRead) || sum > notes || sum < notes * 0.9) continue;
      // PG の読みが不確かなら組み合わせない（1660 を 1668・156 を 158 と読み、合計がたまたまノーツ数に合った #60）
      if (pgRead.conf < MIN_PAIR_PG_CONFIDENCE) continue;
      const ex = pg * 2 + gr;
      const near = scores.filter((s) => editDistance(String(s), String(ex)) <= 1);
      if (near.length === 0) continue;
      // スコア欄が別の値を確かに読んでいれば、判定表の誤読とみなす
      if (near.some((s) => s !== ex && (scoreConfidence.get(s) ?? 0) >= TRUSTED_SCORE_CONFIDENCE)) continue;
      if (readings && readings.filter((rd) => rd.length > 0).length >= 3 && readings.filter((rd) => rd.some((v) => editDistance(v, String(ex)) <= 1)).length < 2) continue;
      // 1 桁違いのスコア欄の値が、2 回以上の読みで同じに読めていれば、判定表の値ではなく、その値を採る
      // （判定表は、その値を 1 桁違いで裏付けている。060306: スコア欄 3953 を 2 回・判定表の GR の誤読で 3952）
      const repeated = readings ? near.filter((s) => s !== ex && String(s).length === String(ex).length && readings.filter((rd) => rd.includes(String(s))).length >= 2) : [];
      if (repeated.length === 1) {
        out.add(repeated[0]!);
        continue;
      }
      out.add(ex);
    }
  }
  return [...out];
}

/**
 * EX が、読めた PG と矛盾しないか。PG（確度 80 以上で最大の数字）から GR を逆算し、PG＋GR がノーツ数の 90〜100% に収まるか見る。
 * PG が読めていなければ、確かめようがないので矛盾なしとする。
 */
export function consistentWithPg(ex: number, notes: number, pool: readonly JudgeRead[]): boolean {
  const pg = pool.filter((r) => r.conf >= 80 && r.n >= 100).sort((a, b) => b.n - a.n)[0];
  if (!pg) return true;
  const gr = ex - pg.n * 2;
  const sum = pg.n + gr;
  return gr >= 0 && sum <= notes && sum >= notes * 0.9;
}
