import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { rankThreshold, isNearestBoundary } from "@/lib/recognition/consensus/ranks";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import type { Rank, Variant } from "@/types/recognition";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, loadCache, loadLabMaster, loadTruth, saveCache, type Timing } from "./labCommon";

/**
 * スコア欄のすぐ上の行（DJ LEVEL との差。「MAX-0045」「AAA+0188」）を全体画像から切り出して読み、
 * ノーツ数とランクの基準点から EX を計算する。スコア欄とは独立した EX の裏付けになるかを見る: pnpm eval labDjLevel
 * 対象は、切り出し位置の記録（internal/crop-locations*.jsonl）がある撮影時の画像。結果は internal/lab/djlevel.txt
 */
const RE = /(MAX|AAA|AA|A|B|C|D|E)\s*([+\-－])\s*([0-9OoIlBSZ]{3,4})/;
const LOOK: Record<string, string> = { O: "0", o: "0", I: "1", l: "1", B: "8", S: "5", Z: "2" };

it("labDjLevel", async () => {
  installCanvasPolyfill();
  const truth = loadTruth();
  const master = loadLabMaster();
  const cache = loadCache("small");
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine("small", timing, { cache });
  const locs = [...readFileSync("internal/crop-locations.jsonl", "utf8").split("\n"), ...readFileSync("internal/crop-locations-new.jsonl", "utf8").split("\n")]
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { id: string; score: { x: number; y: number; width: number; height: number } });
  const UP = Number(process.env.UP ?? 0.5);
  const DOWN = Number(process.env.DOWN ?? 0.2);
  const WIDTH = Number(process.env.WIDTH ?? 500);
  const MASK = (process.env.MASK ?? "") as Variant | "";
  const out: string[] = [];
  let ok = 0;
  let bad = 0;
  let none = 0;
  let ms = 0;
  for (const l of locs) {
    const id = `cap/${l.id}`;
    const t = truth[id];
    const chart = t?.songId != null ? master.find((m) => m.songId === t.songId) : undefined;
    if (t?.ex == null || !chart) continue;
    const full = await loadBitmap(`internal/captures/${l.id}_full.jpg`);
    const s = l.score;
    const x = Math.max(0, (s.x - s.width * 0.15) * full.width);
    const y = Math.max(0, (s.y - s.height * UP) * full.height);
    const w = s.width * 1.2 * full.width;
    const h = s.height * (UP + DOWN) * full.height;
    const outH = Math.max(1, Math.round((h * WIDTH) / w));
    const c = new OffscreenCanvas(WIDTH, outH);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(full as never, x, y, w, h, 0, 0, WIDTH, outH);
    let img = ctx.getImageData(0, 0, WIDTH, outH);
    if (MASK) img = new ImageData(maskVariant(img.data, MASK), WIDTH, outH);
    const before = timing.detect + timing.recognize;
    const lines = await engine.readLines(img);
    ms += timing.detect + timing.recognize - before;
    const text = lines.map((x) => x.text).join(" ").toUpperCase().replace(/[－—–=＝~]/g, "-").replace(/＋/g, "+");
    const m = RE.exec(text);
    let ex: number | null = null;
    if (m) {
      const gap = Number([...m[3]!].map((ch) => LOOK[ch] ?? ch).join(""));
      const rank = m[1] as Rank;
      const base = rankThreshold(rank, chart.notes);
      const v = m[2] === "+" ? base + gap : base - gap;
      // 表示は、最も近い基準点との差。そうでない値は読み違い
      if (v >= 0 && v <= chart.notes * 2 && isNearestBoundary(rank, v, chart.notes)) ex = v;
    }
    if (ex === null) none++;
    else if (ex === t.ex) ok++;
    else bad++;
    out.push(`${id} truth=${t.ex} ex=${ex ?? "-"} | ${lines.map((x) => `${x.text}(${Math.round(x.confidence)})`).join(" | ")}`);
  }
  await engine.destroy();
  saveCache(cache);
  const n = ok + bad + none;
  writeFileSync("internal/lab/djlevel.txt", [`UP=${UP} DOWN=${DOWN} WIDTH=${WIDTH} MASK=${MASK || "raw"}  n=${n} 正 ${ok} 誤 ${bad} 読めず ${none}  推論 ${Math.round(ms / Math.max(1, n))}ms`, ...out].join("\n"));
}, 3_600_000);
