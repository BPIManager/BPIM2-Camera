import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import type { OcrLine, Variant } from "@/types/recognition";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, labSamples, loadCache, saveCache, type ModelName, type Timing } from "./labCommon";

/**
 * 全サンプルの曲名の枠を、認識器と同じ 2 通り（グレースケール 1200px・元画像 900px）で読んで保存する: MODEL=small pnpm eval labTitles
 * 曲の照合ロジックを、OCR をやり直さずに比べるため。結果は internal/lab/titles-<MODEL>.json
 */
const PASSES: [string, number, Variant | null][] = [
  ["gray1200", 1200, "gray"],
  ["raw900", 900, null],
];

it("labTitles", async () => {
  installCanvasPolyfill();
  const model = (process.env.MODEL ?? "small") as ModelName;
  const cache = loadCache(model);
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine(model, timing, { cache });
  const out: Record<string, Record<string, OcrLine[]>> = {};
  for (const s of labSamples()) {
    const bmp = await loadBitmap(s.files.title);
    out[s.id] = {};
    for (const [label, width, mask] of PASSES) {
      const h = Math.max(1, Math.round((bmp.height * width) / bmp.width));
      const c = new OffscreenCanvas(width, h);
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(bmp as never, 0, 0, width, h);
      let img = ctx.getImageData(0, 0, width, h);
      if (mask) img = new ImageData(maskVariant(img.data, mask), width, h);
      out[s.id]![label] = await engine.readLines(img);
    }
  }
  await engine.destroy();
  saveCache(cache);
  writeFileSync(`internal/lab/titles-${model}.json`, JSON.stringify(out));
  // 呼び出しの平均時間（参考）
  writeFileSync(`internal/lab/titles-${model}.timing.json`, JSON.stringify({ calls: timing.calls, detect: timing.detect, recognize: timing.recognize }));
}, 3_600_000);
