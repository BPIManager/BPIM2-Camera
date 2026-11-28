import { useCallback, useEffect, useRef, useState } from "react";
import { openCameraStream } from "@/lib/camera/stream";
import { logEvent } from "@/lib/debug/ocrLog";
import { useFrameGrabber } from "./useFrameGrabber";
import { useStallWatchdog } from "./useStallWatchdog";

export type CameraState = "idle" | "starting" | "ready" | "denied" | "unsupported";

/** ズームの範囲。digital は、端末のカメラがズームに対応していないときの代用（映像を拡大して、中央を使う） */
export interface ZoomInfo {
  min: number;
  max: number;
  step: number;
  digital: boolean;
}

const DIGITAL_ZOOM: ZoomInfo = { min: 1, max: 4, step: 0.1, digital: true };

type ZoomCapabilities = MediaTrackCapabilities & { zoom?: { min: number; max: number; step?: number } };

/** 背面カメラを起動し、アンマウントで確実に止める。ズームは、カメラ自体のズームを使い、使えない端末では映像の拡大で代用する */
export function useCamera(enabled: boolean, deviceId: string | null = null) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [state, setState] = useState<CameraState>("idle");
  const [zoomInfo, setZoomInfo] = useState<ZoomInfo | null>(null);
  const [zoom, setZoomState] = useState(1);
  // snapshot が使う最新のズーム（コールバックを作り直さないよう、ref にも持つ）
  const digitalZoomRef = useRef(1);
  // カメラ自体のズームは、スライダーやピンチで頻繁に変わる。描画ごとに最新の値だけを送る
  const pendingZoomRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  // 映像が止まったときに、カメラを開き直すための番号（増やすと開き直す）
  const [restartKey, setRestartKey] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    let stream: MediaStream | null = null;
    let cancelled = false;
    setState("starting");
    setZoomInfo(null);
    logEvent("camera", `開く（${restartKey > 0 ? `開き直し ${restartKey} 回目` : "初回"}）`);
    openCameraStream(deviceId)
      .then(async (s) => {
        if (cancelled) {
          logEvent("camera", "開いたが、もう要らないので止める");
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const track = s.getVideoTracks()[0] ?? null;
        trackRef.current = track;
        if (track) {
          // 端末にカメラを止められた・一時的に映像が来なくなった、を記録する
          track.addEventListener("ended", () => logEvent("camera", "track が ended になった"));
          track.addEventListener("mute", () => logEvent("camera", "track が mute になった"));
          track.addEventListener("unmute", () => logEvent("camera", "track の mute が解けた"));
        }
        const hw = (track?.getCapabilities?.() as ZoomCapabilities | undefined)?.zoom;
        if (hw && hw.max > hw.min) {
          setZoomInfo({ min: hw.min, max: hw.max, step: hw.step || 0.1, digital: false });
          setZoomState(hw.min);
          digitalZoomRef.current = 1;
        } else {
          setZoomInfo(DIGITAL_ZOOM);
          setZoomState(1);
          digitalZoomRef.current = 1;
        }
        const v = videoRef.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch((e: unknown) => logEvent("camera", `再生を始められない: ${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`));
        }
        logEvent("camera", `準備できた（${track?.getSettings?.().width ?? "?"}x${track?.getSettings?.().height ?? "?"}・再生${v?.paused ? "停止中" : "中"}）`);
        setState("ready");
      })
      .catch((e: unknown) => {
        logEvent("camera", `開けない: ${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`);
        if (!cancelled) setState("denied");
      });
    return () => {
      cancelled = true;
      if (stream) logEvent("camera", "止める");
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      pendingZoomRef.current = null;
      trackRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
      // 止めた映像の最後のコマが残らないよう、映像から外す
      const v = videoRef.current;
      if (v && v.srcObject === stream) v.srcObject = null;
    };
  }, [enabled, deviceId, restartKey]);

  useStallWatchdog(enabled && state === "ready", videoRef, trackRef, () => setRestartKey((k) => k + 1));
  const grabber = useFrameGrabber(videoRef, digitalZoomRef);

  /** ズームの倍率を変える。カメラが対応していればカメラ自体のズーム、なければ映像の拡大 */
  const setZoom = useCallback(
    (value: number) => {
      if (!zoomInfo) return;
      const z = Math.min(zoomInfo.max, Math.max(zoomInfo.min, value));
      setZoomState(z);
      if (zoomInfo.digital) {
        digitalZoomRef.current = z;
        return;
      }
      pendingZoomRef.current = z;
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const next = pendingZoomRef.current;
        pendingZoomRef.current = null;
        if (next !== null) void trackRef.current?.applyConstraints({ advanced: [{ zoom: next } as unknown as MediaTrackConstraintSet] }).catch(() => undefined);
      });
    },
    [zoomInfo],
  );

  return { videoRef, state, zoom, zoomInfo, setZoom, ...grabber };
}
