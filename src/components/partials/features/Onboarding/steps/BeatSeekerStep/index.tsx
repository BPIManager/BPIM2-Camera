import { useBeatSeekerLink } from "@/hooks/beatSeeker/useBeatSeekerLink";
import BeatSeekerStepUi from "./ui";

/** ③ beat-seeker との連携（スキップ可）。連携トークンを貼り付けて確かめ、端末に保存する。連携できたら「次へ」を出す */
export default function BeatSeekerStep({ onNext }: { onNext: () => void }) {
  const link = useBeatSeekerLink();
  return <BeatSeekerStepUi linked={Boolean(link)} onNext={onNext} />;
}
