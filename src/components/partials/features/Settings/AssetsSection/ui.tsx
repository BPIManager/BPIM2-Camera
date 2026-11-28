import { useState } from "react";
import ConfirmDialog from "@/components/partials/modal/ConfirmDialog";
import { formatBytes } from "@/lib/recognition/downloads";
import Button from "@/components/ui/button";
import Label from "@/components/ui/label";
import type { CachedAsset } from "@/lib/recognition/assetStore";
import { cn } from "@/lib/utils";
import type { AssetRow } from "./rows";

interface Props {
  /** 取得済みのファイルの一覧。調べている間は null */
  rows: AssetRow[] | null;
  onDelete: (assets: CachedAsset[]) => Promise<void>;
}

/** 取得済みのモデル・ランタイムの一覧。いまの設定で使わないものを選んで削除できる */
export default function AssetsSectionUi({ rows, onDelete }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const chosen = (rows ?? []).filter((r) => selected.has(r.key) && !r.needed);
  const freed = chosen.reduce((s, r) => s + r.bytes, 0);

  const toggle = (key: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <div className="flex flex-col gap-2 border-b border-border py-3">
      <Label>取得済みのモデル</Label>
      <p className="text-xs text-muted-foreground">読み取りに使うモデルとランタイムです。いまの設定で使わないものは、選んで削除できます（使うときに、また取得します）</p>
      {rows === null ? (
        <p className="text-sm text-muted-foreground">調べています</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">まだ取得していません</p>
      ) : (
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li key={r.key}>
              <label className={cn("flex items-center gap-3 py-2", r.needed && "opacity-70")}>
                <input type="checkbox" className="size-4 accent-primary" disabled={r.needed} checked={!r.needed && selected.has(r.key)} onChange={(e) => toggle(r.key, e.target.checked)} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm">
                    {r.label}
                    <span className={cn("ml-2 text-xs", r.needed ? "text-primary" : "text-muted-foreground")}>{r.needed ? "使用中" : "使っていません"}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{r.description}</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{formatBytes(r.bytes)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" disabled={chosen.length === 0} onClick={() => setConfirming(true)}>
        {chosen.length === 0 ? "選んだものを削除" : `選んだものを削除（${formatBytes(freed)}）`}
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="モデルを削除"
        description={`${chosen.map((r) => r.label).join("・")}を削除します（${formatBytes(freed)}）。あとで使うときは、また取得します。`}
        confirmLabel="削除する"
        destructive
        onConfirm={async () => {
          setConfirming(false);
          await onDelete(chosen.flatMap((r) => r.assets));
          setSelected(new Set());
        }}
      />
    </div>
  );
}
