import { useEffect, useRef, useState } from "react";
import { useCamera } from "@/hooks/camera/useCamera";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";
import type { SongProgress } from "@/lib/recognition/recognizer";
import type { Rect, Size } from "@/lib/vision/framing";
import { resolveLayout, type GuideKey, type GuideLayout } from "@/lib/vision/guides";
import CameraViewUi from "./ui";
import { useAutoCapture } from "./useAutoCapture";
import { useGuideDrag } from "./useGuideDrag";
import { usePinchZoom } from "./usePinchZoom";
import { useViewSize } from "./useViewSize";

interface Props {
  active: boolean;
  busy: boolean;
  /** 読み取り中の段階（画面に出す）。読み取っていなければ null */
  stage: string | null;
  /** 読み取りの途中でわかった曲の確定状況 */
  song: SongProgress | null;
  /** キャリブレーションした枠。未設定なら既定値 */
  layout: GuideLayout | null;
  /** 枠の基準にした写真の縦横比。あれば、その範囲を外枠として示す */
  layoutAspect: number | null;
  /** 表示領域の大きさ。設定の枠調整で同じ縦横比を使う */
  onViewSize: (size: Size) => void;
  onCapture: (image: Blob, source: "camera", regions?: Record<GuideKey, Blob>, frames?: Record<GuideKey, Rect>) => void;
  /** 画像を取り込んだとき（枠を合わせるステップに進む） */
  onImport: (image: Blob) => void;
  /** 読み取りの中止（読み取り中にシャッターボタンを押したとき） */
  onCancel: () => void;
  /** 自動撮影（静止して、枠に画面が合ったら、自動で読み取りを始める） */
  autoCapture: boolean;
  /** 使うカメラ。未選択なら背面カメラ */
  cameraId: string | null;
  /** 枠をなぞって動かしたとき（指を離したときに 1 回）。新しい配置を保存する */
  onLayoutChange: (layout: GuideLayout) => void;
  /** 読み取りの処理（自動撮影の下見も、同じ版のランタイムを使う）。決まるまで（null の間）は、自動撮影を始めない */
  ocrBackend: OcrBackend | null;
}

/** 撮影。カメラ・ズーム・枠の操作・自動撮影を束ねて、画面（ui.tsx）に渡す。シャッター時は各枠の中を切り出して読み取る */
export default function CameraView({ active, busy, stage, song, layout, layoutAspect, onViewSize, onCapture, onCancel, autoCapture, cameraId, onLayoutChange, ocrBackend, onImport }: Props) {
  const { videoRef, state, snapshot, zoom, zoomInfo, setZoom, grabGray, grabRegions } = useCamera(active, cameraId);
  const { ref: viewRef, view } = useViewSize(onViewSize);
  const pinch = usePinchZoom(zoom, setZoom, busy);
  const drag = useGuideDrag({ layout, layoutAspect, view, busy, onLayoutChange });

  // 撮影した瞬間の画像。読み取り中は、これを映像の上に出して止める（カメラを構え続けなくてよいと分かるように）
  const [frozen, setFrozen] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (frozen) URL.revokeObjectURL(frozen);
    },
    [frozen],
  );

  // 撮影の時点の、合わせ直した判定表の枠（自動撮影の呼び出しは、描画より前に走ることがあるので ref で持つ）
  const judgeSnapRef = useRef<Rect | null>(null);

  /** 撮影する（シャッターも、自動撮影も、これを使う） */
  const shoot = async () => {
    // 判定表の枠を合わせ直せていれば、その位置で切り出す（保存してある枠は変えない）
    const shot = await snapshot({ rects: judgeSnapRef.current ? { ...drag.rects, judge: judgeSnapRef.current } : drag.rects, view });
    if (!shot) return;
    setFrozen(URL.createObjectURL(shot.image));
    onCapture(shot.image, "camera", shot.regions, shot.frames);
  };

  // 自動撮影: 静止して、枠に画面が合ったら、シャッターを押したのと同じ撮影を始める。
  // 結果の画面が開いている間（active が false）は止め、読み取り中と、枠をなぞっている間は一時停止する
  const { detected, judgeSnap } = useAutoCapture({
    enabled: autoCapture && active && state === "ready" && ocrBackend !== null,
    backend: ocrBackend ?? "cpu",
    paused: busy || drag.dragging,
    grabGray,
    grabRegions,
    guides: { rects: drag.rects, view },
    onTrigger: () => void shoot(),
  });
  judgeSnapRef.current = judgeSnap;

  /** 合わせ直した判定表の枠を、保存する枠にする */
  const adoptJudgeSnap = () => {
    const { base } = drag;
    if (!judgeSnap || base.width === 0 || base.height === 0) return;
    onLayoutChange({
      ...resolveLayout(layout),
      judge: { x: (judgeSnap.x - base.x) / base.width, y: (judgeSnap.y - base.y) / base.height, width: judgeSnap.width / base.width, height: judgeSnap.height / base.height },
    });
  };

  return (
    <CameraViewUi
      camera={{ videoRef, viewRef, state, zoom, zoomInfo, onZoom: setZoom, zoomLabelVisible: pinch.labelVisible, pinchHandlers: pinch.handlers }}
      guides={{
        rects: drag.rects,
        reference: drag.reference,
        selected: drag.selected,
        detected,
        dragging: drag.dragging,
        onBegin: drag.begin,
        onMove: drag.move,
        onEnd: drag.end,
        judgeSnap,
        onAdoptJudgeSnap: adoptJudgeSnap,
      }}
      scan={{ busy, stage, song, frozen, autoCapture }}
      // 読み取り中は、シャッターが中止ボタンになる
      onShutter={() => (busy ? onCancel() : void shoot())}
      onImport={(image) => {
        setFrozen(null);
        onImport(image);
      }}
    />
  );
}
