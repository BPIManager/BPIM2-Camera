import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Button from "@/components/ui/button";
import { resolvePlaySide } from "@/lib/storage/settings";
import { resolveLayout } from "@/lib/vision/guides";
import AlignAnimation from "../animations/AlignAnimation";
import StepFrame, { type StepProps } from "./StepFrame";

/** ⑤ 撮影のしかた。キャリブレーションした枠を、実際の配置で見せる */
export default function HowToStep({ settings, onNext }: Pick<StepProps, "settings" | "onNext">) {
  const layout = resolveLayout(settings.layout, resolvePlaySide(settings));
  return (
    <StepFrame
      title="撮影のしかた"
      lead="選んだ写真と同じ構図になるように、さきほど合わせた枠にリザルト画面を重ねて撮影します。"
      actions={
        <Button size="lg" onClick={onNext}>
          次へ
        </Button>
      }
    >
      <h2 className="text-base font-semibold">撮影のコツ</h2>
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>楽曲名の読み取り</AlertTitle>
        <AlertDescription>
          <p>曲名は端が見切れても構いません。</p>
          <p>ANOTHER などの難易度表記とレベル、ノーツ数は、枠の外にはみ出さないように収めてください。</p>
        </AlertDescription>
      </Alert>
      <Alert variant="info">
        <TriangleAlert />
        <AlertTitle>スコアの読み取り</AlertTitle>
        <AlertDescription>
          <p>今回更新したスコアが全て枠の中に入るように収めてください。</p>
          <p>ベストスコアなど他の文字が写っていても読み取れます</p>
        </AlertDescription>
      </Alert>
      <AlignAnimation layout={layout} aspect={settings.layoutAspect ?? 9 / 16} />
    </StepFrame>
  );
}
