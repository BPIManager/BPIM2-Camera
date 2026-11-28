import { Pencil, Share2, X } from "lucide-react";
import Button from "@/components/ui/button";
import DifficultyBadge from "@/components/ui/difficulty-badge";
import { DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { SyncStatus } from "@/hooks/bpi/useBpimSync";
import ResultChips from "./ResultChips";
import SyncChip from "./SyncChip";
import type { ResultEditor } from "./useResultEditor";

const iconButton = "size-8 shrink-0 text-muted-foreground";

interface Props {
  ed: ResultEditor;
  syncStatus: SyncStatus;
  onRetrySync: () => void;
  editingSong: boolean;
  onToggleEditingSong: () => void;
  onShare: () => void;
  onClose: () => void;
}

/** 曲名（と曲を直す鉛筆）、BPIM2 への保存の状況、シェア・閉じる、難易度とクリアランプなどのチップ */
export default function ResultHeader({ ed, syncStatus, onRetrySync, editingSong, onToggleEditingSong, onShare, onClose }: Props) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <DrawerTitle className="min-w-0 text-lg font-semibold">{ed.chart?.title ?? "曲を選んでください"}</DrawerTitle>
          <Button variant="ghost" size="icon" className={iconButton} aria-label="曲を変更" aria-pressed={editingSong} onClick={onToggleEditingSong}>
            <Pencil />
          </Button>
        </div>
        <SyncChip status={syncStatus} onRetry={onRetrySync} />
        <Button size="icon" className="size-8 shrink-0" aria-label="シェア" disabled={!ed.record} onClick={onShare}>
          <Share2 />
        </Button>
        <Button variant="ghost" size="icon" className={iconButton} aria-label="閉じる" onClick={onClose}>
          <X />
        </Button>
      </div>
      <DrawerDescription className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {ed.chart ? (
          <>
            <DifficultyBadge playStyle={ed.chart.playStyle} difficulty={ed.chart.difficulty} level={ed.chart.level} />
            <ResultChips clearType={ed.clearType} onClearType={ed.setClearType} useOption={ed.useOption} onUseOption={ed.setUseOption} counts={ed.counts} onCount={ed.setCount} />
          </>
        ) : (
          "読み取れなかった項目は手で入力できます"
        )}
      </DrawerDescription>
    </header>
  );
}
