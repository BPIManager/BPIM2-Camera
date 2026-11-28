import { useState } from "react";
import type { CameraState, ZoomInfo } from "@/hooks/camera/useCamera";
import type { SongProgress } from "@/lib/recognition/recognizer";
import type { Rect } from "@/lib/vision/framing";
import GuideFrames, { type GuideFramesProps } from "./GuideFrames";
import ScanOverlay from "./ScanOverlay";
import ShutterBar from "./ShutterBar";
import ZoomSlider from "./ZoomSlider";

interface Props {
  camera: {
    videoRef: React.RefObject<HTMLVideoElement | null>;
    /** 映像を置く領域。大きさを測る */
    viewRef: React.RefObject<HTMLDivElement | null>;
    state: CameraState;
    zoom: number;
    zoomInfo: ZoomInfo | null;
    onZoom: (zoom: number) => void;
    /** ピンチ中に、いまの倍率を大きく出す */
    zoomLabelVisible: boolean;
    pinchHandlers: Pick<React.DOMAttributes<HTMLDivElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel">;
  };
  guides: Omit<GuideFramesProps, "busy"> & {
    /** 枠をなぞっている間（合わせ直した枠の案内は出さない） */
    dragging: boolean;
    /** 自動撮影の下見で合わせ直した判定表の枠。出さないときは null */
    judgeSnap: Rect | null;
    onAdoptJudgeSnap: () => void;
  };
  scan: {
    busy: boolean;
    /** 読み取り中の段階。読み取っていなければ null */
    stage: string | null;
    song: SongProgress | null;
    /** 撮影した瞬間の画像。読み取り中は、これを映像の上に出して止める */
    frozen: string | null;
    autoCapture: boolean;
  };
  onShutter: () => void;
  onImport: (image: File) => void;
}

function guideMessage({ busy, frozen, detected, autoCapture }: { busy: boolean; frozen: boolean; detected: boolean; autoCapture: boolean }): string {
  if (frozen) return "読み取っています。カメラはもう動かして大丈夫です";
  if (busy) return "読み取っています";
  if (detected) return "そのまま動かさないでください";
  return autoCapture ? "白枠を画面の各部分に重ねると、自動で読み取ります（枠はなぞって動かせます）" : "白枠を画面の各部分に重ねてください";
}

const CAMERA_MESSAGES: Partial<Record<CameraState, string>> = {
  denied: "カメラが許可されていません。画像の取り込みは使えます",
  unsupported: "この端末ではカメラを使えません。画像の取り込みは使えます",
  starting: "カメラを起動しています",
};

/** 撮影画面。映像の上に撮影枠を重ね、下にシャッターなどのボタンを置く */
export default function CameraViewUi({ camera, guides, scan, onShutter, onImport }: Props) {
  // ズーム。ふだんは隠しておき、シャッターの右のボタンで、下からスライダーを出す
  const [zoomOpen, setZoomOpen] = useState(false);
  const { busy } = scan;
  const showFrozen = busy && scan.frozen !== null;
  const { judgeSnap, onAdoptJudgeSnap, dragging, ...frames } = guides;

  return (
    <div className="relative flex h-full flex-col bg-background">
      <div
        ref={camera.viewRef}
        className="relative min-h-0 flex-1 touch-none overflow-hidden select-none [-webkit-touch-callout:none]"
        // 映像や撮影直後の画像を長押ししたときの、保存・共有のメニューを出さない（Android・iOS）
        onContextMenu={(e) => e.preventDefault()}
        {...camera.pinchHandlers}
      >
        <video
          ref={camera.videoRef}
          className="size-full object-cover"
          // カメラのズームに対応していない端末では、映像を中央から拡大する（撮影するときの座標変換も、この倍率を使う）
          style={camera.zoomInfo?.digital ? { transform: `scale(${camera.zoom})` } : undefined}
          playsInline
          muted
        />
        {showFrozen && <img src={scan.frozen!} alt="" className="absolute inset-0 size-full object-cover" />}
        <GuideFrames {...frames} busy={busy} />
        <p className="pointer-events-none absolute inset-x-0 top-3 px-4 text-center text-sm font-medium">{guideMessage({ busy, frozen: showFrozen, detected: guides.detected, autoCapture: scan.autoCapture })}</p>
        {judgeSnap && !busy && !dragging && (
          <div className="pointer-events-none absolute rounded-sm border-2 border-dashed border-success" style={{ left: judgeSnap.x, top: judgeSnap.y, width: judgeSnap.width, height: judgeSnap.height }}>
            <button type="button" onClick={onAdoptJudgeSnap} className="pointer-events-auto absolute -bottom-8 left-0 rounded-full bg-scrim px-2 py-1 text-xs whitespace-nowrap">
              判定の枠をここに合わせる
            </button>
          </div>
        )}
        {busy && <ScanOverlay rects={guides.rects} stage={scan.stage} song={scan.song} />}
        {camera.zoomLabelVisible && camera.zoomInfo && <p className="pointer-events-none absolute inset-x-0 top-14 text-center text-3xl font-semibold tabular-nums drop-shadow">{camera.zoom.toFixed(1)}×</p>}
        {zoomOpen && camera.zoomInfo && !busy && <ZoomSlider zoom={camera.zoom} zoomInfo={camera.zoomInfo} onZoom={camera.onZoom} />}
        {camera.state !== "ready" && <p className="absolute inset-x-0 top-1/2 px-6 text-center text-sm text-muted-foreground">{CAMERA_MESSAGES[camera.state]}</p>}
      </div>
      <ShutterBar busy={busy} ready={camera.state === "ready"} zoomable={camera.zoomInfo !== null} zoomOpen={zoomOpen} onToggleZoom={() => setZoomOpen((v) => !v)} onShutter={onShutter} onImport={onImport} />
    </div>
  );
}
