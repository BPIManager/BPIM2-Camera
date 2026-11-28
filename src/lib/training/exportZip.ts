import { zipSync } from "fflate";
import type { TrainingSample } from "@/types/storage";

import type { TrainingLabel, LabelImages } from "@/types/training";
export function sampleLabel(s: TrainingSample, images: LabelImages): TrainingLabel {
  return {
    id: s.id,
    createdAt: s.createdAt,
    playSide: s.playSide,
    exScore: s.exScore,
    digits: s.exScore === null ? null : String(s.exScore),
    songId: s.chart?.songId ?? null,
    title: s.chart?.title ?? null,
    level: s.chart?.level ?? null,
    difficulty: s.chart?.difficulty ?? null,
    notes: s.chart?.notes ?? null,
    confirmed: s.confirmed !== false,
    autoConfirmed: s.autoConfirmed,
    correctedFields: s.correctedFields,
    useOption: s.useOption ?? null,
    missCount: s.missCount ?? null,
    fast: s.fast ?? null,
    slow: s.slow ?? null,
    ocr: s.ocr,
    ...images,
  };
}

const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/** パネルの中のほかの欄の切り出しと、そのファイル名 */
export const EXTRA_IMAGES = [
  ["useOption", "option.jpg"],
  ["fastSlow", "fastslow.jpg"],
  ["missCount", "miss.jpg"],
] as const;

/**
 * 学習サンプルを zip にまとめる。画像は枠で切り出した欄だけ（写真の全体は R2 へ送るだけで、zip には入れない）。
 * labels.json に正解ラベルを入れる。
 */
export async function buildTrainingZip(samples: readonly TrainingSample[]): Promise<{ blob: Blob; labels: TrainingLabel[] }> {
  const files: Record<string, Uint8Array> = {};
  const labels: TrainingLabel[] = [];
  for (const s of samples) {
    const scoreImage = `images/${s.id}_score.jpg`;
    const titleImage = `images/${s.id}_title.jpg`;
    files[scoreImage] = await bytes(s.scoreCrop);
    files[titleImage] = await bytes(s.titleCrop);
    const judgeImage = s.judgeCrop ? `images/${s.id}_judge.jpg` : undefined;
    if (judgeImage && s.judgeCrop) files[judgeImage] = await bytes(s.judgeCrop);
    const extra: LabelImages = {};
    for (const [k, name] of EXTRA_IMAGES) {
      const blob = s.extraCrops?.[k];
      if (!blob) continue;
      const path = `images/${s.id}_${name}`;
      files[path] = await bytes(blob);
      extra[`${k}Image`] = path;
    }
    labels.push(sampleLabel(s, { scoreImage, titleImage, judgeImage, ...extra }));
  }
  files["labels.json"] = new TextEncoder().encode(JSON.stringify(labels, null, 2));
  return { blob: new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }), labels };
}
