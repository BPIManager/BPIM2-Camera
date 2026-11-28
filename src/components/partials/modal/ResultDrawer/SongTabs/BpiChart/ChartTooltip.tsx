import { tipFor } from "@/lib/bpi/chartTip";
import { PAD_X, type Bar } from "./layout";

/** ツールチップの幅 */
const TIP_W = 148;

interface Props {
  bar: Bar;
  index: number;
  /** 棒の数・1 本あたりの横幅・棒の上端の縦位置・描く領域の大きさ */
  slot: number;
  y: number;
  width: number;
  height: number;
  exScore: number;
  bestVersion: string | null;
}

/** 棒を押したときに出す、スコアの差などの説明 */
export default function ChartTooltip({ bar, index, slot, y, width, height, exScore, bestVersion }: Props) {
  const tip = tipFor(bar, exScore, bestVersion);
  const cx = PAD_X + slot * index + slot / 2;
  const left = Math.min(Math.max(cx - TIP_W / 2, 4), Math.max(4, width - TIP_W - 4));
  // 棒が高くて、上に置けないときは、棒の中に出す
  const style = y > 76 ? { left, bottom: height - y + 6, width: TIP_W } : { left, top: y + 6, width: TIP_W };
  return (
    <div role="tooltip" style={style} className="pointer-events-none absolute z-10 rounded-md border border-border bg-card px-2 py-1.5 text-[11px] leading-snug shadow-md">
      <div className="font-semibold">{tip.title}</div>
      {tip.lines.map((l) => (
        <div key={l.text} className={l.tone === "up" ? "text-destructive" : l.tone === "down" ? "text-success" : "text-muted-foreground"}>
          {l.text}
        </div>
      ))}
    </div>
  );
}
