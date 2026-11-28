import { useState } from "react";
import type { BpiOutcome } from "@/lib/bpi/client";
import type { HistoryEntry, SelfInfo } from "@/lib/bpi/songData";
import type { ResultRecord } from "@/lib/domain/types";
import { RESULT_TABS, initialResultTab, type ResultTab } from "@/lib/result/resultTab";
import { cn } from "@/lib/utils";
import type { BeatSeekerPreviewState } from "../BeatSeekerPreview";
import BeatSeekerTab from "./BeatSeekerTab";
import ChartTab from "./ChartTab";
import HistoryPanel from "./HistoryPanel";
import RankingPanel from "./RankingPanel";

/** BPI の下のタブ */
type Tab = "chart" | "history" | "ranking";

const TABS: { id: Tab; label: string }[] = [
  { id: "chart", label: "チャート" },
  { id: "history", label: "履歴" },
  { id: "ranking", label: "ランキング" },
];

/** 曲の詳細に渡す、サインイン中のユーザーの情報 */
export interface SongTabsContext {
  /** 未サインインなら null */
  self: SelfInfo | null;
  history: { data: HistoryEntry[] | null; loading: boolean };
  best: number | null;
  /** 自己歴代を出したバージョン（数字のときだけ。例: 33）。分からなければ null */
  bestVersion: string | null;
  /** 自分のアリーナランク。チャートの参照線の既定に使う */
  arenaRank: string | null;
}

interface Props {
  record: ResultRecord;
  /** BPI 計算の結果（曲線・アリーナ平均を含む）。まだなら null */
  outcome: BpiOutcome | null;
  /** beat-seeker に登録した場合の変動（保存しない） */
  beatSeeker: BeatSeekerPreviewState;
  /** 最初に開く上のタブ（設定）。beat-seeker を選んでいても、連携していなければ BPI を開く */
  defaultTab: ResultTab;
  context: SongTabsContext;
}

/**
 * 曲が確定したときの、BPI（チャート・履歴・ランキング）と beat-seeker の 2 タブ。
 * 残りの高さいっぱいに広がり、タブの中身だけがスクロールする（シート全体はスクロールしない）
 */
export default function SongTabs({ record, outcome, beatSeeker, defaultTab, context }: Props) {
  const { self, history, best, bestVersion, arenaRank } = context;
  const [main, setMain] = useState<ResultTab>(() => initialResultTab(defaultTab, beatSeeker.kind !== "off"));
  const [tab, setTab] = useState<Tab>("chart");
  const panelId = main === "bpi" ? `panel-${tab}` : "panel-beat-seeker";
  const scrolls = main === "beat-seeker" || tab === "chart";
  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <div role="tablist" aria-label="曲の詳細" className="grid shrink-0 grid-cols-2 border-b border-border px-4">
        {RESULT_TABS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            id={`main-${m.id}`}
            aria-selected={main === m.id}
            aria-controls={m.id === "bpi" ? undefined : "panel-beat-seeker"}
            onClick={() => setMain(m.id)}
            className={cn("-mb-px border-b-2 py-2 text-sm transition-colors", main === m.id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground")}
          >
            {m.label}
          </button>
        ))}
      </div>
      {/* BPI の下のタブ。小さな切り替えにして、上のタブと見分けがつくようにする */}
      {main === "bpi" && (
        <div role="tablist" aria-label="BPI の詳細" className="mx-4 grid shrink-0 grid-cols-3 gap-0.5 rounded-md bg-muted p-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn("rounded py-1 text-xs transition-colors", tab === t.id ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground")}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={main === "bpi" ? `tab-${tab}` : "main-beat-seeker"}
        className={cn("relative min-h-0 flex-1 px-3", scrolls && "overflow-y-auto overscroll-contain")}
      >
        {main === "beat-seeker" && <BeatSeekerTab state={beatSeeker} />}
        {main === "bpi" && tab === "chart" && <ChartTab record={record} outcome={outcome} best={best} bestVersion={bestVersion} self={self} arenaRank={arenaRank} />}
        {main === "bpi" && tab === "history" && <HistoryPanel signedIn={self !== null} history={history} maxScore={record.chart.notes * 2} />}
        {main === "bpi" && tab === "ranking" && <RankingPanel self={self} chart={record.chart} exScore={record.exScore} bpi={record.bpi} />}
      </div>
    </section>
  );
}
