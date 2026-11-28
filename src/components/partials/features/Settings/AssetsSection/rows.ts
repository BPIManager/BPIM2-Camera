import { ASSET_GROUPS, groupOf, type AssetContext } from "@/lib/recognition/assets";
import type { CachedAsset } from "@/lib/recognition/assetStore";

/** 一覧の 1 行。ファイルをグループ（モデルの組・ランタイム）ごとにまとめる */
export interface AssetRow {
  key: string;
  label: string;
  description: string;
  bytes: number;
  /** いまの設定で使っている（削除できない） */
  needed: boolean;
  assets: CachedAsset[];
}

const sumBytes = (assets: readonly CachedAsset[]) => assets.reduce((s, a) => s + a.bytes, 0);

export function toRows(assets: readonly CachedAsset[], ctx: AssetContext): AssetRow[] {
  const rows: AssetRow[] = [];
  for (const g of ASSET_GROUPS) {
    const mine = assets.filter((a) => !a.legacy && groupOf(a.url)?.id === g.id);
    if (mine.length > 0) rows.push({ key: g.id, label: g.label, description: g.description, bytes: sumBytes(mine), needed: g.needed(ctx), assets: mine });
  }
  // どのグループにも入らないもの（使わなくなったファイル）
  const others = assets.filter((a) => a.legacy || !groupOf(a.url));
  if (others.length > 0) rows.push({ key: "legacy", label: "以前の版のファイル", description: "アプリの更新で使わなくなったモデルやランタイムです", bytes: sumBytes(others), needed: false, assets: others });
  return rows;
}
