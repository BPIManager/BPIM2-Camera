import type { GuideLayout } from "@/lib/vision/guides";
import { rectStyle } from "./rectStyle";

/** リザルト画面を、ごく簡単に描いたもの。スコア（水色の数字）・曲名（文字の行）・判定（小さな行）が、渡した配置の場所にある */
export default function FauxResult({ layout }: { layout: GuideLayout }) {
  return (
    <>
      <div className="absolute flex items-center justify-around rounded-xs bg-primary/15 px-0.5" style={rectStyle(layout.score)}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-1/2 w-0.75 rounded-full bg-primary" />
        ))}
      </div>
      <div className="absolute flex flex-col justify-center gap-0.75 px-0.75" style={rectStyle(layout.title)}>
        <span className="h-0.75 w-4/5 rounded-full bg-foreground/60" />
        <span className="h-0.75 w-3/5 rounded-full bg-foreground/35" />
      </div>
      <div className="absolute flex flex-col justify-around px-0.75" style={rectStyle(layout.judge)}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-0.5 rounded-full bg-foreground/30" style={{ width: `${90 - i * 12}%` }} />
        ))}
      </div>
    </>
  );
}
