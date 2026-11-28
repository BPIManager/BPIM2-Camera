import type { CameraOption } from "@/lib/camera/stream";
import type { CameraListStatus } from "./useCameraOptions";

interface Props {
  status: CameraListStatus;
  cameras: readonly CameraOption[];
  /** 選んだカメラの deviceId。null は「自動（背面カメラ）」 */
  value: string | null;
  onChange: (deviceId: string | null) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** 選んだカメラの映像を映せない */
  previewFailed: boolean;
}

/** 使うカメラをセレクトボックスで選ぶ。下に、選んだカメラの映像をプレビューする */
export default function CameraPickerUi({ status, cameras, value, onChange, videoRef, previewFailed }: Props) {
  if (status === "unsupported") return <p className="text-sm text-muted-foreground">この端末ではカメラを使えません。画像の取り込みは使えます。</p>;
  if (status === "denied") return <p className="text-sm text-muted-foreground">カメラが許可されていません。ブラウザの設定で許可すると、選べるようになります。画像の取り込みは使えます。</p>;

  // 保存済みのカメラが、いまの一覧にないときは「自動」として扱う
  const current = cameras.some((c) => c.deviceId === value) ? (value ?? "") : "";
  return (
    <div className="flex flex-col gap-3">
      <select aria-label="使うカメラ" disabled={status !== "ready"} value={current} onChange={(e) => onChange(e.target.value || null)} className="h-12 w-full rounded-md border border-border bg-background px-3 text-base disabled:opacity-50">
        <option value="">自動（背面カメラ）</option>
        {cameras.map((c) => (
          <option key={c.deviceId} value={c.deviceId}>
            {c.label}
          </option>
        ))}
      </select>
      <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border bg-card select-none [-webkit-touch-callout:none]" onContextMenu={(e) => e.preventDefault()}>
        <video ref={videoRef} className="size-full object-cover" playsInline muted />
        {(status === "loading" || previewFailed) && <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-muted-foreground">{status === "loading" ? "カメラを確認しています" : "このカメラの映像を表示できません"}</p>}
      </div>
    </div>
  );
}
