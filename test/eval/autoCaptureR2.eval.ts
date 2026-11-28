import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { it } from "vitest";
import { screenPlausible } from "@/lib/vision/autoCapture";
import { createNodeEngine } from "./paddleNode";

/**
 * 自動撮影の下見（tiny の OCR）が、実機で切り出された枠を「それらしい」と判定できるか（再現率）を、R2 の学習サンプルで測る。
 *   pnpm eval autoCaptureR2   →   internal/autoCaptureR2.eval.txt
 * 下見と同じ縮尺（スコア 320・曲名 640・判定 480）に縮めてから読む。判定枠は、実機の下見では枠のまわりを広めに読むので、ここでは少し有利な条件
 */
const WIDTH = { score: 320, title: 640, judge: 480 } as const;
type Key = keyof typeof WIDTH;

it("下見の再現率（R2）", async () => {
  const engine = await createNodeEngine("tiny");
  const rows: string[] = [];
  const hit = { score: 0, title: 0, judge: 0, all: 0 };
  const ms: number[] = [];
  let n = 0;
  for (const u of readdirSync("internal/r2samples"))
    for (const id of readdirSync(path.join("internal/r2samples", u))) {
      const dir = path.join("internal/r2samples", u, id);
      if (!["score", "title", "judge"].every((k) => existsSync(path.join(dir, `${k}.jpg`)))) continue;
      const reads = {} as Record<Key, Awaited<ReturnType<typeof engine.readLines>>>;
      const t0 = performance.now();
      for (const k of ["score", "title", "judge"] as const) {
        const png = await sharp(path.join(dir, `${k}.jpg`)).resize({ width: WIDTH[k], withoutEnlargement: true }).png().toBuffer();
        reads[k] = await engine.readLines(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer);
      }
      ms.push(performance.now() - t0);
      const p = screenPlausible(reads);
      n++;
      for (const k of ["score", "title", "judge", "all"] as const) if (p[k]) hit[k]++;
      rows.push(`${id.slice(0, 8)}  ${p.score ? "S" : "-"}${p.title ? "T" : "-"}${p.judge ? "J" : "-"}  judge=[${reads.judge.map((l) => `${l.text}(${Math.round(l.confidence)})`).join(" | ")}]`);
    }
  ms.sort((a, b) => a - b);
  rows.push("", `サンプル ${n}: スコア ${hit.score} / 曲名 ${hit.title} / 判定 ${hit.judge} / 3 つとも ${hit.all}`, `3 枠の OCR（Node・tiny）: 中央値 ${Math.round(ms[Math.floor(n / 2)]!)}ms`);
  writeFileSync("internal/autoCaptureR2.eval.txt", rows.join("\n"));
}, 600_000);
