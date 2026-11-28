import Skeleton from "@/components/ui/skeleton";
import type { CurvePoint } from "@/lib/bpi/client";
import type { RefChoice, RefLine } from "@/lib/bpi/refLine";
import BpiChart from "../BpiChart";

export interface RefOption {
  value: RefChoice;
  label: string;
  disabled?: boolean;
}

export type ChartTabView =
  | { kind: "unsupported" }
  | { kind: "loading" }
  | { kind: "empty" }
  | {
      kind: "chart";
      curve: readonly CurvePoint[];
      exScore: number;
      maxScore: number;
      refLine: RefLine | null;
      best: number | null;
      bestVersion: string | null;
      choice: RefChoice;
      options: readonly RefOption[];
      /** 参照線が出せないときの理由（読み込み中・データなし）。出せるなら null */
      status: string | null;
    };

const MESSAGES = {
  unsupported: "BPI のチャートは、☆11・☆12 の曲で表示されます",
  empty: "この曲のチャートを取得できませんでした",
} as const;

/** チャートのタブ。BPI の曲線に、今回・自己歴代・選んだ参照線を重ねる */
export default function ChartTabUi({ view, onChoose }: { view: ChartTabView; onChoose: (choice: string) => void }) {
  if (view.kind === "loading") return <Skeleton className="h-48 w-full" />;
  if (view.kind !== "chart") return <p className="py-6 text-center text-sm text-muted-foreground">{MESSAGES[view.kind]}</p>;

  return (
    // 領域の高さいっぱいにチャートを広げる（短いときは、最低限の高さを保って、パネルの中でスクロールさせる）
    <div className="flex h-full min-h-64 flex-col gap-2">
      <div className="flex shrink-0 items-center justify-end gap-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          {view.status ?? "参照線"}
          <select value={view.choice} onChange={(e) => onChoose(e.target.value)} className="h-7 rounded-md border border-border bg-card px-2 text-xs text-foreground">
            {view.options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="min-h-0 flex-1">
        <BpiChart curve={view.curve} exScore={view.exScore} maxScore={view.maxScore} refLine={view.refLine} best={view.best} bestVersion={view.bestVersion} />
      </div>
    </div>
  );
}
