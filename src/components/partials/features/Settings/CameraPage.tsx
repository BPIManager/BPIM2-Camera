import { useState } from "react";
import CameraPicker from "@/components/partials/common/CameraPicker";
import PlaySidePicker from "@/components/partials/common/PlaySidePicker";
import ResultTabPicker from "@/components/partials/common/ResultTabPicker";
import Button from "@/components/ui/button";
import Label from "@/components/ui/label";
import Switch from "@/components/ui/switch";
import { resolvePlaySide } from "@/lib/storage/settings";
import type { Size } from "@/lib/vision/framing";
import { GUIDE_LAYOUTS, inferSide, resolveLayout } from "@/lib/vision/guides";
import GuideEditor from "@/components/partials/common/GuideEditor";
import SettingBlock from "@/components/partials/common/SettingBlock";
import SettingRow from "@/components/partials/common/SettingRow";
import type { PageProps } from "./pages";

/** 撮影枠の調整を開く行と、開いている間の編集画面 */
function GuideSetting({ settings, update, viewSize }: PageProps & { viewSize: Size }) {
  const [editing, setEditing] = useState(false);
  const side = resolvePlaySide(settings);
  return (
    <>
      <div className="flex items-center justify-between gap-4 border-b border-border py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Label>撮影枠の位置</Label>
          <p className="text-xs text-muted-foreground">好きなリザルト画像を背景に、スコア・曲名・判定の枠を合わせます</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          調整
        </Button>
      </div>
      {editing && (
        <GuideEditor
          initial={resolveLayout(settings.layout, side)}
          defaultLayout={GUIDE_LAYOUTS[side]}
          initialAspect={settings.layoutAspect}
          viewSize={viewSize}
          onClose={() => setEditing(false)}
          onSave={(layout, layoutAspect) => {
            update({ layout, layoutAspect });
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

/** カメラ設定：撮影枠・プレーサイド・カメラ・自動撮影・撮った写真の扱い */
export default function CameraPage({ settings, update, viewSize }: PageProps & { viewSize: Size }) {
  return (
    <>
      <GuideSetting settings={settings} update={update} viewSize={viewSize} />
      <SettingBlock label="プレーサイド" hint="2P のリザルト画面は、スコア・判定の欄が右、曲名が左下になります。自動は、撮影枠の位置から判断します">
        <PlaySidePicker value={settings.playSide} inferred={settings.layout ? inferSide(settings.layout) : "1P"} onChange={(playSide) => update({ playSide, playSideChosen: true })} />
      </SettingBlock>
      <SettingBlock label="使うカメラ" hint="変えると、枠の位置がずれることがあります。そのときは枠を調整し直してください">
        <CameraPicker value={settings.cameraId} onChange={(cameraId) => update({ cameraId })} />
      </SettingBlock>
      <SettingRow id="auto" label="自動撮影" hint="枠に画面を合わせて静止すると、自動で読み取ります">
        <Switch id="auto" checked={settings.autoCapture} onCheckedChange={(v) => update({ autoCapture: v })} />
      </SettingRow>
      <SettingRow id="save" label="カメラロールへの保存" hint="iOS は共有シートで「画像を保存」を選びます">
        <Switch id="save" checked={settings.saveToCameraRoll} onCheckedChange={(v) => update({ saveToCameraRoll: v })} />
      </SettingRow>
      <SettingBlock
        label="デフォルトタブ"
        hint={
          <>
            読み取り結果でデフォルト表示するタブを選択してください。
            <br />
            beat-seekerを連携していない場合、BPIタブが常に表示されます。
          </>
        }
      >
        <ResultTabPicker value={settings.resultTab} onChange={(resultTab) => update({ resultTab })} />
      </SettingBlock>
      <SettingRow id="share-img" label="シェアに写真を添える" hint="オフにすると本文のみ共有します">
        <Switch id="share-img" checked={settings.shareImage === "photo"} onCheckedChange={(v) => update({ shareImage: v ? "photo" : "card" })} />
      </SettingRow>
    </>
  );
}
