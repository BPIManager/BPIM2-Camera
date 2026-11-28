import { LoaderCircle, RotateCcw, Wand2 } from "lucide-react";
import GuideCanvas from "@/components/partials/common/GuideCanvas";
import Button from "@/components/ui/button";
import type { GuideLayout } from "@/lib/vision/guides";

export type DetectStatus = "running" | "found" | "missed";

interface Props {
  layout: GuideLayout;
  onLayoutChange: (layout: GuideLayout) => void;
  /** 枠を合わせる背景の画像（取り込んだ写真） */
  imageUrl: string | null;
  aspect: number;
  status: DetectStatus;
  /** 自動で合わせた位置がある（なければ、戻す先は初期位置） */
  hasDetected: boolean;
  onReset: () => void;
  canConfirm: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function StatusMessage({ status }: { status: DetectStatus }) {
  if (status === "running")
    return (
      <>
        <LoaderCircle className="size-4 animate-spin" aria-hidden /> 画像から枠の位置を探しています
      </>
    );
  if (status === "found")
    return (
      <>
        <Wand2 className="size-4 text-primary" aria-hidden /> 自動で枠を合わせました。ずれていれば、枠をなぞって直してください
      </>
    );
  return <>自動では合わせられませんでした。スコア・曲名・判定の枠を、画面の各部分に合わせてください</>;
}

/** 取り込んだ画像に、撮影枠を合わせる画面 */
export default function ImportFrameEditorUi({ layout, onLayoutChange, imageUrl, aspect, status, hasDetected, onReset, canConfirm, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top)]">
      <header className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="font-medium">枠を合わせる</h2>
        <Button variant="ghost" size="sm" disabled={status === "running"} onClick={onReset}>
          <RotateCcw /> {hasDetected ? "自動の位置" : "初期位置"}
        </Button>
      </header>
      <p className="flex items-center gap-2 px-4 pt-3 text-sm text-muted-foreground" role="status">
        <StatusMessage status={status} />
      </p>
      <GuideCanvas layout={layout} onChange={onLayoutChange} aspect={aspect} background={imageUrl} disabled={status === "running"} />
      <footer className="grid grid-cols-2 gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button variant="secondary" onClick={onCancel}>
          キャンセル
        </Button>
        <Button disabled={!canConfirm} onClick={onConfirm}>
          読み取る
        </Button>
      </footer>
    </div>
  );
}
