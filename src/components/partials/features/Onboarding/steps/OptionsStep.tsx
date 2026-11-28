import { useState } from "react";
import ResultTabPicker from "@/components/partials/common/ResultTabPicker";
import SettingBlock from "@/components/partials/common/SettingBlock";
import SettingRow from "@/components/partials/common/SettingRow";
import SyncTargetPicker from "@/components/partials/common/SyncTargetPicker";
import Button from "@/components/ui/button";
import Switch from "@/components/ui/switch";
import StepFrame, { type StepProps } from "./StepFrame";

/** ⑦ 自動撮影とカメラロールへの自動保存、同期先、結果画面の最初のタブ。BPIM2 への保存は、結果画面の同期ボタンで 1 曲ずつ行う */
export default function OptionsStep({ settings, update, onNext }: StepProps) {
  const [auto, setAuto] = useState(settings.autoCapture);
  const [save, setSave] = useState(settings.saveToCameraRoll);
  const [syncTarget, setSyncTarget] = useState(settings.syncTarget);
  const [resultTab, setResultTab] = useState(settings.resultTab);
  return (
    <StepFrame
      title="撮影と保存のしかた"
      lead="あとから設定で変更することもできます。"
      actions={
        <Button
          size="lg"
          onClick={() => {
            update({ autoCapture: auto, saveToCameraRoll: save, syncTarget, resultTab });
            onNext();
          }}
        >
          次へ
        </Button>
      }
    >
      <div className="flex flex-col">
        <SettingRow id="opt-auto" label="自動で読み取る" hint="枠に画面を合わせて静止すると、自動で撮影・読み取りします。環境によっては正常に動作しない場合があります">
          <Switch id="opt-auto" checked={auto} onCheckedChange={setAuto} />
        </SettingRow>
        <SettingRow id="opt-roll" label="カメラロールへ自動保存" hint="iPhoneの場合は共有シートで「画像を保存」をタップ">
          <Switch id="opt-roll" checked={save} onCheckedChange={setSave} />
        </SettingRow>
        <SettingBlock label="BPIM2 の同期先（既定）" hint="デフォルトの同期先を選択してください。(結果画面で1件ごとに変えることもできます)">
          <SyncTargetPicker value={syncTarget} onChange={setSyncTarget} />
        </SettingBlock>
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
          <ResultTabPicker value={resultTab} onChange={setResultTab} />
        </SettingBlock>
      </div>
    </StepFrame>
  );
}
