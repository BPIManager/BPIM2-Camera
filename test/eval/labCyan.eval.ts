import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { isolateDigitRow } from "@/lib/recognition/ocr/isolate";
import { maskVariant } from "@/lib/recognition/ocr/preprocess";
import { digitRuns, scoreCandidates } from "@/lib/recognition/paddle/parse";
import type { OcrLine } from "@/types/recognition";
import { installCanvasPolyfill, loadBitmap } from "./canvasPolyfill";
import { createLabEngine, labSamples, loadCache, loadTruth, saveCache, type Timing } from "./labCommon";

/**
 * スコア欄の色の抜き出しの候補を比べる（#60）: pnpm eval labCyan → internal/lab/cyan.txt・internal/lab/passes-cyan.json
 * 各候補で全件を読み、最上位の値の正誤と、元の画像（raw300）の読みと一致したときの正誤を数える。CANDS=a,b で候補を絞れる
 */
type Transform = (rgba: Uint8ClampedArray, w: number, h: number) => Uint8ClampedArray<ArrayBuffer>;

const binary = (rgba: Uint8ClampedArray, pred: (r: number, g: number, b: number, i: number) => boolean) => {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const v = pred(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!, i) ? 0 : 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  return out;
};

/** チャンネルごとの q 分位点（0〜255） */
function channelPercentile(rgba: Uint8ClampedArray, ch: number, q: number): number {
  const hist = new Uint32Array(256);
  for (let i = ch; i < rgba.length; i += 4) hist[rgba[i]!]++;
  const target = (rgba.length / 4) * q;
  let acc = 0;
  for (let v = 0; v < 256; v++) if ((acc += hist[v]!) >= target) return v;
  return 255;
}

/** 白の基準（各チャンネルの 99 分位）を 255 に合わせる（露出不足・色かぶりを戻す） */
function whitePatch(rgba: Uint8ClampedArray, q = 0.99): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  const gain = [0, 1, 2].map((c) => 255 / Math.max(32, channelPercentile(rgba, c, q)));
  for (let i = 0; i < rgba.length; i += 4) {
    out[i] = rgba[i]! * gain[0]!;
    out[i + 1] = rgba[i + 1]! * gain[1]!;
    out[i + 2] = rgba[i + 2]! * gain[2]!;
    out[i + 3] = 255;
  }
  return out;
}

/** 水色らしさ（(G+B)/2 − R）を濃淡にし、上下 1% で伸ばして反転する（文字が黒） */
function cyanness(rgba: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const n = rgba.length / 4;
  const v = new Float32Array(n);
  for (let i = 0, p = 0; p < n; i += 4, p++) v[p] = (rgba[i + 1]! + rgba[i + 2]!) / 2 - rgba[i]!;
  const sorted = Float32Array.from(v).sort();
  const lo = sorted[Math.floor(n * 0.01)]!;
  const hi = sorted[Math.floor(n * 0.99)]!;
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0, p = 0; p < n; i += 4, p++) {
    const y = 255 - Math.max(0, Math.min(255, ((v[p]! - lo) * 255) / Math.max(1, hi - lo)));
    out[i] = out[i + 1] = out[i + 2] = y;
    out[i + 3] = 255;
  }
  return out;
}

/** 水色の色味の画素のうち、明るさが上位 top の割合のもの（しきい値を画像ごとに決める） */
function adaptiveCyan(top: number, minBR = 25, minGR = 15): Transform {
  return (rgba) => {
    const vals: number[] = [];
    const isHue = (r: number, g: number, b: number) => b - r >= minBR && g - r >= minGR && b >= g - 30;
    for (let i = 0; i < rgba.length; i += 4) if (isHue(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!)) vals.push(Math.min(rgba[i + 1]!, rgba[i + 2]!));
    vals.sort((a, b) => a - b);
    const th = vals.length ? vals[Math.floor(vals.length * (1 - top))]! : 255;
    return binary(rgba, (r, g, b) => isHue(r, g, b) && Math.min(g, b) >= th);
  };
}

/** 水色の中身か、水色に囲まれた白（飛んだ中身）。白は、近く（半径 rad）に水色の画素があるときだけ */
function fillOrWhite(rad: number): Transform {
  return (rgba, w, h) => {
    const n = w * h;
    const cyan = new Uint8Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = rgba[i]!, g = rgba[i + 1]!, b = rgba[i + 2]!;
      cyan[p] = g > 150 && b > 170 && b - r > 40 && g - r > 25 ? 1 : 0;
    }
    // 水色の画素の近くか（横・縦に rad 以内）を、累積和で数える
    const sum = new Uint32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sum[(y + 1) * (w + 1) + x + 1] = cyan[y * w + x]! + sum[y * (w + 1) + x + 1]! + sum[(y + 1) * (w + 1) + x]! - sum[y * (w + 1) + x]!;
    const near = (x: number, y: number) => {
      const x0 = Math.max(0, x - rad), y0 = Math.max(0, y - rad), x1 = Math.min(w, x + rad + 1), y1 = Math.min(h, y + rad + 1);
      return sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]! >= 3;
    };
    return binary(rgba, (r, g, b, i) => {
      const p = i / 4;
      const fill = g > 195 && b > 200 && r < g - 45 && b >= g - 10;
      if (fill) return true;
      return Math.min(r, g, b) > 200 && b >= r && near(p % w, (p / w) | 0);
    });
  };
}

const CANDIDATES: Record<string, { width: number; fn: Transform; isolate?: boolean }> = {
  cyanFill400: { width: 400, fn: (d) => maskVariant(d, "cyanFill") },
  wp_cyanFill400: { width: 400, fn: (d) => maskVariant(whitePatch(d), "cyanFill") },
  wp95_cyanFill400: { width: 400, fn: (d) => maskVariant(whitePatch(d, 0.95), "cyanFill") },
  wp_loose400: { width: 400, fn: (d) => maskVariant(whitePatch(d), "cyanFillLoose") },
  cyanness400: { width: 400, fn: (d) => cyanness(d) },
  cyanness300: { width: 300, fn: (d) => cyanness(d) },
  adapt15_400: { width: 400, fn: adaptiveCyan(0.15) },
  adapt30_400: { width: 400, fn: adaptiveCyan(0.3) },
  adapt50_400: { width: 400, fn: adaptiveCyan(0.5) },
  fillWhite3_400: { width: 400, fn: fillOrWhite(3) },
  fillWhite6_400: { width: 400, fn: fillOrWhite(6) },
  relaxed400: { width: 400, fn: (d) => binary(d, (r, g, b) => g > 150 && b > 165 && b - r > 35 && g - r > 20 && b >= g - 15) },
};
// 画像ごとのしきい値の詰め: 割合・色味の条件・幅・数字の列だけ残すか
for (const top of [0.2, 0.25, 0.3, 0.35, 0.4]) for (const w of [300, 400, 500, 700]) CANDIDATES[`adapt${top * 100}_${w}`] = { width: w, fn: adaptiveCyan(top) };
for (const [br, gr] of [[15, 10], [35, 20], [45, 30]]) CANDIDATES[`adapt30h${br}-${gr}_400`] = { width: 400, fn: adaptiveCyan(0.3, br, gr) };
CANDIDATES.adapt30iso_400 = { width: 400, fn: adaptiveCyan(0.3), isolate: true };
CANDIDATES.adapt30iso_700 = { width: 700, fn: adaptiveCyan(0.3), isolate: true };

const truthOf = loadTruth();

function topValue(lines: readonly OcrLine[]): number | null {
  let best: { v: number; conf: number } | null = null;
  for (const l of lines)
    for (const run of digitRuns([l.text]))
      for (const c of scoreCandidates(run)) {
        const v = Number(c);
        if (c.length < 3 || v < 100) continue;
        if (!best || l.confidence > best.conf) best = { v, conf: l.confidence };
      }
  return best?.v ?? null;
}

it("labCyan", async () => {
  installCanvasPolyfill();
  const only = process.env.CANDS?.split(",");
  const names = Object.keys(CANDIDATES).filter((n) => !only || only.includes(n));
  const cache = loadCache("small");
  const timing: Timing = { calls: 0, detect: 0, recognize: 0, pixels: 0 };
  const engine = await createLabEngine("small", timing, { cache });
  const passesFile = "internal/lab/passes-small.json";
  const base = JSON.parse(readFileSync(passesFile, "utf8")) as Record<string, Record<string, { lines: OcrLine[]; ms: number }>>;
  const out: Record<string, Record<string, { lines: OcrLine[]; ms: number }>> = {};
  for (const s of labSamples()) {
    out[s.id] = {};
    const bmp = await loadBitmap(s.files.score);
    for (const name of names) {
      const c = CANDIDATES[name]!;
      const h = Math.max(1, Math.round((bmp.height * c.width) / bmp.width));
      const cv = new OffscreenCanvas(c.width, h);
      const ctx = cv.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(bmp as never, 0, 0, c.width, h);
      const src = ctx.getImageData(0, 0, c.width, h);
      let px = c.fn(src.data, c.width, h);
      if (c.isolate) px = isolateDigitRow(px, c.width, h);
      const before = timing.detect + timing.recognize;
      const lines = await engine.readLines(new ImageData(px, c.width, h));
      out[s.id]![name] = { lines, ms: Math.round(timing.detect + timing.recognize - before) };
    }
  }
  await engine.destroy();
  saveCache(cache);
  writeFileSync("internal/lab/passes-cyan.json", JSON.stringify(out));

  const ids = Object.keys(out).filter((id) => truthOf[id]?.ex != null);
  const rows = ["候補              正   誤  読めず  推論ms | raw300 と一致: 正  誤 | 正しく読めた件のうち cyanFill400 で読めなかった"];
  const okBase = new Set(ids.filter((id) => topValue(out[id]!.cyanFill400?.lines ?? base[id]?.cyan400?.lines ?? []) === truthOf[id]!.ex));
  for (const name of names) {
    let ok = 0, bad = 0, none = 0, ms = 0, pairOk = 0, pairBad = 0, gained = 0;
    for (const id of ids) {
      const v = topValue(out[id]![name]!.lines);
      const want = truthOf[id]!.ex;
      ms += out[id]![name]!.ms;
      if (v === null) none++;
      else if (v === want) {
        ok++;
        if (!okBase.has(id)) gained++;
      } else bad++;
      const raw = topValue(base[id]?.raw300?.lines ?? []);
      if (v !== null && v === raw) v === want ? pairOk++ : pairBad++;
    }
    rows.push(`${name.padEnd(17)} ${String(ok).padStart(4)} ${String(bad).padStart(4)} ${String(none).padStart(6)}  ${String(Math.round(ms / ids.length)).padStart(5)}  | ${String(pairOk).padStart(4)} ${String(pairBad).padStart(3)} | ${gained}`);
  }
  writeFileSync("internal/lab/cyan.txt", `n=${ids.length}\n${rows.join("\n")}\n`);
}, 7_200_000);
