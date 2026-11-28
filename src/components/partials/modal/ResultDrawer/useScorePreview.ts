import type { User } from "firebase/auth";
import { useRemote } from "@/hooks/common/useRemote";
import { previewScore } from "@/lib/bpi/songData";
import { syncVersionOf } from "@/lib/bpi/syncTarget";
import type { SyncTarget } from "@/types/bpi";
import type { ResultRecord } from "@/types/domain";
import { headlinePt, useBeatSeekerPreview } from "./BeatSeekerPreview";

/** 保存・登録した場合の変動（どちらも保存しない）。入力のたびに呼ばないよう、BPIM2 のほうは少し待つ */
export function useScorePreview(user: User | null, record: ResultRecord | null, syncTarget: SyncTarget) {
  // 総合 BPI は☆12 の記録から算出するので、☆12 のときだけ
  const key =
    user && record && record.chart.level === 12
      ? `bpim-preview:${user.uid}:${record.chart.songId}:${syncVersionOf(syncTarget)}:${record.exScore}:${record.useOption ?? ""}:${record.missCount ?? ""}`
      : null;
  const bpim = useRemote(
    key,
    () => previewScore(user!.uid, record!.chart, record!.exScore, syncVersionOf(syncTarget), { useOption: record!.useOption ?? null, missCount: record!.missCount ?? null }),
    600,
  );

  const beatSeeker = useBeatSeekerPreview(record, syncTarget);
  const headline = beatSeeker.kind === "ok" && record ? headlinePt(beatSeeker.preview, record.chart.level) : null;
  return {
    bpim: { enabled: key !== null, loading: bpim.loading, totalChange: bpim.data?.totalBpi ?? null },
    beatSeeker,
    headline,
    // 取得に失敗したときも欄は PT のまま（推定順位に戻ると、連携が効いていないように見えるため）
    showPt: beatSeeker.kind === "loading" || beatSeeker.kind === "failed" || headline !== null,
    // 確かめている間の見出し。☆11 以上は BEAT-PT、☆10 以下は Rate-PT
    ptLabel: headline?.label ?? ((record?.chart.level ?? 12) >= 11 ? "BEAT-PT" : "Rate-PT"),
  };
}

export type ScorePreview = ReturnType<typeof useScorePreview>;
