import { useState } from "react";
import ConfirmDialog from "@/components/partials/modal/ConfirmDialog";
import SettingBlock from "@/components/partials/common/SettingBlock";
import SettingRow from "@/components/partials/common/SettingRow";
import Button from "@/components/ui/button";
import Switch from "@/components/ui/switch";
import type { PageProps } from "../pages";

interface Props extends PageProps {
  /** 端末に貯まった学習データの件数と、そのうち未送信の件数 */
  count: number;
  pending: number;
  onExport: () => void;
  onClear: () => Promise<void>;
}

/** 統計データ：送信の同意・学習データ・端末 ID */
export default function StatsPageUi({ settings, update, count, pending, onExport, onClear }: Props) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <SettingRow id="stats" label="統計データの送信" hint="撮影した写真と読み取り結果を精度改善に使います">
        <Switch id="stats" checked={settings.statsConsent === true} onCheckedChange={(v) => update({ statsConsent: v })} />
      </SettingRow>
      <SettingRow id="stats-img" label="統計データに画像を含める">
        <Switch id="stats-img" disabled={settings.statsConsent !== true} checked={settings.statsIncludeImage} onCheckedChange={(v) => update({ statsIncludeImage: v })} />
      </SettingRow>
      <SettingBlock
        label="学習データ"
        hint={`統計データの送信に同意していると、確認した結果と切り出した画像（スコア部・曲名帯のみ）が端末に貯まります。いま ${count} 件（未送信 ${pending} 件）。送信はオンラインのときに自動で行います。`}
      >
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={count === 0} onClick={onExport}>
            書き出す
          </Button>
          <Button variant="outline" disabled={count === 0} onClick={() => setConfirming(true)}>
            削除
          </Button>
        </div>
      </SettingBlock>
      <SettingBlock label="端末ID" hint="統計データに付ける、この端末の ID です。リセットすると、これから送るデータは別の端末のものとして扱われます">
        <Button variant="outline" onClick={() => update({ deviceId: crypto.randomUUID() })}>
          端末IDをリセット
        </Button>
      </SettingBlock>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="学習データを削除"
        description="貯めた学習データを削除します。送信前のものも消え、元に戻せません。"
        confirmLabel="削除する"
        destructive
        onConfirm={async () => {
          setConfirming(false);
          await onClear();
        }}
      />
    </>
  );
}
