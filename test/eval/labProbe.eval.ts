import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import type { Variant } from "@/types/recognition";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, labSamples, type Timing } from "./labCommon";

/**
 * 曲名の枠を、幅・前処理・最低確度を変えて読み比べる: IDS=cap/x,cap/y pnpm eval labProbe → internal/lab/probe.txt
 * OCR が何も返さない画像で、原因（拡大でぼける・低い確度で捨てている）を切り分けるため
 */
it("labProbe", async () => {
  installCanvasPolyfill();
  const ids = (process.env.IDS ?? "").split(",");
  const part = (process.env.PART ?? "title") as "title" | "score" | "judge";
  const out: string[] = [];
  for (const minConf of [0.5, 0]) {
    const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
    const engine = await createLabEngine("small", timing, { recognize: { minimumConfidence: minConf } });
    for (const s of labSamples().filter((x) => ids.includes(x.id))) {
      const bmp = await loadBitmap(s.files[part]);
      for (const width of [bmp.width, 640, 900, 1200]) {
        for (const mask of [null, "gray"] as (Variant | null)[]) {
          const h = Math.round((bmp.height * width) / bmp.width);
          const c = new OffscreenCanvas(width, h);
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(bmp as never, 0, 0, width, h);
          let img = ctx.getImageData(0, 0, width, h);
          if (mask) img = new ImageData(maskVariant(img.data, mask), width, h);
          const lines = await engine.readLines(img);
          out.push(`${s.id} minConf=${minConf} w=${width} ${mask ?? "raw"}: ${lines.map((l) => `${l.text}(${Math.round(l.confidence)})`).join(" | ")}`);
        }
      }
    }
    await engine.destroy();
  }
  writeFileSync("internal/lab/probe.txt", out.join("\n"));
}, 600_000);
