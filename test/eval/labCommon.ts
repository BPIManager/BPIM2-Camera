import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { PaddleOcrService, V6_MEDIUM_MODEL, V6_SMALL_MODEL, V6_TINY_MODEL } from "ppu-paddle-ocr";
import type { OcrEngine, OcrImage, OcrLine, OcrTrace } from "@/types/recognition";
import type { SongMasterEntry } from "@/types/songs";
import { toNodeInput } from "./paddleNode";

/** OCR の実験台（ocrLab*.eval.ts）の共通部分。データ・正解・計測つきエンジン・要約 */
const THREADS = Number(process.env.THREADS ?? 4);
const SET = process.env.SET ?? "all";
const MODELS = { tiny: V6_TINY_MODEL, small: V6_SMALL_MODEL, medium: V6_MEDIUM_MODEL } as const;
export type ModelName = keyof typeof MODELS;

export interface Timing {
  calls: number;
  detect: number;
  recognize: number;
  pixels: number;
}

export interface LabSample {
  id: string;
  files: Record<"score" | "title" | "judge", string>;
}

export interface Truth {
  ex: number | null;
  songId: number | null;
}

/** 撮影時の切り出しと、R2 の学習サンプル */
export function labSamples(set = SET): LabSample[] {
  const out: LabSample[] = [];
  if (set === "all" || set === "r2")
    for (const u of readdirSync("internal/r2samples"))
      for (const id of readdirSync(path.join("internal/r2samples", u))) {
        const dir = path.join("internal/r2samples", u, id);
        if (!existsSync(path.join(dir, "score.jpg"))) continue;
        out.push({ id: `r2/${id.slice(0, 8)}`, files: { score: path.join(dir, "score.jpg"), title: path.join(dir, "title.jpg"), judge: path.join(dir, "judge.jpg") } });
      }
  if (set === "all" || set === "cap")
    for (const f of readdirSync("internal/captures").filter((f) => f.endsWith("_score.jpg")).sort()) {
      const id = f.slice(0, -"_score.jpg".length);
      out.push({ id: `cap/${id}`, files: { score: `internal/captures/${id}_score.jpg`, title: `internal/captures/${id}_title.jpg`, judge: `internal/captures/${id}_judge.jpg` } });
    }
  return out;
}

/**
 * 2 値（0 / 255）の画像なら、黒い画素の外接矩形（少し広げる）。黒がなければ null、2 値でなければ undefined
 */
export function maskBox(image: { data: Uint8ClampedArray | Uint8Array; width: number; height: number }): { x: number; y: number; width: number; height: number } | null | undefined {
  const { data, width: w, height: h } = image;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0, p = 0; p < data.length; i++, p += 4) {
    const v = data[p];
    if (v !== 0 && v !== 255) return undefined;
    if (v === 0) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const ph = Math.round((y1 - y0 + 1) * 0.3);
  const x = Math.max(0, x0 - ph);
  const y = Math.max(0, y0 - ph);
  return { x, y, width: Math.min(w, x1 + ph + 1) - x, height: Math.min(h, y1 + ph + 1) - y };
}

/**
 * OCR の結果のキャッシュ（画像の中身・モデル・設定ごと）。かかった推論時間も持ち、再生したときも時間として数える。
 * 照合や確定のロジックだけを変えた実験を、OCR をやり直さずに何度でも回すため
 */
export interface OcrCache {
  file: string;
  map: Map<string, { lines: OcrLine[]; d: number; r: number }>;
}

export function loadCache(name: string): OcrCache {
  const file = `internal/lab/cache-${name}.json`;
  const map = new Map(existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as [string, { lines: OcrLine[]; d: number; r: number }][]) : []);
  return { file, map };
}

export function saveCache(cache: OcrCache) {
  writeFileSync(cache.file, JSON.stringify([...cache.map]));
}

function imageHash(image: OcrImage): string {
  const h = createHash("sha1");
  if (image instanceof ArrayBuffer) h.update(new Uint8Array(image));
  else {
    h.update(`${image.width}x${image.height}`);
    h.update(new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength));
  }
  return h.digest("hex");
}

/** 呼び出し回数と、検出・認識の時間を測るエンジン */
export async function createLabEngine(model: ModelName, timing: Timing, opts: { recognize?: Record<string, unknown>; detMax?: number; recOnlyMasks?: boolean; cache?: OcrCache } = {}) {
  const s = new PaddleOcrService({
    model: MODELS[model],
    processing: { engine: "canvas-native" },
    session: { intraOpNumThreads: THREADS, interOpNumThreads: 1 },
    ...(opts.detMax ? { detection: { maxSideLength: opts.detMax } } : {}),
  });
  await s.initialize();
  const svc = s as unknown as { detector: Record<string, (...a: unknown[]) => Promise<unknown>>; recognitor: Record<string, (...a: unknown[]) => Promise<unknown>> };
  const wrap = (o: Record<string, (...a: unknown[]) => Promise<unknown>>, key: string, slot: "detect" | "recognize") => {
    const fn = o[key].bind(o);
    o[key] = async (...a: unknown[]) => {
      const t = performance.now();
      try {
        return await fn(...a);
      } finally {
        timing[slot] += performance.now() - t;
      }
    };
  };
  wrap(svc.detector, "run", "detect");
  wrap(svc.recognitor, "run", "recognize");
  const dict = (s as unknown as { options: { recognition: { charactersDictionary: string[] } } }).options.recognition.charactersDictionary;
  const engine: OcrEngine & { destroy(): Promise<void>; service: PaddleOcrService } = {
    service: s,
    async readLines(image: OcrImage) {
      timing.calls++;
      if (!(image instanceof ArrayBuffer)) timing.pixels += image.width * image.height;
      const key = opts.cache ? `${model}|${opts.detMax ?? ""}|${opts.recOnlyMasks ? 1 : 0}|${JSON.stringify(opts.recognize ?? {})}|${imageHash(image)}` : null;
      const hit = key ? opts.cache!.map.get(key) : undefined;
      if (hit) {
        timing.detect += hit.d;
        timing.recognize += hit.r;
        return hit.lines;
      }
      const d0 = timing.detect;
      const r0 = timing.recognize;
      const lines = await ocr(image);
      if (key) opts.cache!.map.set(key, { lines, d: timing.detect - d0, r: timing.recognize - r0 });
      return lines;
    },
    destroy: () => s.destroy(),
  };
  async function ocr(image: OcrImage): Promise<OcrLine[]> {
    {
      // 色で抜き出した画像（白地に黒の 2 値）は、黒い画素の外接矩形を 1 つの枠として、検出を省いて認識だけ行う
      const box = opts.recOnlyMasks && !(image instanceof ArrayBuffer) ? maskBox(image) : undefined;
      if (box === null) return [];
      if (box) {
        const res = (await svc.recognitor.run(toNodeInput(image), [box], dict, "per-box", { noCache: true, ...(opts.recognize ?? {}) })) as { text: string; confidence: number; box: OcrLine["box"] }[];
        return res.filter((r) => r.text).map((r) => ({ text: r.text, confidence: r.confidence * 100, box: r.box }));
      }
      const r = (await s.recognize(toNodeInput(image) as ArrayBuffer, { noCache: true, ...(opts.recognize ?? {}) } as never)) as unknown as { lines: { text: string; confidence: number; box: OcrLine["box"] }[][] };
      const out: OcrLine[] = [];
      for (const row of r.lines) for (const it of row) out.push({ text: it.text, confidence: it.confidence * 100, box: it.box });
      return out;
    }
  }
  return engine;
}

export function loadTruth(): Record<string, Truth> {
  return existsSync("internal/lab/truth.json") ? JSON.parse(readFileSync("internal/lab/truth.json", "utf8")) : {};
}

export interface LabRow {
  id: string;
  ms: number;
  calls: number;
  detect: number;
  recognize: number;
  ex: number | null;
  exCandidates: number[];
  songId: number | null;
  song: string | null;
  steps: string[];
  resolvedAt: OcrTrace["resolvedAt"];
  /** 各段階の読み（分析用）。段階の名前 → 読んだ行 */
  reads?: { title: string[]; score: string[][]; judge: string[] };
}

/** 正解と比べた要約。EX は「正しく確定 / 誤確定 / 未確定」、曲は「正しい / 誤り / 未確定」 */
export function summarize(label: string, rows: readonly LabRow[], truth: Record<string, Truth>) {
  const n = rows.length;
  const avg = (f: (r: LabRow) => number) => rows.reduce((a, r) => a + f(r), 0) / Math.max(1, n);
  const t = rows.filter((r) => truth[r.id]?.ex != null);
  const exOk = t.filter((r) => r.ex === truth[r.id]!.ex).length;
  const exBad = t.filter((r) => r.ex !== null && r.ex !== truth[r.id]!.ex).length;
  const ts = rows.filter((r) => truth[r.id]?.songId != null);
  const songOk = ts.filter((r) => r.songId === truth[r.id]!.songId).length;
  const songBad = ts.filter((r) => r.songId !== null && r.songId !== truth[r.id]!.songId).length;
  const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
  const p = (q: number) => sorted[Math.min(n - 1, Math.floor(q * n))] ?? 0;
  return {
    label,
    n,
    msAvg: Math.round(avg((r) => r.ms)),
    msP50: Math.round(p(0.5)),
    msP90: Math.round(p(0.9)),
    calls: Number(avg((r) => r.calls).toFixed(2)),
    infMs: Math.round(avg((r) => r.detect + r.recognize)),
    infP90: Math.round(rows.map((r) => r.detect + r.recognize).sort((a, b) => a - b)[Math.min(n - 1, Math.floor(0.9 * n))] ?? 0),
    detMs: Math.round(avg((r) => r.detect)),
    recMs: Math.round(avg((r) => r.recognize)),
    exTruth: t.length,
    exOk,
    exBad,
    exNone: t.length - exOk - exBad,
    exConfirmedAll: rows.filter((r) => r.ex !== null).length,
    songTruth: ts.length,
    songOk,
    songBad,
  };
}

export function writeLab(label: string, rows: LabRow[], truth: Record<string, Truth>, note = "") {
  mkdirSync("internal/lab", { recursive: true });
  writeFileSync(`internal/lab/${label}.json`, JSON.stringify(rows, null, 1));
  const notesFile = "internal/lab/notes.json";
  const notes = existsSync(notesFile) ? JSON.parse(readFileSync(notesFile, "utf8")) : {};
  notes[label] = note;
  writeFileSync(notesFile, JSON.stringify(notes, null, 1));
  const s = summarize(label, rows, truth);
  const header = "label\tn\tmsAvg\tmsP50\tmsP90\tcalls\tinfMs\tinfP90\tdetMs\trecMs\texTruth\texOk\texBad\texNone\texConfirmedAll\tsongTruth\tsongOk\tsongBad\tnote\n";
  if (!existsSync("internal/lab/summary.tsv")) writeFileSync("internal/lab/summary.tsv", header);
  appendFileSync("internal/lab/summary.tsv", [s.label, s.n, s.msAvg, s.msP50, s.msP90, s.calls, s.infMs, s.infP90, s.detMs, s.recMs, s.exTruth, s.exOk, s.exBad, s.exNone, s.exConfirmedAll, s.songTruth, s.songOk, s.songBad, note].join("\t") + "\n");
  return s;
}


/** 評価用の曲データ。本番の曲データ（API）と同じく、アーティスト名を付ける（internal/artists.local.json の曲名 → アーティスト名） */
export function loadLabMaster(): SongMasterEntry[] {
  const songs = JSON.parse(readFileSync("internal/master.local.json", "utf8")).songs as SongMasterEntry[];
  if (!existsSync("internal/artists.local.json")) return songs;
  const artists = JSON.parse(readFileSync("internal/artists.local.json", "utf8")) as Record<string, string>;
  return songs.map((s) => (artists[s.title] ? { ...s, artist: artists[s.title] } : s));
}
