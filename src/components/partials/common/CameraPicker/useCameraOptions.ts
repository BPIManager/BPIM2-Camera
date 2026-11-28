import { useEffect, useState } from "react";
import { listCameras, type CameraOption } from "@/lib/camera/stream";

export type CameraListStatus = "loading" | "ready" | "denied" | "unsupported";

/** 端末のカメラの一覧。カメラの許可を得てから取る */
export function useCameraOptions() {
  const [status, setStatus] = useState<CameraListStatus>("loading");
  const [cameras, setCameras] = useState<CameraOption[]>([]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    let cancelled = false;
    listCameras()
      .then((list) => {
        if (cancelled) return;
        setCameras(list);
        setStatus("ready");
      })
      .catch(() => !cancelled && setStatus("denied"));
    return () => {
      cancelled = true;
    };
  }, []);

  return { status, cameras };
}
