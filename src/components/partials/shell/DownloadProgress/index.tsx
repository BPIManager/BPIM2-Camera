import { useEffect, useSyncExternalStore } from "react";
import { toast, Toaster } from "sonner";
import { getDownloads, subscribeDownloads } from "@/lib/recognition/downloads";
import DownloadProgressCard from "./ui";

const TOASTER = "downloads";
const TOAST_ID = "ocr-download";

/**
 * OCR のモデル・ランタイムを取得している間、画面下部に進み具合を出す。取得し終えたら閉じる。
 * 通常の通知（画面上部）とは別の Toaster に出す
 */
export default function DownloadProgress() {
  const downloads = useSyncExternalStore(subscribeDownloads, getDownloads);
  const active = downloads.some((d) => !d.done);
  const loaded = downloads.reduce((a, d) => a + d.loaded, 0);
  // 大きさが分からないもの（圧縮して送られたもの）があれば、全体の大きさは出さない
  const known = downloads.every((d) => d.done || d.total > 0);
  const total = known ? downloads.reduce((a, d) => a + Math.max(d.total, d.loaded), 0) : 0;
  const doneCount = downloads.filter((d) => d.done).length;

  useEffect(() => {
    if (!active) {
      toast.dismiss(TOAST_ID);
      return;
    }
    toast.custom(() => <DownloadProgressCard loaded={loaded} total={total} doneCount={doneCount} fileCount={downloads.length} />, { id: TOAST_ID, toasterId: TOASTER, duration: Number.POSITIVE_INFINITY });
  }, [active, loaded, total, doneCount, downloads.length]);

  // 画面下のタブに重ならないよう、少し上に出す
  return <Toaster id={TOASTER} position="bottom-center" offset={{ bottom: "calc(env(safe-area-inset-bottom) + 4.5rem)" }} theme="dark" />;
}
