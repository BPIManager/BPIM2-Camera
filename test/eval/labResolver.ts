import { editDistance, normalizeTitle, titleSimilarity } from "@/lib/songs/normalize";
import type { Difficulty } from "@/types/domain";
import type { OcrLine } from "@/types/recognition";
import type { SongMasterEntry } from "@/types/songs";

/**
 * 実験: 曲名の枠の読みから、譜面を総合点で選ぶ。難易度・レベル・ノーツ数で絞り込まず（読み違いで正解が消えないように）、
 * 曲名・アーティスト名・難易度・レベル・ノーツ数の一致を足し合わせ、1 位と 2 位の差で確定する
 */
const DIFFICULTIES: Difficulty[] = ["BEGINNER", "NORMAL", "HYPER", "ANOTHER", "LEGGENDARIA"];
const META = /NOTES?|ANOTHER|HYPER|NORMAL|LEGGENDARIA|BEGINNER|^\s*(SP|DP)\b/i;
/** OCR が数字と取り違えやすい文字 */
const CONFUSE: Record<string, string> = { O: "0", o: "0", D: "0", Q: "0", I: "1", l: "1", "|": "1", i: "1", L: "1", Z: "2", z: "2", B: "8", S: "5", s: "5", G: "6", g: "9", T: "7", b: "6" };
const digitsOf = (s: string) => [...s].map((c) => CONFUSE[c] ?? c).join("").replace(/\D/g, "");

export interface ResolverWeights {
  title: number;
  artist: number;
  difficulty: number;
  level: number;
  notes: number;
  /** 1 位と 2 位の点差がこれ以上なら確定 */
  margin: number;
  /** 曲名の類似度がこれ未満なら、点差があっても確定しない（難易度などだけで決めない） */
  minTitle: number;
}

export const DEFAULT_WEIGHTS: ResolverWeights = { title: 3, artist: 1, difficulty: 1, level: 1, notes: 1.5, margin: 0.9, minTitle: 0.45 };

export interface ChartHintsSoft {
  difficulty: Difficulty | null;
  /** レベルの位置で読めた数字（崩れていてもそのまま）。読めなければ null */
  levelText: string | null;
  /** ノーツ数の位置で読めた数字。読めなければ null */
  notesText: string | null;
  dp: boolean;
}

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

export function softHints(lines: readonly OcrLine[]): ChartHintsSoft {
  const text = lines.map((l) => l.text).join(" ").toUpperCase();
  let difficulty: Difficulty | null = null;
  let levelText: string | null = null;
  // 行ごとに、難易度の語に最も近い部分を探す（「ANOTNERII」「WEGGENDARIA」など、崩れや前後のゴミを許す）
  let bestRatio = Infinity;
  for (const line of lines.map((l) => l.text.toUpperCase())) {
    for (const d of DIFFICULTIES) {
      const f = approxFind(line, d);
      const ratio = f.dist / d.length;
      if (ratio <= 0.3 && ratio < bestRatio) {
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

function levelScore(read: string | null, level: number): number {
  if (read === null) return 0.5;
  const t = String(level);
  if (read === t) return 1;
  // 「12」の 1 が欠けて「2」など
  if (t.endsWith(read) || t.startsWith(read)) return 0.6;
  return 0;
}

function notesScore(read: string | null, notes: number): number {
  if (read === null) return 0.5;
  const t = String(notes);
  if (read === t) return 1;
  if (read.length === t.length && editDistance(read, t) === 1) return 0.6;
  if (read.length >= 3 && (t.startsWith(read) || t.endsWith(read))) return 0.6;
  return 0;
}

export interface ResolveOutcome {
  entry: SongMasterEntry | null;
  confident: boolean;
  top: { entry: SongMasterEntry; total: number; title: number }[];
}

export function resolveChart(lines: readonly OcrLine[], master: readonly SongMasterEntry[], w: ResolverWeights = DEFAULT_WEIGHTS): ResolveOutcome {
  const hints = softHints(lines);
  const texts = lines.map((l) => l.text.trim()).filter((t) => t && !META.test(t) && normalizeTitle(t).length >= 1);
  const playStyle = hints.dp ? "DP" : "SP";
  const titleCache = new Map<string, number>();
  const sim = (title: string) => {
    let v = titleCache.get(title);
    if (v === undefined) {
      const nt = normalizeTitle(title);
      v = 0;
      for (const t of texts) {
        const nl = normalizeTitle(t);
        let s = titleSimilarity(t, title);
        // 行の中に曲名がそのまま入っている（前後にゴミが付いた読み）
        if (nt.length >= 4 && nl.includes(nt)) s = Math.max(s, 0.95);
        v = Math.max(v, s);
      }
      titleCache.set(title, v);
    }
    return v;
  };
  const artistSim = (artist: string | undefined) => {
    if (!artist || normalizeTitle(artist).length < 3) return 0;
    const best = Math.max(0, ...texts.map((t) => titleSimilarity(t, artist)));
    return best >= 0.6 ? best : 0;
  };
  const scored = master
    .filter((s) => s.playStyle === playStyle)
    .map((entry) => {
      const title = sim(entry.title);
      const total =
        w.title * title +
        w.artist * artistSim((entry as SongMasterEntry & { artist?: string }).artist) +
        w.difficulty * (hints.difficulty === null ? 0.5 : hints.difficulty === entry.difficulty ? 1 : 0) +
        w.level * levelScore(hints.levelText, entry.level) +
        w.notes * notesScore(hints.notesText, entry.notes);
      return { entry, total, title };
    })
    .sort((a, b) => b.total - a.total);
  const top = scored.slice(0, 3);
  // 同じ曲名・同じ譜面の重複登録（表記ゆれ）は、2 位として数えない
  const first = top[0];
  const second = scored.find((x) => x !== first && !(normalizeTitle(x.entry.title) === normalizeTitle(first!.entry.title) && x.entry.difficulty === first!.entry.difficulty && x.entry.notes === first!.entry.notes));
  const confident = !!first && first.title >= w.minTitle && first.total - (second?.total ?? 0) >= w.margin;
  return { entry: first?.entry ?? null, confident, top };
}
