import type { RawResult } from "@/types/domain";
import type { SongMasterEntry } from "@/types/songs";
import { isolateDigitRow } from "../ocr/isolate";
import { maskVariant } from "../ocr/preprocess";
import type { Variant, OcrStep, OcrTrace, Recognizer, RecognizeInput, OcrEngine, OcrImage, OcrLine, PaddleRecognizerOptions } from "@/types/recognition";
import { logOcr, toTrace } from "@/lib/debug/ocrLog";
import { resolveResult } from "../resolve";
import { rawFromPaddle } from "./fromPaddle";
import { deskewBitmap, estimateBitmapTilt, MIN_TILT, rotateBitmap } from "./deskewBitmap";

/** スコア欄・判定表を読む 1 段階 */
type Pass = { kind: "score"; width: number; mask: Variant | null; isolate?: boolean; deskew?: boolean; /** cyanAdaptive で残す明るさの上位の割合 */ top?: number } | { kind: "judge"; width: number; deskew?: boolean };

/**
 * スコア欄・判定表を読む段階。EX が確定した時点で残りを省く。スコア欄は水色の数字だけを色で抜き出して読み（左隣の前回スコアや背景を除く）、決まらなければ緩い条件・元の画像で読み直す。
 * 判定表は小さい数字なので、決まらなければ拡大率を上げて読み直す。
 */
export const PASSES: Record<string, Pass> = {
  // 軽くて正しく読める 2 段階を先に読む。色の抜き出しと元の画像は前処理が違うので、読みが一致すれば裏付けになる（#59）。
  // 色の抜き出しは、画像ごとにしきい値を決める（固定のしきい値の cyan400 より、最上位の値が正しい件数が 86 → 143。#60）。
  // 同じ前処理の読みどうしの一致は誤りやすいので、この前処理の段階は 1 つだけにする
  adaptive300: { kind: "score", width: 300, mask: "cyanAdaptive" },
  cyan400: { kind: "score", width: 400, mask: "cyanFill" },
  raw300: { kind: "score", width: 300, mask: null },
  judge700: { kind: "judge", width: 700 },
  cyan: { kind: "score", width: 700, mask: "cyanFill" },
  // 数字の列だけを残す（NEW RECORD のバッジなど、数字に接した水色の塊を除く）
  isolate: { kind: "score", width: 700, mask: "cyanFill", isolate: true },
  // 既定の段階からは外した（画像ごとのしきい値を入れたあとは、外しても確定の件数が変わらない。#60）
  loose: { kind: "score", width: 700, mask: "cyanFillLoose" },
  raw400: { kind: "score", width: 400, mask: null },
  judge1200: { kind: "judge", width: 1200 },
  // 既定の段階からは外した（1 回 267 ms と最も重く、外しても確定の件数は減らない。#59）
  judge1600: { kind: "judge", width: 1600 },
  // 傾きを直して読み直す（斜めに撮った写真）。傾きが小さければ省く
  scoreDeskew: { kind: "score", width: 700, mask: "cyanFill", deskew: true },
  judgeDeskew: { kind: "judge", width: 1200, deskew: true },
};
export const DEFAULT_PLAN = ["adaptive300", "raw300", "judge700", "cyan", "isolate", "raw400", "judge1200", "scoreDeskew", "judgeDeskew"] as const;
/** plan のうち、スコア欄を読む段階（傾き補正を除く）の数。「EXスコアを読み直しています（n/m）」の m */
export const scorePassCount = (plan: readonly string[]) => plan.filter((n) => PASSES[n]?.kind === "score" && !PASSES[n]!.deskew).length;
/**
 * 曲名の枠は、まずグレースケールで濃淡を伸ばして読む（色つきの文字や背景に強い）。
 * 難易度や曲名が取れなければ、元の画像でも読み直す
 */
const TITLE_PASSES: readonly { width: number; mask: Variant | null }[] = [
  { width: 1200, mask: "gray" },
  { width: 900, mask: null },
];

/** 先読みの取り消しに対応したエンジン（EnginePool） */
const canCancel = (e: OcrEngine): e is OcrEngine & { cancelPending(): void } => typeof (e as { cancelPending?: unknown }).cancelPending === "function";

/** 画像を縮小・前処理する */
function prepare(bitmap: ImageBitmap, width: number, mask: Variant | null = null, isolate = false, top?: number): OffscreenCanvas {
  const h = Math.max(1, Math.round((bitmap.height * width) / bitmap.width));
  const c = new OffscreenCanvas(width, h);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, width, h);
  if (mask) {
    const src = ctx.getImageData(0, 0, width, h);
    const masked = maskVariant(src.data, mask, top);
    ctx.putImageData(new ImageData(isolate ? isolateDigitRow(masked, width, h) : masked, width, h), 0, 0);
  }
  return c;
}

async function encode(c: OffscreenCanvas, pixels: boolean): Promise<OcrImage> {
  if (pixels) return c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  return (await c.convertToBlob({ type: "image/png" })).arrayBuffer();
}

/** 枠で切り出した 3 か所を PaddleOCR で読み、合意エンジンで EX を決める（撮影も取り込みも同じ） */
export class PaddleRecognizer implements Recognizer {
  constructor(
    private readonly engine: OcrEngine,
    private readonly getMaster: () => readonly SongMasterEntry[],
    private readonly options: PaddleRecognizerOptions = {},
  ) {}

  /** 画像を符号化して読む。読んだ画像の大きさを行に付ける（記録で位置を割合にするため） */
  private async read(bitmap: ImageBitmap, width: number, mask: Variant | null = null, isolate = false, engine: OcrEngine = this.engine, top?: number): Promise<OcrLine[]> {
    const c = prepare(bitmap, width, mask, isolate, top);
    const size = { width: c.width, height: c.height };
    const lines = await engine.readLines(await encode(c, this.options.pixels ?? true));
    return lines.map((l) => ({ ...l, size }));
  }

  async recognize(input: RecognizeInput): Promise<RawResult | null> {
    // 枠で切り出した画像がなければ読めない（撮影も取り込みも、枠で切り出してから読む）
    if (!input.regions) return null;
    try {
      return await this.recognizeRegions(input, input.regions);
    } finally {
      // 要らなくなった先読み（まだ始まっていないもの）を取り消す。次の読み取りを待たせない
      for (const e of [this.engine, this.options.passEngine]) if (e && canCancel(e)) e.cancelPending();
    }
  }

  private async recognizeRegions(input: RecognizeInput, r: NonNullable<RecognizeInput["regions"]>): Promise<RawResult | null> {
    // 段階が変わるたびに、中止されていないか確かめる（OCR の 1 回の途中では止められないので、その切れ目で止める）
    const stage = (label: string) => {
      input.signal?.throwIfAborted();
      input.onStage?.(label);
    };
    // 曲が確定したら、その時点で知らせる（同じ曲は 1 回だけ。あとから別の曲に変われば、また知らせる）
    let announced: string | null = null;
    const announceIfResolved = (candidate: RawResult | null): boolean => {
      const chart = candidate ? resolveResult(candidate, this.getMaster()).chart : null;
      if (!chart) return false;
      if (announced !== chart.title) {
        announced = chart.title;
        input.onSong?.({ kind: "resolved", title: chart.title });
      }
      return true;
    };
    const t0 = performance.now();
    const steps: OcrStep[] = [];
    const resolvedAt: OcrTrace["resolvedAt"] = { song: null, ex: null };
    // 1 段階が終わるたびに、その時点で曲・EX が確定しているかを記録する（最初に確定した段階が resolvedAt）
    const mark = (step: string, lines: number, candidate: RawResult | null) => {
      const song = candidate ? resolveResult(candidate, this.getMaster()).chart?.title ?? null : null;
      const ex = candidate?.exScore.value ?? null;
      steps.push({ step, lines, ms: Math.round(performance.now() - t0), song, ex });
      resolvedAt.song ??= song ? step : null;
      resolvedAt.ex ??= ex !== null ? step : null;
    };
    // スコア欄・判定表の読み（plan の順）。頼んだ読みは覚えておき、先読みした分はそれを使う
    const plan = (this.options.plan ?? DEFAULT_PLAN).filter((n) => PASSES[n]);
    const scoreCount = scorePassCount(plan);
    const ahead = this.options.ahead ?? 0;
    const passEngine = this.options.passEngine ?? this.engine;
    // 傾きを直したスコア欄・判定表（要るときに 1 回だけ作る）。傾きが小さければ null
    let titleTilt: number | null = null;
    const tiltOf = (bitmap: ImageBitmap) => {
      const source = this.options.tiltSource ?? "auto";
      if (source === "self") return estimateBitmapTilt(bitmap);
      titleTilt ??= estimateBitmapTilt(r.title);
      return source === "auto" && Math.abs(titleTilt) < MIN_TILT ? estimateBitmapTilt(bitmap) : titleTilt;
    };
    const rotated = new Map<ImageBitmap, Promise<ImageBitmap | null>>();
    const leveled = (bitmap: ImageBitmap) => {
      if (!rotated.has(bitmap)) rotated.set(bitmap, rotateBitmap(bitmap, tiltOf(bitmap)).then((x) => x?.bitmap ?? null));
      return rotated.get(bitmap)!;
    };
    /** 1 段階を読む。傾き補正の段階で、傾きが小さければ null（読まない） */
    const readOne = async (pass: Pass): Promise<OcrLine[] | null> => {
      const source = pass.kind === "judge" ? r.judge : r.score;
      const bitmap = pass.deskew ? await leveled(source) : source;
      if (!bitmap) return null;
      return pass.kind === "judge" ? this.read(bitmap, pass.width, null, false, passEngine) : this.read(bitmap, pass.width, pass.mask, pass.isolate, passEngine, pass.top);
    };
    const reads: Promise<OcrLine[] | null>[] = [];
    const readPass = (i: number): Promise<OcrLine[] | null> => {
      if (!reads[i]) {
        reads[i] = readOne(PASSES[plan[i]!]!);
        // 使わずに取り消した先読みの失敗は、捨てる
        reads[i].catch(() => undefined);
      }
      return reads[i];
    };
    /** plan の先頭から n 段階を、まだ頼んでいなければ頼んでおく */
    const prefetch = (n: number) => {
      for (let i = 0; i < Math.min(n, plan.length); i++) void readPass(i);
    };
    stage("曲名と難易度を読んでいます");
    // 曲名を先に頼み、そのあとに先読みを頼む
    const firstTitle = this.read(r.title, TITLE_PASSES[0].width, TITLE_PASSES[0].mask);
    prefetch(ahead);
    const title: OcrLine[] = await firstTitle;
    // 難易度も曲名も取れなければ、元の画像でも曲名の枠を読み直す
    const first = rawFromPaddle({ title, score: [], judge: [] }, this.getMaster());
    let resolved = announceIfResolved(first);
    mark("title:gray1200", title.length, first);
    if (!resolved && (!first || first.difficulty === null || first.titleText === null)) {
      stage("曲名をもう一度読んでいます");
      const n = title.length;
      title.push(...(await this.read(r.title, TITLE_PASSES[1].width, TITLE_PASSES[1].mask)));
      const cand = rawFromPaddle({ title, score: [], judge: [] }, this.getMaster());
      resolved = announceIfResolved(cand);
      mark("title:raw900", title.length - n, cand);
    }
    // それでも決まらなければ、写真が斜めかもしれない。文字の行の傾きを推定して水平に直し、もう一度読む
    // （斜めの文字は検出されにくい。決まらなかったときだけなので、ふだんは遅くならず、読めていたものを悪化させない）
    if (!resolved) {
      const level = await deskewBitmap(r.title);
      if (level) {
        stage("傾きを直して曲名を読んでいます");
        let n = title.length;
        title.push(...(await this.read(level.bitmap, TITLE_PASSES[0].width, TITLE_PASSES[0].mask)));
        let cand = rawFromPaddle({ title, score: [], judge: [] }, this.getMaster());
        resolved = announceIfResolved(cand);
        mark("title:deskew:gray1200", title.length - n, cand);
        if (!resolved) {
          n = title.length;
          title.push(...(await this.read(level.bitmap, TITLE_PASSES[1].width, TITLE_PASSES[1].mask)));
          cand = rawFromPaddle({ title, score: [], judge: [] }, this.getMaster());
          resolved = announceIfResolved(cand);
          mark("title:deskew:raw900", title.length - n, cand);
        }
        level.bitmap.close();
      }
    }
    // 曲名の読み取りを尽くしても確定できない。ここで知らせる（判定やスコアの手がかりで、あとから確定することもある）
    if (!resolved) input.onSong?.({ kind: "unresolved" });
    const judge: OcrLine[][] = [];
    const score: OcrLine[][] = [];
    const scoreGroups: ("color" | "raw")[] = [];
    let raw: RawResult | null = null;
    for (const [i, name] of plan.entries()) {
      if (raw?.exScore.value != null) break;
      const pass = PASSES[name]!;
      prefetch(i + 1 + ahead);
      if (pass.kind === "judge") stage(pass.deskew ? "傾きを直して判定を読んでいます" : judge.length === 0 ? "判定の内訳を読んでいます" : "判定の数字からスコアを確かめています");
      else stage(pass.deskew ? "傾きを直してEXスコアを読んでいます" : score.length === 0 ? "EXスコアを読んでいます" : `EXスコアを読み直しています（${score.length + 1}/${scoreCount}）`);
      const lines = await readPass(i);
      // 傾きが小さく、読み直さなかった
      if (!lines) continue;
      if (pass.kind === "judge") judge.push(lines);
      else {
        score.push(lines);
        scoreGroups.push(pass.mask ? "color" : "raw");
      }
      raw = rawFromPaddle({ title, score, scoreGroups, judge }, this.getMaster());
      announceIfResolved(raw);
      const label = (pass.kind === "judge" ? `judge:${pass.width}` : `score:${pass.mask ?? "raw"}${pass.isolate ? "-isolate" : ""}${pass.width}`).replace(":", pass.deskew ? ":deskew:" : ":");
      mark(label, (pass.kind === "judge" ? judge : score).at(-1)!.length, raw);
    }
    // 傾きを直した画像は、もう使わない
    for (const b of rotated.values()) void b.then((x) => x?.close()).catch(() => undefined);
    const entry = {
      title,
      score,
      judge: judge.flat(),
      result: raw && { title: raw.titleText, notes: raw.notes, difficulty: raw.difficulty, level: raw.level, ex: raw.exScore.value, judge: raw.judge },
      ms: performance.now() - t0,
      steps,
      resolvedAt,
    };
    logOcr(entry);
    input.onTrace?.(toTrace(entry));
    return raw;
  }
}
