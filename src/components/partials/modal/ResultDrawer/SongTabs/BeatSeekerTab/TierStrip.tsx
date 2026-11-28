import { locate } from "@/lib/beatSeeker/tiers";
import type { TierTable } from "@/types/beatSeeker";
import { cn } from "@/lib/utils";

/** 全ティアの並び。いまのティアを目立たせ、越えたティアを濃くする */
export default function TierStrip({ table, pt }: { table: TierTable; pt: number }) {
  const { tierIndex, tier } = locate(table, pt);
  return (
    <div className="flex items-end gap-0.5" role="img" aria-label={`ティアの位置（${tier.name}）`}>
      {table.tiers.map((t, i) => (
        <span key={t.name} title={t.name} className={cn("flex-1 rounded-sm", i < tierIndex ? "h-2 bg-primary/50" : i === tierIndex ? "h-4 bg-success" : "h-2 bg-muted")} />
      ))}
    </div>
  );
}
