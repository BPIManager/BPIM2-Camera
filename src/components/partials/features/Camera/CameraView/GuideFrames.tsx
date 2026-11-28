import { cn } from "@/lib/utils";
import type { Corner } from "@/lib/vision/guideEdit";
import type { Rect } from "@/lib/vision/framing";
import { GUIDE_KEYS, GUIDE_LABELS, type GuideKey, type GuideRects } from "@/lib/vision/guides";

const CORNERS: { corner: Corner; pos: string }[] = [
  { corner: "nw", pos: "-left-3 -top-3" },
  { corner: "ne", pos: "-right-3 -top-3" },
  { corner: "sw", pos: "-bottom-3 -left-3" },
  { corner: "se", pos: "-bottom-3 -right-3" },
];

export interface GuideFramesProps {
  rects: GuideRects;
  /** 枠の基準にした写真の範囲。あれば外枠として示す */
  reference: Rect | null;
  selected: GuideKey;
  /** 枠に画面が合っている（自動撮影の下見で見つかった） */
  detected: boolean;
  busy: boolean;
  onBegin: (e: React.PointerEvent, key: GuideKey, mode: "move" | Corner) => void;
  onMove: (e: React.PointerEvent) => void;
  onEnd: () => void;
}

/** スコア・曲名・判定の白枠。なぞって動かし、四隅で大きさを変えられる */
export default function GuideFrames({ rects, reference, selected, detected, busy, onBegin, onMove, onEnd }: GuideFramesProps) {
  return (
    <>
      {reference && <div className="pointer-events-none absolute rounded-sm border border-dashed border-guide/50" style={{ left: reference.x, top: reference.y, width: reference.width, height: reference.height }} />}
      {GUIDE_KEYS.map((key) => {
        const r = rects[key];
        const on = selected === key && !busy;
        return (
          <div
            key={key}
            onPointerDown={(e) => onBegin(e, key, "move")}
            onPointerMove={onMove}
            onPointerUp={onEnd}
            onPointerCancel={onEnd}
            className={cn("absolute touch-none rounded-sm border-2 transition-colors", busy ? "pointer-events-none" : "cursor-move", detected ? "border-success" : on ? "border-primary" : "border-guide")}
            style={{ left: r.x, top: r.y, width: r.width, height: r.height }}
          >
            <span className="pointer-events-none absolute -top-6 left-0 text-xs font-medium">{GUIDE_LABELS[key]}</span>
            {on && CORNERS.map(({ corner, pos }) => <span key={corner} onPointerDown={(e) => onBegin(e, key, corner)} className={cn("absolute size-6 touch-none rounded-full border-2 border-primary bg-background", pos)} />)}
          </div>
        );
      })}
    </>
  );
}
