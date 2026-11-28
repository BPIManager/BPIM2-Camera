import { Pencil } from "lucide-react";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import Skeleton from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import BadgeNote from "./BadgeNote";
import DeltaBadge from "./DeltaBadge";
import { formatPt } from "./BeatSeekerPreview";
import type { ScorePreview } from "./useScorePreview";
import type { ResultEditor } from "./useResultEditor";

/** ラベルと値を縦に並べた 1 項目。値は同じ高さ・同じ大きさで中央に置く（muted は値がないときの淡い表示）。sub は値の下に出す小さなバッジ */
function Stat({ label, htmlFor, muted, sub, children }: { label: string; htmlFor?: string; muted?: boolean; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <Label htmlFor={htmlFor} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <div className="relative h-10 w-full">
        {/* 値は上の 28px の真ん中（下の 14px は sub の場所）。EX スコアの入力欄も同じ高さ（h-7）にして、数字の位置を揃える */}
        <div className={cn("relative flex h-7 items-center justify-center text-2xl leading-none font-semibold tabular-nums", muted && "text-muted-foreground")}>{children}</div>
        {sub && <div className="absolute inset-x-0 bottom-0 flex justify-center">{sub}</div>}
      </div>
    </div>
  );
}

function bpiText(record: ResultEditor["record"]): string {
  switch (record?.bpiStatus) {
    case "calculated":
      return record.bpi?.toFixed(2) ?? "—";
    case "unsupported-level":
      return "対象外";
    case "pending":
      return "未算出";
    default:
      return "—";
  }
}

function ExScoreStat({ ed }: { ed: ResultEditor }) {
  return (
    <Stat label="EXスコア" htmlFor="ex">
      {ed.showManualEx ? (
        <Input
          id="ex"
          inputMode="numeric"
          autoFocus={ed.chart !== null}
          onFocus={(e) => e.currentTarget.scrollIntoView({ block: "center" })}
          value={ed.exText}
          onChange={(e) => ed.setExText(e.target.value.replace(/\D/g, ""))}
          className="h-7 px-1 text-center text-2xl leading-none font-semibold tabular-nums"
        />
      ) : (
        <>
          <span>{ed.exText}</span>
          <Button variant="ghost" size="icon" className="absolute right-0 size-8 shrink-0 text-muted-foreground" aria-label="EXスコアを修正" onClick={ed.startManualEx}>
            <Pencil />
          </Button>
        </>
      )}
    </Stat>
  );
}

function BpiStat({ ed, preview }: { ed: ResultEditor; preview: ScorePreview }) {
  const isNumber = ed.record?.bpiStatus === "calculated" && ed.record.bpi !== null;
  const change = preview.bpim.totalChange;
  const sub = !preview.bpim.enabled ? undefined : preview.bpim.loading || ed.bpiLoading ? <BadgeNote tone="loading" /> : change?.delta == null ? undefined : <DeltaBadge delta={change.delta} title={`総合BPI ${change.before ?? "—"} → ${change.after ?? "—"}`} />;
  return (
    <Stat label="BPI" muted={!ed.bpiLoading && !isNumber} sub={sub}>
      {ed.bpiLoading ? <Skeleton className="h-7 w-20" /> : bpiText(ed.record)}
    </Stat>
  );
}

/** 3 列目。beat-seeker に連携していれば、この楽曲の新しい PT。そうでなければ推定順位 */
function ThirdStat({ ed, preview }: { ed: ResultEditor; preview: ScorePreview }) {
  const { beatSeeker, headline } = preview;
  if (preview.showPt) {
    const loading = beatSeeker.kind === "loading";
    const sub = loading ? <BadgeNote tone="loading" /> : headline === null ? <BadgeNote tone="warning">取得できず</BadgeNote> : headline.totalDelta === null ? undefined : <DeltaBadge delta={headline.totalDelta} />;
    return (
      <Stat label={preview.ptLabel} muted={headline === null} sub={sub}>
        {loading ? <Skeleton className="h-7 w-20" /> : headline === null ? "—" : formatPt(headline.value)}
      </Stat>
    );
  }
  const rank = ed.record?.estimatedRank != null ? `${ed.record.estimatedRank}位` : "—";
  return (
    <Stat label="推定順位" muted={!ed.bpiLoading && rank === "—"}>
      {ed.bpiLoading ? <Skeleton className="h-7 w-16" /> : rank}
    </Stat>
  );
}

/** EXスコア | BPI | 推定順位（または PT）の 3 列と、算出できなかったときや入力が範囲外のときの注記 */
export default function ResultStats({ ed, preview }: { ed: ResultEditor; preview: ScorePreview }) {
  const status = ed.record?.bpiStatus;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-3">
        <ExScoreStat ed={ed} />
        <BpiStat ed={ed} preview={preview} />
        <ThirdStat ed={ed} preview={preview} />
      </div>
      {!ed.bpiLoading && (status === "pending" || status === "error") && (
        <p className={cn("text-xs", status === "error" ? "text-warning" : "text-muted-foreground")}>
          {status === "error" ? "BPI を算出できませんでした。曲と譜面を確認してください" : "BPI は通信できたときに計算します"}
        </p>
      )}
      {ed.chart && ed.exText !== "" && !ed.valid && <p className="text-sm text-destructive">0〜{ed.chart.notes * 2} の範囲で入力してください</p>}
    </div>
  );
}
