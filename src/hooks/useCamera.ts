import { useCallback, useEffect, useRef, useState } from "react";
import { openCameraStream } from "@/lib/camera/stream";
import { logEvent } from "@/lib/debug/ocrLog";
import { guideToVideoRect, type Rect, type Size } from "@/lib/vision/framing";
import { STILL_FRAME_WIDTH } from "@/lib/vision/autoCapture";
import { toGray, type Gray } from "@/lib/vision/frame";
import { GUIDE_KEYS, type GuideKey, type GuideRects } from "@/lib/vision/guides";
import { judgeSearchArea } from "@/lib/vision/judgeSnap";

export interface Snapshot {
  image: Blob;
  regions?: Record<GuideKey, Blob>;
  /** 枠の位置（image の画素）。パネルの中のほかの欄（使用オプションなど）の位置を求めるのに使う */
  frames?: Record<GuideKey, Rect>;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/jpeg", 0.92));

/** 下見用の切り出し。判定表は広めの範囲（表示の座標）と、切り出した画像の大きさ */
export interface PreviewRegions {
  crops: Record<GuideKey, ImageData>;
  judge: { area: Rect; size: Size };
}

export type CameraState = "idle" | "starting" | "ready" | "denied" | "unsupported";

/** ズームの範囲。digital は、端末のカメラがズームに対応していないときの代用（映像を拡大して、中央を使う） */
export interface ZoomInfo {
  min: number;
  max: number;
  step: number;
  digital: boolean;
}

/** 映像が止まっていないかを確かめる間隔（ミリ秒）と、コマが進まないのが何回続いたら開き直すか */
const STALL_CHECK_MS = 1000;
const STALL_CHECKS = 3;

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

  // 映像が止まっていないかを見張る。アプリを裏に回して戻ったときや、結果の画面を閉じてカメラを開き直したときに、
  // 映像が止まったままになることがある（カメラが端末に止められる・再生が始まらない）
  useEffect(() => {
    if (!enabled || state !== "ready") return;
    let lastTime = -1;
    let stalled = 0;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      const v = videoRef.current;
      const track = trackRef.current;
      if (!v) return;
      // カメラが止められた：開き直す
      if (!track || track.readyState === "ended") {
        logEvent("camera", "見張り: カメラが止められている。開き直す");
        setRestartKey((k) => k + 1);
        return;
      }
      // 再生が止まっている：再生し直す
      if (v.paused) {
        logEvent("camera", "見張り: 再生が止まっている。再生し直す");
        void v.play().catch((e: unknown) => logEvent("camera", `再生し直せない: ${e instanceof Error ? `${e.name} ${e.message}` : String(e)}`));
        return;
      }
      // 再生中なのに、コマが進まない状態が続く：開き直す
      stalled = v.currentTime === lastTime ? stalled + 1 : 0;
      lastTime = v.currentTime;
      if (stalled >= STALL_CHECKS) {
        logEvent("camera", `見張り: コマが ${STALL_CHECKS} 回続けて進まない（track: ${track.readyState}${track.muted ? "・mute" : ""}）。開き直す`);
        setRestartKey((k) => k + 1);
      }
    };
    const onVisible = () => {
      logEvent("camera", `表示: ${document.visibilityState}`);
      if (document.visibilityState !== "visible") return;
      lastTime = -1;
      stalled = 0;
      check();
    };
    const timer = setInterval(check, STALL_CHECK_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, state]);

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

  return { videoRef, state, snapshot, zoom, zoomInfo, setZoom, grabGray, grabRegions };
}
