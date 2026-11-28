import { useState } from "react";
import { useRemote } from "@/hooks/common/useRemote";
import { LATEST_VERSION } from "@/lib/bpi/client";
import { fetchGlobalRanking, fetchRivalRanking, rankWithSelf } from "@/lib/bpi/songData";
import type { SelfInfo } from "@/types/bpi";
import type { ChartRef } from "@/types/domain";
import RankingPanelUi, { type Scope } from "./ui";

interface Props {
  /** null なら未サインイン */
  self: SelfInfo | null;
  chart: ChartRef;
  exScore: number;
  bpi: number | null;
}

/** 今回のスコアで入ったときの順位表。ライバル内とグローバルの順位を取得して、自分を差し込む */
export default function RankingPanel({ self, chart, exScore, bpi }: Props) {
  const [scope, setScope] = useState<Scope>("rival");
  const { data, loading } = useRemote(self ? `${scope}:${self.userId}:${chart.songId}` : null, () =>
    scope === "rival" ? fetchRivalRanking(self!.userId, chart, LATEST_VERSION) : fetchGlobalRanking(self!.userId, chart, LATEST_VERSION),
  );

  const rows = self && data ? rankWithSelf(data.rows, self, exScore, bpi) : [];
  return (
    <RankingPanelUi
      signedIn={self !== null}
      scope={scope}
      onScopeChange={setScope}
      loading={loading}
      rows={data ? rows : null}
      total={scope === "global" && data?.totalCount ? Math.max(data.totalCount, rows.length) : rows.length}
      selfIndex={rows.findIndex((r) => r.isSelf)}
      exScore={exScore}
    />
  );
}
