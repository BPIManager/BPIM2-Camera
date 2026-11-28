import { Plus, Share } from "lucide-react";
import BrandMark from "@/components/partials/common/BrandMark";

const STEPS = [
  { icon: <Share className="size-5" />, title: "共有ボタンをタップ", body: "Safari の画面の下（または上）にある、四角から矢印が出たボタンです" },
  { icon: <Plus className="size-5" />, title: "「ホーム画面に追加」を選ぶ", body: "メニューを少し上にスクロールすると出てきます" },
  { icon: <BrandMark className="size-5 rounded-md" />, title: "右上の「追加」をタップ", body: "ホーム画面のアイコンから、全画面で開けるようになります" },
];

/** iOS の手順。3 つのステップを順に光らせて、いま見るところを示す */
export default function IosSteps() {
  return (
    <ol className="flex flex-col gap-2">
      {STEPS.map((s, i) => (
        <li key={s.title} className="install-step flex items-center gap-3 rounded-xl border border-border p-3" style={{ animationDelay: `${i * 2}s` }}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold">{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{s.title}</span>
            <span className="block text-xs text-muted-foreground">{s.body}</span>
          </span>
          <span className="text-muted-foreground">{s.icon}</span>
        </li>
      ))}
    </ol>
  );
}
