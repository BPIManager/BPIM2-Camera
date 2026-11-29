import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { isolateDigitRow } from "@/lib/recognition/ocr/isolate";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import { isCyan } from "@/lib/recognition/glyphs/segment";
import type { OcrLine, Variant } from "@/types/recognition";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, labSamples, loadCache, saveCache, type ModelName, type Timing } from "./labCommon";

/**
 * スコア欄・判定表を、すべての前処理で読む（段階ごとの正しさと時間を、読む順番に左右されずに比べるため）: pnpm eval labPasses
 * 認識器の前処理（縮小 → 色の抜き出し → 数字の列だけ残す）と同じ画像を作るので、認識器の OCR のキャッシュをそのまま使える。
 * 結果は internal/lab/passes-<MODEL>.json（サンプル → 段階 → { 読み, 推論 ms }）
 */
interface PassDef {
  name: string;
  part: "score" | "judge";
  width: number;
  mask: Variant | null;
  isolate?: boolean;
  /** 色の判定（maskVariant の代わり）。当てはまる画素を黒、ほかを白にする */
  pred?: (r: number, g: number, b: number) => boolean;
}

/** 照明の違いに強い、色相で見た水色（数字の中身）。彩度の下限を下げた版も試す */
const hsvCyan = (minSat: number) => (r: number, g: number, b: number) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 130 || max === 0) return false;
  const d = max - min;
  if (d / max < minSat || (max !== b && max !== g)) return false;
  const hue = max === g ? 60 * (2 + (b - r) / d) : 60 * (4 + (r - g) / d);
  return hue >= 160 && hue <= 215;
};

function predMask(rgba: Uint8ClampedArray, pred: (r: number, g: number, b: number) => boolean): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const v = pred(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
}

const DEFS: PassDef[] = [
  { name: "cyan700", part: "score", width: 700, mask: "cyanFill" },
  { name: "isolate700", part: "score", width: 700, mask: "cyanFill", isolate: true },
  { name: "loose700", part: "score", width: 700, mask: "cyanFillLoose" },
  { name: "raw400", part: "score", width: 400, mask: null },
  { name: "raw300", part: "score", width: 300, mask: null },
  { name: "raw600", part: "score", width: 600, mask: null },
  { name: "gray400", part: "score", width: 400, mask: "gray" },
  { name: "cyan400", part: "score", width: 400, mask: "cyanFill" },
  { name: "hsv700", part: "score", width: 700, mask: null, pred: isCyan },
  { name: "hsv400", part: "score", width: 400, mask: null, pred: isCyan },
  { name: "hsvLoose400", part: "score", width: 400, mask: null, pred: hsvCyan(0.2) },
  { name: "hsvIso400", part: "score", width: 400, mask: null, pred: isCyan, isolate: true },
  { name: "rgbCyan400", part: "score", width: 400, mask: "cyan" },
  { name: "judge700", part: "judge", width: 700, mask: null },
  { name: "judge1200", part: "judge", width: 1200, mask: null },
  { name: "judge1600", part: "judge", width: 1600, mask: null },
  { name: "judgeGray900", part: "judge", width: 900, mask: "gray" },
];

it("labPasses", async () => {
  installCanvasPolyfill();
  const model = (process.env.MODEL ?? "small") as ModelName;
  const only = process.env.ONLY?.split(",");
  const cache = loadCache(model);
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine(model, timing, { cache, recOnlyMasks: process.env.REC_ONLY === "1" });
  const out: Record<string, Record<string, { lines: OcrLine[]; ms: number }>> = {};
  for (const s of labSamples()) {
    out[s.id] = {};
    for (const d of DEFS.filter((x) => !only || only.includes(x.name))) {
      const bmp = await loadBitmap(s.files[d.part]);
      const h = Math.max(1, Math.round((bmp.height * d.width) / bmp.width));
      const c = new OffscreenCanvas(d.width, h);
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(bmp as never, 0, 0, d.width, h);
      let img = ctx.getImageData(0, 0, d.width, h);
      if (d.mask || d.pred) {
        const masked = d.pred ? predMask(img.data, d.pred) : maskVariant(img.data, d.mask!);
        img = new ImageData(d.isolate ? isolateDigitRow(masked, d.width, h) : masked, d.width, h);
      }
      const before = timing.detect + timing.recognize;
      const lines = await engine.readLines(img);
      out[s.id]![d.name] = { lines, ms: Math.round(timing.detect + timing.recognize - before) };
    }
  }
  await engine.destroy();
  saveCache(cache);
  writeFileSync(`internal/lab/passes-${model}${process.env.REC_ONLY === "1" ? "-reconly" : ""}.json`, JSON.stringify(out));
}, 7_200_000);
