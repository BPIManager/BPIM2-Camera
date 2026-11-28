import { useState } from "react";
import { Check, Info } from "lucide-react";
import PlaySidePicker from "@/components/partials/common/PlaySidePicker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Button from "@/components/ui/button";
import GuideEditor from "@/components/partials/common/GuideEditor";
import { resolvePlaySide } from "@/lib/storage/settings";
import type { Size } from "@/lib/vision/framing";
import { GUIDE_LAYOUTS, inferSide, resolveLayout } from "@/lib/vision/guides";
import CalibrateAnimation from "../animations/CalibrateAnimation";
import StepFrame, { type StepProps } from "./StepFrame";

/** ④ 好きなリザルト画面の写真に合わせて、スコア・曲名・判定内訳の位置を決める */
export default function CalibrateStep({ settings, update, viewSize, onNext }: StepProps & { viewSize: Size }) {
  const [editing, setEditing] = useState(false);
  const done = settings.layout !== null;
  const side = resolvePlaySide(settings);
  return (
    <StepFrame
      title="撮影位置を合わせる"
      lead="カメラロールから、リザルト画面の写真を 1 枚選んでください。写真の上で、スコア・曲名・判定内訳の枠を、その場所に合わせます。楽曲名やスコアを正確に読み取るため、ここで決めた位置が実際に撮影する際の撮影アングルの基準になります。"
      actions={
        <>
          <Button size="lg" variant={done ? "outline" : "default"} onClick={() => setEditing(true)}>
            {done ? "やり直す" : "写真を選んで合わせる"}
          </Button>
          {done ? (
            <Button size="lg" onClick={onNext}>
              次へ
            </Button>
          ) : (
            <Button size="lg" variant="ghost" onClick={onNext}>
              あとで設定する（標準の位置を使う）
            </Button>
          )}
        </>
      }
    >
      <CalibrateAnimation />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">プレーサイド</p>
        <PlaySidePicker value={settings.playSide} inferred={settings.layout ? inferSide(settings.layout) : "1P"} onChange={(playSide) => update({ playSide, playSideChosen: true })} />
      </div>
      <Alert variant="info">
        <Info />
        <AlertTitle>撮影画面でも調整できます</AlertTitle>
        <AlertDescription>
          <p>カメラの映像の上でも、枠をなぞって動かしたり、四隅で大きさを変えたりできます。</p>
        </AlertDescription>
      </Alert>
      {done && (
        <p className="flex items-center gap-2 text-sm font-medium">
          <Check className="size-4 text-success" />
          撮影位置を設定しました。設定画面からいつでも変えられます
        </p>
      )}
      {editing && (
        <GuideEditor
          title="撮影位置を合わせる"
          closeLabel="戻る"
          saveLabel="この位置で決定"
          requireImage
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
    </StepFrame>
  );
}
