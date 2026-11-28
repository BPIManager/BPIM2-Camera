import { useState } from "react";
import SettingRow from "@/components/partials/common/SettingRow";
import ConfirmDialog from "@/components/partials/modal/ConfirmDialog";
import Button from "@/components/ui/button";
import Label from "@/components/ui/label";
import Switch from "@/components/ui/switch";
import DebugSection from "../DebugSection";
import LicensesSection from "../LicensesSection";
import PageMenu from "../PageMenu";
import VersionInfo from "../VersionInfo";
import type { PageKey, PageProps } from "../pages";

interface Props extends PageProps {
  onOpen: (key: PageKey) => void;
  /** アプリとして追加できる（まだアプリとして開いていない）か */
  installable: boolean;
  onOpenInstall: () => void;
  onClearHistory: () => void;
}

/** 設定のトップ。各ページへの一覧と、ページに分けるほどでない項目 */
export default function SettingsTopUi({ settings, update, onOpen, installable, onOpenInstall, onClearHistory }: Props) {
  const [confirmingHistory, setConfirmingHistory] = useState(false);
  return (
    <>
      <PageMenu parent={null} onOpen={onOpen} />
      {installable && (
        <div className="flex items-center justify-between gap-4 border-b border-border py-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Label>ホーム画面に追加</Label>
            <p className="text-xs text-muted-foreground">アプリとして開くと、全画面で撮影でき、カメラの許可確認も減ります</p>
          </div>
          <Button variant="outline" size="sm" onClick={onOpenInstall}>
            方法を見る
          </Button>
        </div>
      )}
      <SettingRow id="debug" label="デバッグモード" hint="オンにすると、OCR の読み取り結果（JSON）を、この画面の一番下で確認できます">
        <Switch id="debug" checked={settings.debugMode} onCheckedChange={(v) => update({ debugMode: v })} />
      </SettingRow>
      <LicensesSection />
      <div className="flex flex-col gap-2 pt-6">
        <Button variant="destructive" onClick={() => setConfirmingHistory(true)}>
          履歴を削除
        </Button>
      </div>
      {settings.debugMode && <DebugSection />}
      <VersionInfo />
      <ConfirmDialog
        open={confirmingHistory}
        onClose={() => setConfirmingHistory(false)}
        title="履歴をすべて削除"
        description="撮影した結果の履歴をすべて削除します。元に戻せません。"
        confirmLabel="削除する"
        destructive
        onConfirm={() => {
          setConfirmingHistory(false);
          onClearHistory();
        }}
      />
    </>
  );
}
