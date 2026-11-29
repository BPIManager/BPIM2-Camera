import type { Difficulty } from "@/types/domain";
import type { LooseChartHints, ResolveOutcome, ResolverWeights, SongMasterEntry } from "@/types/songs";
import { editDistance, normalizedSimilarity, normalizeTitle } from "./normalize";

/**
 * 総合点の照合。matchChart は難易度・レベル・ノーツ数で絞り込んでから曲名で選ぶので、1 文字の読み違い（「12」を「2」など）で正解が候補から消える。
 * ここでは絞り込まず、曲名・アーティスト名・難易度・レベル・ノーツ数の一致を足し合わせ、1 位と 2 位の点差で確定する（#58）。
 * matchChart で決まらなかったときだけ使う。
 */

const DIFFICULTIES: Difficulty[] = ["BEGINNER", "NORMAL", "HYPER", "ANOTHER", "LEGGENDARIA"];
/** 曲名・アーティスト名の候補から外す行（難易度・ノーツ数の行） */
const META = /NOTES?|ANOTHER|HYPER|NORMAL|LEGGENDARIA|BEGINNER|^\s*(SP|DP)\b/i;
/** OCR が数字と取り違えやすい文字 */
const CONFUSE: Record<string, string> = { O: "0", o: "0", D: "0", Q: "0", I: "1", l: "1", "|": "1", i: "1", L: "1", Z: "2", z: "2", B: "8", S: "5", s: "5", G: "6", g: "9", T: "7", b: "6" };
const digitsOf = (s: string) => [...s].map((c) => CONFUSE[c] ?? c).join("").replace(/\D/g, "");
/** 行の中に曲名がそのまま入っていれば（前後にゴミが付いた読み）、この類似度とみなす */
const CONTAINED_SIMILARITY = 0.95;
const ARTIST_MIN_SIMILARITY = 0.6;
/** 難易度の語に近いとみなす、編集距離 ÷ 語の長さの上限 */
const DIFFICULTY_MAX_RATIO = 0.3;

/** 点差の条件は 0.4・0.6・0.9・1.2 を比べて、0.6 が最もよかった（正解つき 174 件） */
export const DEFAULT_RESOLVER_WEIGHTS: ResolverWeights = { title: 3, artist: 1, difficulty: 1, level: 1, notes: 1.5, margin: 0.6, minTitle: 0.45 };

/** text の中で word に最も近い部分（長さ ±2）。編集距離と、その部分の終わりの位置 */
function approxFind(text: string, word: string): { dist: number; end: number } {
  let best = { dist: Infinity, end: -1 };
  for (let i = 0; i < text.length; i++)
    for (let len = word.length - 2; len <= word.length + 2; len++) {
      if (len < 3 || i + len > text.length) continue;
      const d = editDistance(text.slice(i, i + len), word);
      if (d < best.dist) best = { dist: d, end: i + len };
    }
  return best;
}

/** 曲名の枠の行から、難易度・レベル・ノーツ数を崩れを許して拾う（「ANOTNERII」「WEGGENDARIA」「159B NOT」など） */
export function looseChartHints(texts: readonly string[]): LooseChartHints {
  const upper = texts.map((t) => t.toUpperCase());
  const text = upper.join(" ");
  let difficulty: Difficulty | null = null;
  let levelText: string | null = null;
  let bestRatio = Infinity;
  for (const line of upper) {
    for (const d of DIFFICULTIES) {
      const f = approxFind(line, d);
      const ratio = f.dist / d.length;
      if (ratio <= DIFFICULTY_MAX_RATIO && ratio < bestRatio) {
        bestRatio = ratio;
        difficulty = d;
        const after = /^\s*([0-9A-Z]{1,2})/.exec(line.slice(f.end));
        const lv = after ? digitsOf(after[1]!) : "";
        levelText = lv && Number(lv) >= 1 && Number(lv) <= 12 ? lv : null;
      }
    }
  }
  const n = /([0-9A-Z]{3,4})\s*NOT/.exec(text) ?? /\b(?:SP|DP)\s*[/I1]?\s*([0-9A-Z]{3,4})\b/.exec(text) ?? /(?:SP|DP)([0-9A-Z]{3,4})/.exec(text);
  const notesText = n ? digitsOf(n[1]!) || null : null;
  return { difficulty, levelText, notesText: notesText && notesText.length >= 3 ? notesText : null, dp: /\bDP\b/.test(text) && !/\bSP\b/.test(text) };
}

/** レベル: 一致 1・桁落ち（「12」を「2」）0.6・不明 0.5・不一致 0 */
function levelScore(read: string | null, level: number): number {
  if (read === null) return 0.5;
  const t = String(level);
  if (read === t) return 1;
  if (t.endsWith(read) || t.startsWith(read)) return 0.6;
  return 0;
}

/** ノーツ数: 一致 1・1 文字違い / 桁落ち 0.6・不明 0.5・不一致 0 */
function notesScore(read: string | null, notes: number): number {
  if (read === null) return 0.5;
  const t = String(notes);
  if (read === t) return 1;
  if (read.length === t.length && editDistance(read, t) === 1) return 0.6;
  if (read.length >= 3 && (t.startsWith(read) || t.endsWith(read))) return 0.6;
  return 0;
}

/** 照合用に、曲名・アーティスト名を正規化しておいた譜面 */
interface PreparedChart {
  entry: SongMasterEntry;
  title: string;
  artist: string;
}

/** 曲データごとに 1 回だけ正規化する（照合は読み取りの段階ごとに呼ばれるので、毎回やり直さない） */
const preparedCache = new WeakMap<readonly SongMasterEntry[], PreparedChart[]>();
function prepare(master: readonly SongMasterEntry[]): PreparedChart[] {
  let p = preparedCache.get(master);
  if (!p) {
    p = master.map((entry) => ({ entry, title: normalizeTitle(entry.title), artist: entry.artist ? normalizeTitle(entry.artist) : "" }));
    preparedCache.set(master, p);
  }
  return p;
}

/** 同じ読みでの照合の結果（曲名の枠の読みは、スコア欄・判定表を読む間は変わらない） */
const outcomeCache = new WeakMap<readonly SongMasterEntry[], Map<string, ResolveOutcome>>();
const OUTCOME_CACHE_SIZE = 8;

/** 同じ曲名・同じ譜面の重複登録（表記ゆれ）か */
const sameChart = (a: PreparedChart, b: PreparedChart) => a.title === b.title && a.entry.difficulty === b.entry.difficulty && a.entry.notes === b.entry.notes;

/** 曲名の枠のすべての行から、譜面を総合点で選ぶ */
export function resolveChart(lines: readonly string[], master: readonly SongMasterEntry[], w: ResolverWeights = DEFAULT_RESOLVER_WEIGHTS): ResolveOutcome {
  const key = `${JSON.stringify(w)}\n${lines.join("\n")}`;
  let cache = outcomeCache.get(master);
  if (!cache) outcomeCache.set(master, (cache = new Map()));
  const hit = cache.get(key);
  if (hit) return hit;
  const outcome = scoreCharts(lines, prepare(master), w);
  if (cache.size >= OUTCOME_CACHE_SIZE) cache.delete(cache.keys().next().value!);
  cache.set(key, outcome);
  return outcome;
}

function scoreCharts(lines: readonly string[], prepared: readonly PreparedChart[], w: ResolverWeights): ResolveOutcome {
  const hints = looseChartHints(lines);
  const texts = lines
    .map((t) => t.trim())
    .filter((t) => t && !META.test(t))
    .map((t) => normalizeTitle(t))
    .filter((t) => t.length >= 1);
  const playStyle = hints.dp ? "DP" : "SP";
  const titleCache = new Map<string, number>();
  const titleScore = (nt: string) => {
    let v = titleCache.get(nt);
    if (v === undefined) {
      v = 0;
      for (const t of texts) {
        const s = normalizedSimilarity(t, nt);
        v = Math.max(v, nt.length >= 4 && t.includes(nt) ? Math.max(CONTAINED_SIMILARITY, s) : s);
      }
      titleCache.set(nt, v);
    }
    return v;
  };
  const artistCache = new Map<string, number>();
  const artistScore = (na: string) => {
    if (na.length < 3) return 0;
    let v = artistCache.get(na);
    if (v === undefined) {
      const best = Math.max(0, ...texts.map((t) => normalizedSimilarity(t, na)));
      v = best >= ARTIST_MIN_SIMILARITY ? best : 0;
      artistCache.set(na, v);
    }
    return v;
  };
  const scored = prepared
    .filter((s) => s.entry.playStyle === playStyle)
    .map((p) => {
      const { entry } = p;
      const title = titleScore(p.title);
      const total =
        w.title * title +
        w.artist * artistScore(p.artist) +
        w.difficulty * (hints.difficulty === null ? 0.5 : hints.difficulty === entry.difficulty ? 1 : 0) +
        w.level * levelScore(hints.levelText, entry.level) +
        w.notes * notesScore(hints.notesText, entry.notes);
      return { p, total, title };
    })
    .sort((a, b) => b.total - a.total);
  const first = scored[0];
  if (!first) return { entry: null, confident: false, top: [] };
  // 同じ曲名・同じ譜面の重複登録は、2 位として数えない
  const second = scored.find((x) => x !== first && !sameChart(x.p, first.p));
  const confident = first.title >= w.minTitle && first.total - (second?.total ?? 0) >= w.margin;
  return { entry: first.p.entry, confident, top: scored.slice(0, 3).map(({ p, total, title }) => ({ entry: p.entry, total, title })) };
}
