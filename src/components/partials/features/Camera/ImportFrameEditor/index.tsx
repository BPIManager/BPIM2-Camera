import { useEffect, useState } from "react";
import type { OcrEngine } from "@/lib/recognition/paddle/engine";
import type { SongMasterEntry } from "@/lib/songs/types";
import type { Rect } from "@/lib/vision/framing";
import type { GuideKey, GuideLayout } from "@/lib/vision/guides";
import { cropRegions, detectFrames, layoutToPixels } from "@/lib/vision/importFrames";
import ImportFrameEditorUi, { type DetectStatus } from "./ui";

interface Props {
  image: Blob;
  /** 自動で合わせられなかったときの枠（保存済みの枠など） */
  fallback: GuideLayout;
  /** 枠の自動推定に使う OCR。準備ができていなければ null（自動推定はしない） */
  getEngine: () => OcrEngine | null;
  /** 曲データ（曲名の行を、枠の手がかりにする） */
  songs: readonly SongMasterEntry[];
  /** プレーサイドの設定（自動なら、1P・2P の両方で当てはめる） */
  playSide: "1P" | "2P" | "auto";
  /** 枠を確定したとき。枠の中を切り出した画像を渡す */
  onConfirm: (regions: Record<GuideKey, Blob>, frames: Record<GuideKey, Rect>) => void;
  onCancel: () => void;
}

/**
 * 取り込んだ画像に、撮影枠を合わせるステップ。まず自動で枠を置き、ずれていればユーザーが直して「読み取る」で確定する。
 * 確定したら、撮影と同じく、枠の中を切り出して読む
 */
export default function ImportFrameEditor({ image, fallback, getEngine, songs, playSide, onConfirm, onCancel }: Props) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [layout, setLayout] = useState<GuideLayout>(fallback);
  const [detected, setDetected] = useState<GuideLayout | null>(null);
  const [status, setStatus] = useState<DetectStatus>("running");
  const [cropping, setCropping] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    let alive = true;
    let bmp: ImageBitmap | null = null;
    void (async () => {
      try {
        bmp = await createImageBitmap(image);
        if (!alive) return bmp.close();
        setBitmap(bmp);
        const engine = getEngine();
        const fit = engine ? await detectFrames(bmp, engine, songs, playSide) : null;
        if (!alive) return;
        if (fit) {
          setLayout(fit.layout);
          setDetected(fit.layout);
        }
        setStatus(fit ? "found" : "missed");
      } catch {
        if (alive) setStatus("missed");
      }
    })();
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
      bmp?.close();
    };
    // 画像ごとに 1 回だけ推定する
  }, [image]);

  const confirm = async () => {
    if (!bitmap) return;
    setCropping(true);
    try {
      onConfirm(await cropRegions(bitmap, layout), layoutToPixels(layout, bitmap));
    } finally {
      setCropping(false);
    }
  };

  return (
    <ImportFrameEditorUi
      layout={layout}
      onLayoutChange={setLayout}
      imageUrl={imageUrl}
      aspect={bitmap ? bitmap.width / bitmap.height : 9 / 16}
      status={status}
      hasDetected={detected !== null}
      onReset={() => setLayout(detected ?? fallback)}
      canConfirm={bitmap !== null && status !== "running" && !cropping}
      onConfirm={() => void confirm()}
      onCancel={onCancel}
    />
  );
}
