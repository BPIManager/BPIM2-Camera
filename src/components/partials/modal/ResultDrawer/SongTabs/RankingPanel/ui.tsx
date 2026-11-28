import { useEffect } from "react";
import { List, useListRef } from "react-window";
import type { RankRow } from "@/lib/bpi/songData";
import { cn } from "@/lib/utils";
import SignInPrompt from "../SignInPrompt";
import RankingRow, { COLUMNS, ROW_HEIGHT } from "./RankingRow";

export type Scope = "rival" | "global";

const SCOPES: { id: Scope; label: string }[] = [
  { id: "rival", label: "ライバル内" },
  { id: "global", label: "グローバル" },
];

interface Props {
  signedIn: boolean;
  scope: Scope;
  onScopeChange: (scope: Scope) => void;
  /** 順位表。読み込み中は loading、取得できなかったときは rows が null */
  loading: boolean;
  rows: RankRow[] | null;
  /** 全員の数（グローバルは、取得した件数より多いことがある） */
  total: number;
  /** 一覧の中の、自分の位置。いなければ -1 */
  selfIndex: number;
  exScore: number;
}

const Header = () => (
  <div className={cn("grid items-center border-b border-border bg-secondary px-3 py-1.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase", COLUMNS)}>
    <span>#</span>
    <span>Player</span>
    <span className="mr-2 text-right">EX / BPI</span>
    <span className="text-right">Diff</span>
  </div>
);

const Message = ({ children }: { children: string }) => <p className="py-6 text-center text-xs text-muted-foreground">{children}</p>;

/** 今回のスコアで入ったときの順位表（BPIM2 のランキングと同じ見た目）。最初は自分が中央に来るようにスクロールする */
export default function RankingPanelUi({ signedIn, scope, onScopeChange, loading, rows, total, selfIndex, exScore }: Props) {
  const listRef = useListRef(null);
  const rowCount = rows?.length ?? 0;

  // 一覧が出たとき（と、スコアの修正で自分の位置が動いたとき）、自分を中央に持ってくる
  useEffect(() => {
    if (selfIndex < 0) return;
    const t = setTimeout(() => listRef.current?.scrollToRow({ align: "center", index: selfIndex }), 50);
    return () => clearTimeout(t);
  }, [selfIndex, rowCount, scope, listRef]);

  if (!signedIn) return <SignInPrompt text="BPIM2 にサインインすると、ライバルやグローバルの順位が見られます。" />;

  return (
    <div className="flex h-full flex-col gap-2">
      <div role="radiogroup" aria-label="順位の範囲" className="grid shrink-0 grid-cols-2 gap-1 rounded-md bg-secondary p-1">
        {SCOPES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={scope === s.id}
            onClick={() => onScopeChange(s.id)}
            className={cn("rounded-sm py-1 text-xs transition-colors", scope === s.id ? "bg-card font-medium text-foreground" : "text-muted-foreground")}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Message>読み込んでいます</Message>
      ) : !rows ? (
        <Message>順位を取得できませんでした</Message>
      ) : (
        <>
          {/* BPIM2 のグローバルランキングの、順位のカードと同じ文言（全 N 人中 / 現在の順位） */}
          {selfIndex >= 0 && (
            <div className="flex shrink-0 items-center justify-between rounded-xl border border-muted-foreground/20 bg-secondary/40 px-3 py-2">
              <div>
                <p className="text-xs text-muted-foreground tabular-nums">全 {total} 人中</p>
                {scope === "rival" && rows.length <= 1 && <p className="text-[10px] text-muted-foreground">フォロー中のライバルに記録がありません</p>}
              </div>
              <div className="text-right">
                <span className="block text-[10px] text-muted-foreground">現在の順位</span>
                <div className="font-mono text-lg leading-tight font-bold">
                  <span className="text-primary">{rows[selfIndex].rank}</span>
                  <span className="ml-0.5 text-xs">位</span>
                </div>
              </div>
            </div>
          )}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border">
            <Header />
            <div className="relative min-h-0 flex-1">
              <List listRef={listRef} rowCount={rows.length} rowHeight={ROW_HEIGHT} rowComponent={RankingRow} rowProps={{ rows, selfEx: exScore }} style={{ position: "absolute", inset: 0 }} className="overscroll-contain" />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
