import Skeleton from "@/components/ui/skeleton";
import type { BeatSeekerPreview, PreviewResult } from "@/lib/beatSeeker/client";
import { BEAT_TIERS, RATE_TIERS } from "@/lib/beatSeeker/tiers";
import type { BeatSeekerPreviewState } from "../../BeatSeekerPreview";
import TierCard from "./TierCard";

function failureText(result: Exclude<PreviewResult, { kind: "ok" }> | null): string {
  if (result === null) return "beat-seeker に接続できませんでした";
  switch (result.kind) {
    case "invalid":
      return "トークンが無効です。設定の「アカウント連携 › beat-seeker」で貼り直してください";
    case "rate-limited":
      return "回数制限に達しました。少し待ってから、もう一度お試しください";
    default:
      return result.kind === "rejected" && result.code === "CHART_NOT_FOUND" ? "この譜面は beat-seeker の楽曲に見つかりませんでした（曲名の表記が違う可能性があります）" : result.message;
  }
}

const Message = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;

function Loaded({ preview }: { preview: BeatSeekerPreview }) {
  const { beatPt, ratePt, willUpdate } = preview;
  return (
    // タブの高さいっぱいに広げる（足りないときは、中身の最低限の高さでスクロールさせる）
    <div className="flex h-full min-h-72 flex-col gap-2 pb-2">
      {/* BEAT-TIER と Rate-Tier は、縦に 2 段。タブの高さを半分ずつ使う */}
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <TierCard table={BEAT_TIERS} title="BEAT-TIER" chart={beatPt.chart} total={beatPt.total} tier={beatPt.tier} />
        <TierCard table={RATE_TIERS} title="Rate-Tier" chart={ratePt.chart} total={ratePt.total} tier={ratePt.tier} />
      </div>
      {!willUpdate && <p className="shrink-0 text-xs text-muted-foreground">記録が伸びないため、登録しても変わりません</p>}
    </div>
  );
}

/** beat-seeker のタブ。登録した場合の、BEAT-TIER・Rate-Tier の変動のゲージ（保存しない）。返ってきた値は、本人への表示だけに使う */
export default function BeatSeekerTab({ state }: { state: BeatSeekerPreviewState }) {
  switch (state.kind) {
    case "off":
      return <Message>設定の「アカウント連携 › beat-seeker」で連携すると、BEAT-PT・ティアの変動をここで確かめられます</Message>;
    case "unsupported":
      return <Message>SP の最新バージョンのスコアだけ、beat-seeker に登録できます</Message>;
    case "need-lamp":
      return <Message>クリアランプを選ぶと、BEAT-PT・ティアの変動を確かめられます</Message>;
    case "loading":
      return (
        <div className="flex h-full min-h-60 flex-col gap-2 pb-2" aria-label="beat-seeker で変動を確かめています">
          <Skeleton className="h-full w-full" />
          <Skeleton className="h-full w-full" />
        </div>
      );
    case "failed":
      return <p className="py-4 text-center text-sm text-warning">{failureText(state.result)}</p>;
    case "ok":
      return <Loaded preview={state.preview} />;
  }
}
