import { readFileSync } from "node:fs";
import { it } from "vitest";
import { PASSES, PaddleRecognizer } from "@/lib/recognition/paddle/paddleRecognizer";
import { resolveResult } from "@/lib/recognition/resolve";
import type { OcrTrace } from "@/types/recognition";
import type { SongMasterEntry } from "@/types/songs";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { DEFAULT_WEIGHTS, resolveChart } from "./labResolver";
import { createLabEngine, labSamples, loadCache, loadLabMaster, loadTruth, saveCache, writeLab, type LabRow, type ModelName, type Timing } from "./labCommon";

/**
 * OCR の速さと正確さを、同じデータ・同じ条件で比べる実験台: LABEL=x pnpm eval ocrLab
 * 設定（環境変数）: MODEL=tiny|small|medium、PLAN=段階の並び、PASS_PATCH={"cyan":{"width":500}}、REC_OPTS={"minimumConfidence":0.3}、
 * DET_MAX=検出の最大辺、THREADS=ONNX のスレッド数（既定 4）、SET=cap|r2|all、LIMIT=件数、PASS_MODEL=スコア欄・判定表だけ別のモデル、REC_ONLY=1（2 値画像は検出を省く）、
 * PASS_ADD=段階を足す、LAB_FLAGS=本体に一時的に入れた実験用の分岐（internal/lab/patches/ の差分と組み合わせる）。結果は internal/lab/<LABEL>.json と summary.tsv
 */
const LABEL = process.env.LABEL ?? "now";
const LIMIT = Number(process.env.LIMIT ?? 0);

it("ocrLab", async () => {
  installCanvasPolyfill();
  // 実験用のフラグ（本体のコードに一時的に入れたもの）
  (globalThis as { __LAB?: unknown }).__LAB = process.env.LAB_FLAGS ? JSON.parse(process.env.LAB_FLAGS) : {};
  const master: SongMasterEntry[] = loadLabMaster();
  const lab = (globalThis as { __LAB?: Record<string, unknown> }).__LAB!;
  if (lab.soft) lab.softResolve = (texts: readonly string[]) => {
    const r = resolveChart(texts.map((text) => ({ text, confidence: 100, box: { x: 0, y: 0, width: 0, height: 0 } })), master, { ...DEFAULT_WEIGHTS, margin: 0.6, ...(lab.softWeights as object) });
    return r.confident ? r.entry : null;
  };
  const truth = loadTruth();
  const model = (process.env.MODEL ?? "small") as ModelName;
  // 段階の設定を書き換える（例: {"cyan":{"width":500}}）
  // 段階を足す（例: {"cyan400":{"kind":"score","width":400,"mask":"cyanFill"}}）
  if (process.env.PASS_ADD) Object.assign(PASSES, JSON.parse(process.env.PASS_ADD));
  if (process.env.PASS_PATCH) for (const [k, v] of Object.entries(JSON.parse(process.env.PASS_PATCH) as Record<string, object>)) Object.assign(PASSES[k] as object, v);
  // 同じ画像・同じ設定の OCR はキャッシュから再生する（推論時間も記録したものを数える）。CACHE=0 で使わない
  const cache = process.env.CACHE === "0" ? undefined : loadCache(model);
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine(model, timing, { recognize: process.env.REC_OPTS ? JSON.parse(process.env.REC_OPTS) : undefined, detMax: process.env.DET_MAX ? Number(process.env.DET_MAX) : undefined, recOnlyMasks: process.env.REC_ONLY === "1", cache });
  const plan = process.env.PLAN ? process.env.PLAN.split(",") : undefined;
  // スコア欄・判定表だけ別のモデルで読む（PASS_MODEL=tiny など）。曲名は MODEL で読む
  const passModel = process.env.PASS_MODEL as ModelName | undefined;
  const passCache = passModel === model ? cache : passModel && process.env.CACHE !== "0" ? loadCache(passModel) : undefined;
  const passEngine = passModel ? await createLabEngine(passModel, timing, { recognize: process.env.REC_OPTS ? JSON.parse(process.env.REC_OPTS) : undefined, detMax: process.env.DET_MAX ? Number(process.env.DET_MAX) : undefined, recOnlyMasks: process.env.REC_ONLY === "1", cache: passCache }) : undefined;
  const recognizer = new PaddleRecognizer(engine, () => master, { ...(plan ? { plan } : {}), ...(passEngine ? { passEngine } : {}) });

  let samples = labSamples();
  if (LIMIT) samples = samples.slice(0, LIMIT);
  // 1 回目はモデルの準備で遅いので、捨てる
  const warm = readFileSync(samples[0]!.files.score);
  await engine.readLines(warm.buffer.slice(warm.byteOffset, warm.byteOffset + warm.byteLength) as ArrayBuffer);

  const rows: LabRow[] = [];
  for (const s of samples) {
    const regions = { score: await loadBitmap(s.files.score), title: await loadBitmap(s.files.title), judge: await loadBitmap(s.files.judge) };
    Object.assign(timing, { calls: 0, detect: 0, recognize: 0, pixels: 0 });
    let trace: OcrTrace | undefined;
    const t0 = performance.now();
    const raw = await recognizer.recognize({ full: regions.score as never, regions: regions as never, onTrace: (t) => (trace = t) });
    const ms = performance.now() - t0;
    const chart = raw ? resolveResult(raw, master).chart : null;
    rows.push({
      id: s.id,
      ms: Math.round(ms),
      calls: timing.calls,
      detect: Math.round(timing.detect),
      recognize: Math.round(timing.recognize),
      ex: raw?.exScore.value ?? null,
      exCandidates: raw?.exCandidates ?? [],
      songId: chart?.songId ?? null,
      song: chart?.title ?? null,
      steps: trace?.steps.map((x) => x.step) ?? [],
      resolvedAt: trace?.resolvedAt ?? { song: null, ex: null },
      reads: trace ? { title: trace.title, score: trace.score, judge: trace.judge } : undefined,
    });
  }
  await engine.destroy();
  await passEngine?.destroy();
  if (cache) saveCache(cache);
  if (passCache && passModel !== model) saveCache(passCache);
  writeLab(LABEL, rows, truth, process.env.NOTE ?? `${model}${passModel ? `+pass:${passModel}` : ""} ${process.env.PLAN ?? "default"} ${process.env.PASS_PATCH ?? ""} ${process.env.REC_OPTS ?? ""}`.trim());
}, 7_200_000);
