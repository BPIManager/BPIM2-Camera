import { locate, roman } from "@/lib/beatSeeker/tiers";
import type { TierTable } from "@/types/beatSeeker";
import { pct } from "./format";

/** 帯（いまのティアの範囲）のゲージ。段の目盛り（I〜V）・前のスコア・登録後のスコアを出す */
export default function Gauge({ table, before, after }: { table: TierTable; before: number | null; after: number }) {
  const { tier, bandFloor, bandCeil } = locate(table, after);
  // 最上位のティア（Legend）は上限がない。帯いっぱいに満たして出す
  const top = bandCeil === null;
  const ceil = bandCeil ?? bandFloor + 1;
  const stayed = before !== null && before >= bandFloor && (bandCeil === null || before < bandCeil);
  const fillTo = top ? 100 : pct(after, bandFloor, ceil);
  const beforeAt = stayed ? pct(before, bandFloor, ceil) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-4 rounded-full bg-muted">
        {/* 前のスコアまで（同じ帯のとき）と、今回で伸びた分。帯が上がったときは、帯の下限からすべて「伸びた分」 */}
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-primary/70" style={{ width: `${beforeAt}%` }} />
        <div className="absolute inset-y-0 bg-success" style={{ left: `${beforeAt}%`, width: `${Math.max(0, fillTo - beforeAt)}%` }} />
        {tier.steps.slice(1).map((at) => (
          <span key={at} className="absolute inset-y-1 w-px bg-background/80" style={{ left: `${pct(at, bandFloor, ceil)}%` }} aria-hidden />
        ))}
        {stayed && before !== after && <span className="absolute -top-0.5 -bottom-0.5 w-0.5 -translate-x-1/2 rounded bg-foreground/60" style={{ left: `${beforeAt}%` }} aria-hidden />}
        <span className="absolute -top-1 -bottom-1 w-1.5 -translate-x-1/2 rounded bg-foreground" style={{ left: `${fillTo}%` }} aria-hidden />
      </div>
      {/* 段の数字（I〜V）は、その段の下限の位置に出す */}
      <div className="relative h-3.5 text-[11px] leading-3.5 text-muted-foreground">
        {tier.steps.map((at, i) => (
          <span key={at} className="absolute top-0 -translate-x-1/2 tabular-nums" style={{ left: `${pct(at, bandFloor, ceil) + (i === 0 ? 3 : 0)}%` }}>
            {roman(i + 1)}
          </span>
        ))}
      </div>
    </div>
  );
}
