import { useState } from "react";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import type { SyncTarget } from "@/lib/bpi/syncTarget";
import type { ResultTab } from "@/lib/result/resultTab";
import type { SongMasterEntry } from "@/lib/songs/types";
import { cn } from "@/lib/utils";
import ResultActions from "./ResultActions";
import ResultHeader from "./ResultHeader";
import ResultStats from "./ResultStats";
import SongPicker from "./SongPicker";
import SongTabs, { type SongTabsContext } from "./SongTabs";
import type { ResultEditor } from "./useResultEditor";
import type { ResultSync } from "./useResultSync";
import type { ScorePreview } from "./useScorePreview";

interface Props {
  ed: ResultEditor;
  preview: ScorePreview;
  sync: ResultSync;
  songs: readonly SongMasterEntry[];
  /** 曲の候補（読み取りから絞れたもの） */
  candidates: readonly SongMasterEntry[];
  /** 曲の詳細（チャート・履歴・ランキング）に渡す、サインイン中のユーザーの情報 */
  songContext: SongTabsContext;
  defaultTab: ResultTab;
  syncTarget: SyncTarget;
  onSyncTargetChange: (target: SyncTarget) => void;
  imageSaved: boolean;
  onSaveImage: () => void;
  onShare: () => void;
  onClose: () => void;
}

/** 読み取った結果の確認・修正の画面 */
export default function ResultDrawerUi({ ed, preview, sync, songs, candidates, songContext, defaultTab, syncTarget, onSyncTargetChange, imageSaved, onSaveImage, onShare, onClose }: Props) {
  const [editingSong, setEditingSong] = useState(ed.chart === null);
  return (
    <Drawer open dismissible={false}>
      {/* 曲が決まったら、背の高いシートにして、タブの中身だけをスクロールさせる（シート自体は動かない） */}
      <DrawerContent className={cn(ed.record && "h-[85dvh]")}>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={cn("flex flex-col gap-3 overflow-y-auto overscroll-contain p-4", ed.record ? "max-h-[55%] shrink-0 pb-2" : "flex-1")}>
            <ResultHeader
              ed={ed}
              syncStatus={sync.bpimStatus}
              onRetrySync={sync.retryBpim}
              editingSong={editingSong}
              onToggleEditingSong={() => setEditingSong((v) => !v)}
              onShare={onShare}
              onClose={onClose}
            />
            {editingSong && (
              <SongPicker
                songs={songs}
                candidates={candidates}
                onPick={(entry) => {
                  ed.pickSong(entry);
                  setEditingSong(false);
                }}
              />
            )}
            <ResultStats ed={ed} preview={preview} />
          </div>
          {ed.record && <SongTabs record={ed.record} outcome={ed.outcome} beatSeeker={preview.beatSeeker} defaultTab={defaultTab} context={songContext} />}
        </div>
        <ResultActions imageSaved={imageSaved} onSaveImage={onSaveImage} sync={sync} syncTarget={syncTarget} onSyncTargetChange={onSyncTargetChange} />
      </DrawerContent>
    </Drawer>
  );
}
