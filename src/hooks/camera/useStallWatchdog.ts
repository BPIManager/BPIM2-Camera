import { useEffect, useRef } from "react";
import { logEvent } from "@/lib/debug/ocrLog";

/** 映像が止まっていないかを確かめる間隔（ミリ秒）と、コマが進まないのが何回続いたら開き直すか */
const STALL_CHECK_MS = 1000;
const STALL_CHECKS = 3;

const describe = (e: unknown) => (e instanceof Error ? `${e.name} ${e.message}` : String(e));

/**
 * 映像が止まっていないかを見張る。アプリを裏に回して戻ったときや、結果の画面を閉じてカメラを開き直したときに、
 * 映像が止まったままになることがある（カメラが端末に止められる・再生が始まらない）。止まっていたら、再生し直すか onRestart でカメラを開き直す
 */
export function useStallWatchdog(active: boolean, videoRef: React.RefObject<HTMLVideoElement | null>, trackRef: React.RefObject<MediaStreamTrack | null>, onRestart: () => void) {
  // 呼び出しごとに作り直される onRestart を、見張りのやり直しに使わない
  const restartRef = useRef(onRestart);
  restartRef.current = onRestart;
  useEffect(() => {
    if (!active) return;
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
        restartRef.current();
        return;
      }
      // 再生が止まっている：再生し直す
      if (v.paused) {
        logEvent("camera", "見張り: 再生が止まっている。再生し直す");
        void v.play().catch((e: unknown) => logEvent("camera", `再生し直せない: ${describe(e)}`));
        return;
      }
      // 再生中なのに、コマが進まない状態が続く：開き直す
      stalled = v.currentTime === lastTime ? stalled + 1 : 0;
      lastTime = v.currentTime;
      if (stalled >= STALL_CHECKS) {
        logEvent("camera", `見張り: コマが ${STALL_CHECKS} 回続けて進まない（track: ${track.readyState}${track.muted ? "・mute" : ""}）。開き直す`);
        restartRef.current();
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
  }, [active, videoRef, trackRef]);
}
