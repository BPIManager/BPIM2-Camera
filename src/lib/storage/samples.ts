import { getDb } from "./db";
import type { TrainingSample } from "@/types/storage";

export async function saveSample(sample: TrainingSample): Promise<void> {
  await (await getDb()).put("samples", sample);
}

/** 送る必要があるか。未送信、または画像を含める設定なのに画像なしで送っただけのもの */
export function needsUpload(s: TrainingSample, includeImage: boolean): boolean {
  return s.uploadedAt === undefined || (includeImage && s.uploadedWithImage === false);
}

export async function listSamples(): Promise<TrainingSample[]> {
  return (await getDb()).getAllFromIndex("samples", "by-date");
}

export async function countSamples(): Promise<number> {
  return (await getDb()).count("samples");
}

export async function clearSamples(): Promise<void> {
  await (await getDb()).clear("samples");
}

/** 未送信の件数 */
export async function countPendingSamples(includeImage = true): Promise<number> {
  return (await listSamples()).filter((s) => needsUpload(s, includeImage)).length;
}

/**
 * 送信済みの印を付ける。送っている間に内容が変わっていた（rev が進んだ）ときは付けず、次の機会に送り直す。
 * 写真の全体を送れたときは、端末の容量を使わないよう、写真は消して送った印だけ残す
 */
export async function markUploaded(id: string, rev: number, withImage: boolean, at = Date.now(), fullSent = false): Promise<void> {
  const db = await getDb();
  const s = await db.get("samples", id);
  if (!s || (s.rev ?? 0) !== rev) return;
  const { fullImage, ...rest } = s;
  const dropFull = fullSent && fullImage !== undefined;
  await db.put("samples", { ...(dropFull ? rest : s), uploadedAt: at, uploadedWithImage: withImage, ...(dropFull ? { fullImageUploaded: true } : {}) });
}

/** 読み取り後に貯めたサンプルへ、ユーザーが確定した値（正解ラベル）を入れる。送信済みでも、送り直すよう未送信に戻す */
export async function confirmSample(
  id: string,
  label: Pick<TrainingSample, "chart" | "exScore" | "autoConfirmed" | "correctedFields"> & Partial<Pick<TrainingSample, "useOption" | "missCount" | "fast" | "slow">>,
): Promise<boolean> {
  const db = await getDb();
  const s = await db.get("samples", id);
  if (!s) return false;
  const { uploadedAt: _sent, uploadedWithImage: _img, ...rest } = s;
  await db.put("samples", { ...rest, ...label, confirmed: true, rev: (s.rev ?? 0) + 1 });
  return true;
}
