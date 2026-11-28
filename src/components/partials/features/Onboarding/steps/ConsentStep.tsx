import Button from "@/components/ui/button";
import StepFrame from "./StepFrame";

/** ⑨ 読み取り精度の改善への協力 */
export default function ConsentStep({ onDone }: { onDone: (statsConsent: boolean) => void }) {
  return (
    <StepFrame
      title="読み取りの改善にご協力ください"
      actions={
        <>
          <Button size="lg" onClick={() => onDone(true)}>
            協力して始める
          </Button>
          <Button size="lg" variant="outline" onClick={() => onDone(false)}>
            協力せず始める
          </Button>
        </>
      }
    >
      <ul className="flex list-disc flex-col gap-3 pl-5 text-sm leading-relaxed text-muted-foreground">
        <li>撮影した写真と、曲名・スコアなどの読み取り結果を保存します。</li>
        <li>スコアや曲名の自動判定に失敗した場合、手動で入力された正しい曲名・スコアを共有します。</li>
        <li>誰がアップロードしたか分からない形で保存されます（写真への映り込みを除く）。</li>
      </ul>
      <p className="text-xs text-muted-foreground">あとから設定で変更できます。</p>
    </StepFrame>
  );
}
