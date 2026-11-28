import CameraPicker from "@/components/partials/common/CameraPicker";
import Button from "@/components/ui/button";
import StepFrame, { type StepProps } from "./StepFrame";

/** 使うカメラの選択。端末に複数のレンズがあるとき、毎回同じカメラで撮るために選ぶ */
export default function CameraStep({ settings, update, onNext }: StepProps) {
  return (
    <StepFrame
      title="カメラを選ぶ"
      lead="撮影に使うカメラを選びます。広角・望遠など複数のレンズがある端末では、枠の位置が変わらないよう、毎回同じカメラを使います。あとから設定で変更することもできます。"
      actions={
        <Button size="lg" onClick={onNext}>
          次へ
        </Button>
      }
    >
      <CameraPicker value={settings.cameraId} onChange={(cameraId) => update({ cameraId })} />
    </StepFrame>
  );
}
