import { useState } from "react";
import { useRemote } from "@/hooks/common/useRemote";
import { REFERENCE_VERSION } from "@/lib/bpi/client";
import type { BpiOutcome, SelfInfo } from "@/types/bpi";
import { ARENA_RANKS, REF_STORAGE_KEY, defaultRefChoice, isRefChoice, refLineFor } from "@/lib/bpi/refLine";
import { fetchRivalRanking } from "@/lib/bpi/songData";
import type { ResultRecord } from "@/types/domain";
import ChartTabUi, { type ChartTabView, type RefOption } from "./ui";

interface Props {
  record: ResultRecord;
  outcome: BpiOutcome | null;
  best: number | null;
  bestVersion: string | null;
  /** 未サインインなら null */
  self: SelfInfo | null;
  arenaRank: string | null;
}

const readSavedChoice = () => {
  try {
    return localStorage.getItem(REF_STORAGE_KEY);
  } catch {
    return null;
  }
};

/** チャートのタブ。参照線の選択の保存と、ライバルのスコアの取得を受け持つ */
export default function ChartTab({ record, outcome, best, bestVersion, self, arenaRank }: Props) {
  const [saved, setSaved] = useState(readSavedChoice);
  const choice = defaultRefChoice(saved, arenaRank, outcome?.arenaAverages);
  const needsRivals = choice === "rival-avg" || choice === "rival-top";
  const rivals = useRemote(self && needsRivals ? `rival:${self.userId}:${record.chart.songId}` : null, () => fetchRivalRanking(self!.userId, record.chart, REFERENCE_VERSION));
  const rivalScores = rivals.data ? rivals.data.rows.filter((r) => r.userId !== self?.userId && r.exScore !== null).map((r) => r.exScore as number) : null;
  const refLine = refLineFor(choice, { arenaAverages: outcome?.arenaAverages, rivalScores });

  const choose = (value: string) => {
    if (!isRefChoice(value)) return;
    setSaved(value);
    try {
      localStorage.setItem(REF_STORAGE_KEY, value);
    } catch {
      /* 保存できなくても、この画面では切り替わる */
    }
  };

  let view: ChartTabView;
  if (record.bpiStatus === "unsupported-level") view = { kind: "unsupported" };
  else if (!outcome) view = { kind: "loading" };
  else if (!outcome.curve || outcome.curve.length === 0) view = { kind: "empty" };
  else {
    const options: RefOption[] = [
      { value: "none", label: "非表示" },
      ...ARENA_RANKS.map((r) => ({ value: r, label: `${r}平均`, disabled: !outcome.arenaAverages?.[r] })),
      { value: "rival-avg", label: "ライバル平均", disabled: self === null },
      { value: "rival-top", label: "ライバルトップ", disabled: self === null },
    ];
    view = {
      kind: "chart",
      curve: outcome.curve,
      exScore: record.exScore,
      maxScore: record.chart.notes * 2,
      refLine,
      best,
      bestVersion,
      choice,
      options,
      status: choice !== "none" && refLine === null ? (needsRivals && rivals.loading ? "読み込み中" : "データなし") : null,
    };
  }
  return <ChartTabUi view={view} onChoose={choose} />;
}
