import { useEffect, useState } from "react";
import { openCameraStream } from "@/lib/camera/stream";

/** 選んだカメラの映像を、video に映す。選び直すたびに開き直し、外れるときに止める。映せなければ true を返す */
export function useCameraPreview(videoRef: React.RefObject<HTMLVideoElement | null>, enabled: boolean, deviceId: string | null): boolean {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    setFailed(false);
    openCameraStream(deviceId)
      .then(async (s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const v = videoRef.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => undefined);
        }
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [enabled, deviceId, videoRef]);
  return failed;
}
