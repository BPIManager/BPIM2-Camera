import { useState } from "react";
import { Check, ChevronUp, Download, Loader2, RefreshCw } from "lucide-react";
import Button from "@/components/ui/button";
import type { SyncTarget } from "@/lib/bpi/syncTarget";
import { cn } from "@/lib/utils";
import ServiceIcon from "./ServiceIcon";
import SyncTargetMenu from "./SyncTargetMenu";
import type { ResultSync } from "./useResultSync";

interface Props {
  imageSaved: boolean;
  onSaveImage: () => void;
  sync: ResultSync;
  syncTarget: SyncTarget;
  onSyncTargetChange: (target: SyncTarget) => void;
}

/** 画面下の、画像保存と同期のボタン。同期のボタンの横のアイコンが送り先で、右の矢印から、送り先と BPIM2 の保存先を選べる */
export default function ResultActions({ imageSaved, onSaveImage, sync, syncTarget, onSyncTargetChange }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const label = sync.syncing ? "同期中" : sync.allDone ? "同期済み" : "同期";
  return (
    <div className="grid shrink-0 grid-cols-[1fr_1.4fr] gap-2 border-t border-border bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Button variant="secondary" className="px-2" disabled={imageSaved} onClick={onSaveImage}>
        {imageSaved ? <Check /> : <Download />} {imageSaved ? "画像保存済み" : "画像保存"}
      </Button>
      <div className="relative flex">
        <Button variant="secondary" className="min-w-0 flex-1 gap-1.5 rounded-r-none px-2" title={sync.title} disabled={!sync.canRun || sync.syncing || sync.allDone} onClick={sync.run}>
          {sync.syncing ? <Loader2 className="animate-spin" /> : sync.allDone ? <Check /> : <RefreshCw />}
          <span className="truncate">{label}</span>
          <span className="flex shrink-0 items-center gap-1">
            {sync.services.map((s) => (
              <ServiceIcon key={s.id} service={s} />
            ))}
          </span>
        </Button>
        <Button
          variant="secondary"
          size="icon"
          className="w-9 shrink-0 rounded-l-none border-l border-border"
          aria-label="同期の送り先を選ぶ"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          disabled={sync.syncing}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <ChevronUp className={cn("transition-transform", menuOpen && "rotate-180")} />
        </Button>
        {menuOpen && <SyncTargetMenu value={syncTarget} onChange={onSyncTargetChange} onClose={() => setMenuOpen(false)} services={sync.services} onToggle={sync.toggleService} onRevert={sync.revert} />}
      </div>
    </div>
  );
}
