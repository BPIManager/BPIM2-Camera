import type { RowComponentProps } from "react-window";
import Avatar from "@/components/ui/avatar";
import type { RankRow } from "@/lib/bpi/songData";
import { cn } from "@/lib/utils";

/** BPIM2 の曲詳細のランキングと同じ（行の高さ 48px、# / Player / EX・BPI / Diff の 4 列） */
export const ROW_HEIGHT = 48;
export const COLUMNS = "grid-cols-[40px_1fr_auto_52px]";

type RowProps = RowComponentProps<{ rows: RankRow[]; selfEx: number }>;

export default function RankingRow({ index, style, rows, selfEx }: RowProps) {
  const r = rows[index];
  const diff = r.exScore - selfEx;
  return (
    <div style={style} className={cn("grid items-center border-b border-border px-3 last:border-b-0", COLUMNS, r.isSelf && "bg-primary/10")}>
      <span className={cn("font-mono text-xs font-bold", r.rank <= 3 ? "text-warning" : "text-muted-foreground")}>#{r.rank}</span>
      <div className="flex min-w-0 items-center gap-2">
        <Avatar src={r.profileImage} name={r.userName || "?"} className="size-6 border border-border text-[9px]" />
        <div className="min-w-0">
          <p className="truncate text-xs font-bold tracking-tight">{r.userName || "あなた"}</p>
          {r.isSelf && <p className="text-[9px] leading-none font-bold text-primary">あなた</p>}
        </div>
      </div>
      <div className="mr-2 flex flex-col items-end gap-0.5 font-mono">
        <span className="text-xs font-bold">{r.exScore}</span>
        <span className="text-[10px] text-muted-foreground">{r.bpi !== null ? r.bpi.toFixed(1) : "-"}</span>
      </div>
      <span className={cn("text-right font-mono text-xs font-bold", diff > 0 ? "text-destructive" : diff < 0 ? "text-success" : "text-muted-foreground/60")}>{diff > 0 ? `+${diff}` : diff === 0 ? "-" : diff}</span>
    </div>
  );
}
