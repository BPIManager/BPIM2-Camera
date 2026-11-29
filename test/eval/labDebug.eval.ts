import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { rawFromPaddle } from "@/lib/recognition/paddle/fromPaddle";
import { matchChart } from "@/lib/songs/matcher";
import { parseChartHints } from "@/lib/recognition/tokens";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import type { SongMasterEntry } from "@/types/songs";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, labSamples, type Timing } from "./labCommon";

/** 1 件の曲名の読みと、曲データとの照合の中身を書き出す: IDS=cap/x,cap/y pnpm eval labDebug → internal/lab/debug.txt */
it("labDebug", async () => {
  installCanvasPolyfill();
  const master: SongMasterEntry[] = JSON.parse(readFileSync("internal/master.local.json", "utf8")).songs;
  const ids = (process.env.IDS ?? "").split(",");
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine("small", timing);
  const out: string[] = [];
  for (const s of labSamples().filter((x) => ids.includes(x.id))) {
    const bmp = await loadBitmap(s.files.title);
    for (const [label, width, mask] of [["gray1200", 1200, "gray"], ["raw900", 900, null]] as const) {
      const h = Math.round((bmp.height * width) / bmp.width);
      const c = new OffscreenCanvas(width, h);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp as never, 0, 0, width, h);
      let img = ctx.getImageData(0, 0, width, h);
      if (mask) img = new ImageData(maskVariant(img.data, mask), width, h);
      const lines = await engine.readLines(img);
      const tokens = lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean).map((text) => ({ text, confidence: l.confidence })));
      const hints = parseChartHints(tokens);
      const raw = rawFromPaddle({ title: lines, score: [], judge: [] }, master);
      const m = matchChart(master, { ...hints, titleText: raw?.titleText ?? null });
      out.push(`== ${s.id} ${label}`);
      out.push(`lines: ${lines.map((l) => `${l.text}(${Math.round(l.confidence)})`).join(" | ")}`);
      out.push(`hints: ${JSON.stringify(hints)} titleText=${raw?.titleText}`);
      out.push(`match confident=${m.confident} top: ${m.candidates.slice(0, 3).map((c) => `${c.entry.title}/${c.entry.difficulty}${c.entry.level}/${c.entry.notes}:${c.score.toFixed(2)}`).join(" ; ")}`);
    }
  }
  await engine.destroy();
  writeFileSync("internal/lab/debug.txt", out.join("\n"));
}, 600_000);
