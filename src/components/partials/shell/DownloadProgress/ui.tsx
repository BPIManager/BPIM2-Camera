import { Download } from "lucide-react";
import { formatBytes } from "@/lib/recognition/downloads";

interface Props {
  loaded: number;
  /** 全体の大きさ。分からなければ 0 */
  total: number;
  doneCount: number;
  fileCount: number;
}

/** 取得の進み具合のカード（通知として、画面の下に出す） */
export default function DownloadProgressCard({ loaded, total, doneCount, fileCount }: Props) {
  const ratio = total > 0 ? Math.min(1, loaded / total) : 0;
  return (
    <div className="flex w-[min(92vw,360px)] flex-col gap-2 rounded-lg border border-border bg-card p-3 text-foreground shadow-lg" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Download className="size-4 text-primary" aria-hidden />
        読み取りのモデルを取得しています
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border">
        {total > 0 ? <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round(ratio * 100)}%` }} /> : <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />}
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {total > 0 ? `${formatBytes(loaded)} / ${formatBytes(total)}` : `${formatBytes(loaded)} 取得済み`}（{doneCount}/{fileCount} ファイル）。初回だけ取得し、端末に保存します
      </p>
    </div>
  );
}
