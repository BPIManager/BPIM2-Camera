import { cn } from "@/lib/utils";
import { formatDelta } from "./BeatSeekerPreview";
import { BADGE_PILL } from "./badgePill";

/**
 * 総合 BPI・総合 PT の差を、値の下の空きに出す小さなバッジ（「総合+0.56」）。行の高さは変えない。
 * 上がったときは緑、変わらない・下がったときは目立たせない。title に、前 → 後を入れる
 */
export default function DeltaBadge({ delta, title, prefix = "総合" }: { delta: number; title?: string; prefix?: string }) {
  return (
    <span title={title} className={cn(BADGE_PILL, delta > 0 ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>
      {prefix}
      {formatDelta(delta)}
    </span>
  );
}
