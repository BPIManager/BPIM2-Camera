import { useCallback, useRef } from "react";
import { STILL_FRAME_WIDTH } from "@/lib/vision/autoCapture";
import { toGray, type Gray } from "@/lib/vision/frame";
import { guideToVideoRect, type Rect, type Size } from "@/lib/vision/framing";
import { GUIDE_KEYS, type GuideKey, type GuideRects } from "@/lib/vision/guides";
import { judgeSearchArea } from "@/lib/vision/judgeSnap";

export interface Snapshot {
  image: Blob;
  regions?: Record<GuideKey, Blob>;
  /** 枠の位置（image の画素）。パネルの中のほかの欄（使用オプションなど）の位置を求めるのに使う */
  frames?: Record<GuideKey, Rect>;
}

/** 下見用の切り出し。判定表は広めの範囲（表示の座標）と、切り出した画像の大きさ */
export interface PreviewRegions {
  crops: Record<GuideKey, ImageData>;
  judge: { area: Rect; size: Size };
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.92));

/** 映像から、撮影（全体画像と枠ごとの切り出し）・自動撮影の静止の判定用の縮小画像・下見用の切り出しを取る。デジタルズームも反映する */
export function useFrameGrabber(videoRef: React.RefObject<HTMLVideoElement | null>, digitalZoomRef: React.RefObject<number>) {
  /** 全体画像と、ガイド枠（表示座標）で切り出したスコア部・曲名帯を返す */
  const snapshot = useCallback(async (guides?: { rects: GuideRects; view: Size }): Promise<Snapshot | null> => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return null;
    const src = { width: v.videoWidth, height: v.videoHeight };
    const full = document.createElement("canvas");
    full.width = src.width;
    full.height = src.height;
    full.getContext("2d")?.drawImage(v, 0, 0);

    const crop = (r: Rect) => {
      const c = document.createElement("canvas");
      c.width = r.width;
      c.height = r.height;
      c.getContext("2d")?.drawImage(full, r.x, r.y, r.width, r.height, 0, 0, r.width, r.height);
      return toBlob(c);
    };
    // デジタルズーム中は、映像の中央を拡大して見せているので、画面に見えている範囲を保存し、枠もその拡大に合わせて映像の座標に直す
    const dz = digitalZoomRef.current;
    const toRect = (g: Rect) => guideToVideoRect(g, guides!.view, src, dz);
    const visible = guides && dz > 1 ? toRect({ x: 0, y: 0, width: guides.view.width, height: guides.view.height }) : null;
    const image = await (visible ? crop(visible) : toBlob(full));
    if (!image) return null;
    if (!guides) return { image };
    const crops = await Promise.all(GUIDE_KEYS.map(async (k) => [k, await crop(toRect(guides.rects[k]))] as const));
    if (crops.some(([, b]) => !b)) return { image };
    // 保存する画像（デジタルズーム中は見えている範囲）での、枠の位置
    const frames = Object.fromEntries(
      GUIDE_KEYS.map((k) => {
        const r = toRect(guides.rects[k]);
        return [k, visible ? { ...r, x: r.x - visible.x, y: r.y - visible.y } : r];
      }),
    ) as Record<GuideKey, Rect>;
    return { image, regions: Object.fromEntries(crops) as Record<GuideKey, Blob>, frames };
  }, []);

  /** 自動撮影の静止の判定用に、映像を小さな輝度画像にして返す（保存や撮影はしない。軽い） */
  const grabGray = useCallback((): Gray | null => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return null;
    const w = STILL_FRAME_WIDTH;
    const h = Math.max(1, Math.round((v.videoHeight * w) / v.videoWidth));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(v, 0, 0, w, h);
    return toGray(ctx.getImageData(0, 0, w, h).data, w, h);
  }, []);

  /**
   * 白枠の 3 か所を、下見の OCR 用に小さく切り出す（PNG のバイト列）。デジタルズームも反映する。
   * 判定表は、枠を合わせ直すために、枠のまわりを広めに切り出す（その範囲と、切り出した画像の大きさも返す）
   */
  const previewCanvases = useRef<Partial<Record<GuideKey, HTMLCanvasElement>>>({});
  const grabRegions = useCallback(async (guides: { rects: GuideRects; view: Size }): Promise<PreviewRegions | null> => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return null;
    const src = { width: v.videoWidth, height: v.videoHeight };
    // 下見は粗くてよい。枠ごとの横幅の上限
    const TARGET: Record<GuideKey, number> = { score: 320, title: 640, judge: 480 };
    const out = {} as Record<GuideKey, ImageData>;
    const judgeArea = judgeSearchArea(guides.rects.judge, guides.view);
    let judgeSize: Size = { width: 0, height: 0 };
    for (const k of GUIDE_KEYS) {
      const r = guideToVideoRect(k === "judge" ? judgeArea : guides.rects[k], guides.view, src, digitalZoomRef.current);
      if (r.width < 4 || r.height < 4) return null;
      const scale = Math.min(1, TARGET[k] / r.width);
      // 画素のまま渡す（PNG に符号化して、Worker で復号する手間を省く）。キャンバスは使い回す
      const c = (previewCanvases.current[k] ??= document.createElement("canvas"));
      const w = Math.max(1, Math.round(r.width * scale));
      const h = Math.max(1, Math.round(r.height * scale));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(v, r.x, r.y, r.width, r.height, 0, 0, w, h);
      out[k] = ctx.getImageData(0, 0, w, h);
      if (k === "judge") judgeSize = { width: c.width, height: c.height };
    }
    return { crops: out, judge: { area: judgeArea, size: judgeSize } };
  }, []);

  return { snapshot, grabGray, grabRegions };
}
