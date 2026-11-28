import type { CSSProperties } from "react";
import { GUIDE_KEYS, GUIDE_LABELS, GUIDE_LAYOUTS } from "@/lib/vision/guides";
import FauxResult from "./FauxResult";
import { rectStyle } from "./rectStyle";

/** 枠の、動き出す前の位置（最初はずれたところにある） */
const START: Record<(typeof GUIDE_KEYS)[number], { dx: string; dy: string; s: number }> = {
  score: { dx: "-38px", dy: "-62px", s: 1.5 },
  title: { dx: "-44px", dy: "34px", s: 0.8 },
  judge: { dx: "34px", dy: "52px", s: 1.4 },
};

/** 枠が、最初はずれたところにあり、画面の各部分へ動いて合う（指でドラッグして合わせる様子）。繰り返す */
export default function CalibrateAnimation() {
  const layout = GUIDE_LAYOUTS["1P"];
  return (
    <div aria-hidden className="relative mx-auto aspect-9/16 w-40 overflow-hidden rounded-md border border-border bg-secondary/70">
      <FauxResult layout={layout} />
      {GUIDE_KEYS.map((key, i) => (
        <div
          key={key}
          className="calib-frame absolute rounded-sm border-2"
          style={{ ...rectStyle(layout[key]), "--dx": START[key].dx, "--dy": START[key].dy, "--s": START[key].s, animationDelay: `${i * 0.25}s` } as CSSProperties}
        >
          <span className="absolute -top-4 left-0 text-[9px] whitespace-nowrap text-foreground">{GUIDE_LABELS[key]}</span>
          {/* ドラッグしている指 */}
          <span className="calib-finger absolute -right-2 -bottom-3 size-4 rounded-full border border-background bg-foreground/90 shadow" style={{ animationDelay: `${i * 0.25}s` }} />
        </div>
      ))}
    </div>
  );
}
