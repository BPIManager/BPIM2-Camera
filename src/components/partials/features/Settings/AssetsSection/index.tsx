import { useCallback, useEffect, useMemo, useState } from "react";
import type { AssetContext } from "@/lib/recognition/assets";
import { deleteCachedAssets, listCachedAssets, type CachedAsset } from "@/lib/recognition/assetStore";
import AssetsSectionUi from "./ui";
import { toRows } from "./rows";

/** 取得済みのモデル・ランタイム。端末のキャッシュを調べて、削除を受け持つ */
export default function AssetsSection({ ctx }: { ctx: AssetContext | null }) {
  const [assets, setAssets] = useState<CachedAsset[] | null>(null);
  const refresh = useCallback(() => {
    void listCachedAssets()
      .then(setAssets)
      .catch(() => setAssets([]));
  }, []);
  useEffect(refresh, [refresh]);
  const rows = useMemo(() => (assets === null ? null : ctx ? toRows(assets, ctx) : []), [assets, ctx]);

  return (
    <AssetsSectionUi
      rows={rows}
      onDelete={async (targets) => {
        await deleteCachedAssets(targets);
        refresh();
      }}
    />
  );
}
