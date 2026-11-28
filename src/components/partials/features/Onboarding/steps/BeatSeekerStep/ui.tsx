import BeatSeekerLinkPanel from "@/components/partials/common/BeatSeekerLinkPanel";
import Button from "@/components/ui/button";
import StepFrame, { SkipLink } from "../StepFrame";

/** ③ beat-seeker との連携（スキップ可） */
export default function BeatSeekerStepUi({ linked, onNext }: { linked: boolean; onNext: () => void }) {
  return (
    <StepFrame
      title="beat-seeker と連携"
      lead="連携すると、読み取ったスコアで BEAT-PT・BEAT-TIER がどう変わるかを確かめ、beat-seeker に登録できます。あとから設定でも連携できます。"
      actions={
        linked ? (
          <Button size="lg" onClick={onNext}>
            次へ
          </Button>
        ) : (
          <SkipLink onClick={onNext}>連携せずに進む</SkipLink>
        )
      }
    >
      <BeatSeekerLinkPanel />
    </StepFrame>
  );
}
