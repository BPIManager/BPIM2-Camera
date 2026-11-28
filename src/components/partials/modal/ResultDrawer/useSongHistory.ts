import type { User } from "firebase/auth";
import { useRemote } from "@/hooks/common/useRemote";
import type { Bpim2Profile } from "@/lib/bpi/me";
import { fetchHistory, personalBestEntry, type SelfInfo } from "@/lib/bpi/songData";
import type { ChartRef } from "@/lib/domain/types";

/** 曲が決まった時点で取る、サインイン中のユーザーの過去の自己スコア（自己歴代の判定と履歴タブに使う） */
export function useSongHistory(user: User | null, profile: Bpim2Profile | null, chart: ChartRef | null) {
  const history = useRemote(user && chart ? `history:${user.uid}:${chart.songId}` : null, () => fetchHistory(user!.uid, chart!));
  const bestEntry = personalBestEntry(history.data);
  // 自己ベストを出したバージョン（数字のときだけ。例: 33）。チャートの点線の棒（BEST）に出す
  const bestVersion = bestEntry?.version && /^\d+$/.test(bestEntry.version) ? bestEntry.version : null;
  const self: SelfInfo | null = user
    ? { userId: user.uid, userName: profile?.userName ?? user.displayName ?? "あなた", profileImage: profile?.profileImage ?? null }
    : null;
  return { history, best: bestEntry?.exScore ?? null, bestVersion, self };
}
