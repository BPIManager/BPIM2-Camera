import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { it } from "vitest";
import { screenPlausible } from "@/lib/vision/autoCapture";
import { createNodeEngine } from "./paddleNode";

/**
 * 自動撮影のゲートの方針を比べる: 正解ラベルの位置（正例）と、同じ切り出しを画面外へずらしたもの（負例）で、
 * スコア枠・判定枠それぞれの検出率（TPR）と誤検出率（FPR）を測る。   pnpm eval autoCapturePolicy → internal/autoCapturePolicy.eval.txt
 */
const DIR = process.env.SAMPLE_DIR ?? "D:/camera-example";
interface Box { x0: number; y0: number; x1: number; y1: number }
interface Field { boxes?: Box[]; size?: { w: number; h: number } }
interface Label { image: string; digits?: string; boxes?: Box[]; size?: { w: number; h: number }; fields?: { pg?: Field; gr?: Field } }
const union = (bs: Box[]): Box => ({ x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) });
const SHIFTS = [[0.18, 0.22], [-0.2, -0.14], [0.3, -0.2], [-0.3, 0.25]] as const;

async function crop(file: string, size: { w: number; h: number }, r: Box, width: number, dx: number, dy: number) {
  const base = sharp(await sharp(file).rotate().resize({ width: size.w, height: size.h, fit: "fill" }).png().toBuffer());
  const left = Math.min(size.w - 4, Math.max(0, Math.round(r.x0 + dx * size.w)));
  const top = Math.min(size.h - 4, Math.max(0, Math.round(r.y0 + dy * size.h)));
  const w = Math.max(4, Math.min(size.w - left, Math.round(r.x1 - r.x0)));
  const h = Math.max(4, Math.min(size.h - top, Math.round(r.y1 - r.y0)));
  const png = await base.extract({ left, top, width: w, height: h }).resize({ width: Math.min(width, w) }).png().toBuffer();
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer;
}

it("ゲート方針の比較", async () => {
  const labels = JSON.parse(readFileSync("internal/labels.local.json", "utf8")) as Label[];
  const engine = await createNodeEngine("tiny");
  const t = { score: { pos: [0, 0], neg: [0, 0] }, judge: { pos: [0, 0], neg: [0, 0] } };
  // 同じ写真で、スコア・判定の両方が正例/負例のとき、組み合わせ（S&J）の合否も数える
  const both = { pos: [0, 0], neg: [0, 0] };
  for (const l of labels) {
    const file = path.join(DIR, l.image);
    let sBox: Box | null = null;
    let sSize = l.size;
    if (l.digits && l.boxes && l.size) {
      const b = union(l.boxes);
      const h = b.y1 - b.y0;
      sBox = { x0: b.x0 - 1.5 * h, y0: b.y0 - 0.8 * h, x1: b.x1 + 1.5 * h, y1: b.y1 + 0.8 * h };
    }
    let jBox: Box | null = null;
    const f = l.fields;
    if (f?.pg?.boxes && f.pg.size) {
      const p = union(f.pg.boxes);
      const g = f.gr?.boxes ? union(f.gr.boxes) : p;
      const h = p.y1 - p.y0;
      jBox = { x0: p.x0 - 8 * h, y0: p.y0 - 0.6 * h, x1: p.x1 + h, y1: g.y1 + 4.5 * h };
    }
    const ok = async (kind: "score" | "judge", dx: number, dy: number) => {
      const box = kind === "score" ? sBox! : jBox!;
      const size = kind === "score" ? sSize! : f!.pg!.size!;
      const lines = await engine.readLines(await crop(file, size, box, kind === "score" ? 320 : 480, dx, dy));
      return screenPlausible({ score: kind === "score" ? lines : [], title: [], judge: kind === "judge" ? lines : [] })[kind];
    };
    const pos = { score: sBox ? await ok("score", 0, 0) : null, judge: jBox ? await ok("judge", 0, 0) : null };
    for (const k of ["score", "judge"] as const) if (pos[k] !== null) { t[k].pos[1]++; if (pos[k]) t[k].pos[0]++; }
    if (pos.score !== null && pos.judge !== null) { both.pos[1]++; if (pos.score && pos.judge) both.pos[0]++; }
    for (const [dx, dy] of SHIFTS) {
      const neg = { score: sBox ? await ok("score", dx, dy) : null, judge: jBox ? await ok("judge", dx, dy) : null };
      for (const k of ["score", "judge"] as const) if (neg[k] !== null) { t[k].neg[1]++; if (neg[k]) t[k].neg[0]++; }
      if (neg.score !== null && neg.judge !== null) { both.neg[1]++; if (neg.score && neg.judge) both.neg[0]++; }
    }
  }
  const pct = (a: number[]) => `${a[0]}/${a[1]} (${((100 * a[0]) / Math.max(1, a[1])).toFixed(1)}%)`;
  writeFileSync(
    "internal/autoCapturePolicy.eval.txt",
    [
      `スコア枠: 検出 ${pct(t.score.pos)}  誤検出 ${pct(t.score.neg)}`,
      `判定枠:   検出 ${pct(t.judge.pos)}  誤検出 ${pct(t.judge.neg)}`,
      `スコア&判定（同じ写真）: 検出 ${pct(both.pos)}  誤検出 ${pct(both.neg)}`,
    ].join("\n"),
  );
  await engine.destroy();
}, 900_000);
