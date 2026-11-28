import type { PtChange } from "@/lib/beatSeeker/client";
import { compactTierChange, locate, type TierTable } from "@/lib/beatSeeker/tiers";
import { cn } from "@/lib/utils";
import { formatDelta, formatPt } from "../../BeatSeekerPreview";
import Gauge from "./Gauge";
import Hint from "./Hint";
import TierStrip from "./TierStrip";
import { gaugeHint, keepTogether, thresholdText } from "./format";

interface Props {
  table: TierTable;
  title: string;
  chart: PtChange["chart"];
  total: PtChange["total"];
  tier: PtChange["tier"];
}

/**
 * ティアのカード 1 枚（2 枚を縦に並べ、タブの高さを半分ずつ使う）。
 * 上から、見出し・この譜面の PT（前 → 後）・総合 PT の差 / ティアの変動とあと何 PT か / 前 → 後の PT と次の段 / ゲージ / 全ティアの並び
 */
export default function TierCard({ table, title, chart, total, tier }: Props) {
  const pt = total.after ?? total.before;
  const pos = pt === null ? null : locate(table, pt);
  const delta = total.delta;
  const tierText = compactTierChange(tier.before, tier.after) ?? pos?.label ?? "—";
  const up = tier.before !== null && tier.after !== null && tier.before !== tier.after;
  const remaining = pos?.next && pos.remaining !== null ? pos : null;
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col justify-between gap-1.5 rounded-md border border-border p-2.5" aria-label={title}>
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="shrink-0 text-xs font-medium text-muted-foreground">{title}</h3>
        {/* この譜面 1 曲の PT（前 → 後）。対象外の譜面（BEAT-PT は HYPER ☆11 以上、Rate-PT は ANOTHER・LEGGENDARIA 以外）は出さない */}
        {chart && (
          <span className="min-w-0 flex-1 truncate text-center text-[11px] text-muted-foreground tabular-nums" title="この譜面の PT">
            単曲 {formatPt(chart.before)} → <span className={cn(chart.before !== null && chart.after !== null && chart.after > chart.before && "text-success")}>{formatPt(chart.after)}</span>
          </span>
        )}
        <span className={cn("shrink-0 text-sm font-semibold tabular-nums", delta !== null && delta > 0 ? "text-success" : "text-muted-foreground")}>{delta === null ? "—" : `${formatDelta(delta)} pt`}</span>
      </header>
      <div className="flex items-baseline justify-between gap-3">
        <p className={cn("min-w-0 text-base leading-tight font-bold", up && "text-success")}>{keepTogether(tierText)}</p>
        <p className="shrink-0 text-base leading-tight font-semibold tabular-nums">
          {remaining ? (
            <>
              あと {formatPt(remaining.remaining)} <span className="text-xs font-normal text-muted-foreground">pt</span>
            </>
          ) : (
            <span className="text-sm font-normal text-muted-foreground">最上位のティア</span>
          )}
        </p>
      </div>
      <div className="flex items-baseline justify-between gap-3 text-xs leading-none text-muted-foreground tabular-nums">
        <span>
          {formatPt(total.before)} → <span className={cn(delta !== null && delta > 0 && "text-success")}>{formatPt(total.after)}</span>
        </span>
        {remaining?.next && (
          <span className="text-[11px]">
            次の {keepTogether(remaining.next.label)}（{thresholdText(remaining.next.at)}）
          </span>
        )}
      </div>
      {pt !== null && pos && (
        <>
          <Hint text={gaugeHint(pos, total.before)}>
            <Gauge table={table} before={total.before} after={pt} />
          </Hint>
          <Hint text={`全 ${table.tiers.length} ティアの位置です。緑が現在のティア（${pos.tier.name}）、濃い青が越えたティア、灰色がこれからのティアです。`}>
            <TierStrip table={table} pt={pt} />
          </Hint>
        </>
      )}
    </section>
  );
}
