import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { it } from "vitest";
import { readScoreByGlyphs } from "@/lib/recognition/glyphs/readScore";
import { locateScoreChains } from "@/lib/recognition/glyphs/locate";
import { readNumber } from "@/lib/recognition/glyphs/classifier";
import { colorMask, isCyan, normalizeGlyph } from "@/lib/recognition/glyphs/segment";
import type { DigitModel } from "@/types/recognition";
import { labSamples, loadTruth } from "./labCommon";

/**
 * 数字の見本（public/models/digits.json）による、スコア欄の読み取りの正確さと速さ: pnpm eval ocrLabGlyph
 * OCR を使わない読み（数 ms）が、OCR の 1 回目の読みの裏付けになるかを見る。結果は internal/lab/glyph.json
 */
it("ocrLabGlyph", async () => {
  const model = JSON.parse(readFileSync("public/models/digits.json", "utf8")) as DigitModel;
  const truth = loadTruth();
  const HEIGHT = Number(process.env.GLYPH_HEIGHT ?? 0);
  const rows: { id: string; truth: number | null; seg: number | null; chain: number | null; segConf: number | null; ms: number }[] = [];
  for (const s of labSamples()) {
    const t0 = performance.now();
    let img = sharp(s.files.score);
    if (HEIGHT) img = img.resize({ height: HEIGHT });
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
    // 1) 枠の中の水色の成分を、そのまま桁に切る
    const seg = readScoreByGlyphs(px, model);
    // 2) 数字列らしい連鎖を探してから読む（バッジなどを巻き込みにくい）
    const chains = locateScoreChains(px.data, px.width, px.height, 4);
    const mask = colorMask(px.data, isCyan);
    let chain: number | null = null;
    for (const c of chains) {
      if (c.boxes.length < 3 || c.boxes.length > 4) continue;
      const glyphs = c.boxes.map((b) => ({ x: b.x0, y: b.y0, width: b.x1 - b.x0 + 1, height: b.y1 - b.y0 + 1, vector: normalizeGlyph(mask, px.width, b) }));
      const r = readNumber(model, glyphs);
      if (r) {
        chain = r.value;
        break;
      }
    }
    rows.push({ id: s.id, truth: truth[s.id]?.ex ?? null, seg: seg?.value ?? null, chain, segConf: seg?.confidence ?? null, ms: Math.round((performance.now() - t0) * 10) / 10 });
  }
  writeFileSync(`internal/lab/glyph${HEIGHT ? `-h${HEIGHT}` : ""}.json`, JSON.stringify(rows, null, 1));
}, 600_000);
