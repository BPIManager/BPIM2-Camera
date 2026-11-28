import { useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import { useBpim2Profile } from "@/hooks/auth/useBpim2Profile";
import { useKeyboardInset } from "@/hooks/common/useKeyboardInset";
import { REFERENCE_VERSION } from "@/lib/bpi/client";
import type { SyncTarget } from "@/lib/bpi/syncTarget";
import type { Draft } from "@/lib/result/draft";
import { shareResult } from "@/lib/share/share";
import { buildShareText } from "@/lib/share/text";
import type { SongMasterEntry } from "@/lib/songs/types";
import type { Settings } from "@/lib/storage/settings";
import ResultDrawerUi from "./ui";
import { useResultEditor } from "./useResultEditor";
import { useResultSave } from "./useResultSave";
import { useResultSync } from "./useResultSync";
import { useScorePreview } from "./useScorePreview";
import { useSongHistory } from "./useSongHistory";

interface Props {
  draft: Draft;
  songs: readonly SongMasterEntry[];
  settings: Settings;
  onClose: () => void;
}

/** 読み取った結果の確認・修正。履歴の取得・プレビュー・同期・保存を束ねて、画面（ui.tsx）に渡す */
export default function ResultDrawer({ draft, songs, settings, onClose }: Props) {
  useKeyboardInset();
  const ed = useResultEditor(draft, REFERENCE_VERSION);
  const candidates = (draft.resolution?.candidates ?? []).map((c) => c.entry);

  const { user } = useAuth();
  const { profile } = useBpim2Profile(user);
  const { history, best, bestVersion, self } = useSongHistory(user, profile, ed.chart);

  // 保存先。既定は設定のもので、この結果だけ、同期ボタンの矢印から変えられる
  const [syncTarget, setSyncTarget] = useState<SyncTarget>(settings.syncTarget);
  const preview = useScorePreview(user, ed.record, syncTarget);
  const sync = useResultSync({ user, record: ed.record, syncTarget, beatSeekerPreview: preview.beatSeeker });
  const save = useResultSave(draft, ed.record, settings, onClose);

  const share = async () => {
    if (!ed.record) return;
    await save.commit();
    await shareResult(buildShareText(ed.record, preview.beatSeeker.kind === "ok" ? preview.beatSeeker.preview : null), settings.shareImage === "photo" ? draft.image : null);
  };

  return (
    <ResultDrawerUi
      ed={ed}
      preview={preview}
      sync={sync}
      songs={songs}
      candidates={candidates}
      songContext={{ self, history, best, bestVersion, arenaRank: profile?.arenaRank ?? null }}
      defaultTab={settings.resultTab}
      syncTarget={syncTarget}
      onSyncTargetChange={setSyncTarget}
      imageSaved={save.saved}
      onSaveImage={() => void save.saveImageNow()}
      onShare={() => void share()}
      onClose={() => void save.closeAndSave()}
    />
  );
}
