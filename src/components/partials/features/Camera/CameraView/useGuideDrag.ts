import { useRef, useState } from "react";
import { moveRect, resizeRect, type Corner } from "@/lib/vision/guideEdit";
import type { Size } from "@/lib/vision/framing";
import { layoutToRects, referenceRect, resolveLayout, type GuideKey, type GuideLayout } from "@/lib/vision/guides";

type Drag = { key: GuideKey; mode: "move" | Corner; x: number; y: number; start: GuideLayout[GuideKey] };

interface Args {
  /** 保存してある枠。未設定なら既定値 */
  layout: GuideLayout | null;
  /** 枠の基準にした写真の縦横比 */
  layoutAspect: number | null;
  view: Size;
  busy: boolean;
  /** 指を離したとき（1 回）。新しい配置を保存する */
  onLayoutChange: (layout: GuideLayout) => void;
}

/** 枠をなぞって動かす・四隅で大きさを変える。なぞっている間は手元の配置で描き、指を離したときに保存する */
export function useGuideDrag({ layout, layoutAspect, view, busy, onLayoutChange }: Args) {
  const [draft, setDraft] = useState<GuideLayout | null>(null);
  const [selected, setSelected] = useState<GuideKey>("score");
  const drag = useRef<Drag | null>(null);
  const draftRef = useRef<GuideLayout | null>(null);

  // 枠は基準の矩形（写真の縦横比、なければ表示領域全体）に対する割合
  const base = referenceRect(view, layoutAspect);
  const rects = layoutToRects(draft ?? resolveLayout(layout), view, layoutAspect);

  return {
    rects,
    base,
    /** 写真の縦横比があるときだけ、その範囲を外枠として示す */
    reference: layoutAspect ? base : null,
    selected,
    dragging: draft !== null,
    begin: (e: React.PointerEvent, key: GuideKey, mode: Drag["mode"]) => {
      if (busy) return;
      // ピンチ（ズーム）の処理へ渡さない
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelected(key);
      drag.current = { key, mode, x: e.clientX, y: e.clientY, start: resolveLayout(layout)[key] };
      draftRef.current = null;
    },
    move: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d || base.width === 0 || base.height === 0) return;
      const dx = (e.clientX - d.x) / base.width;
      const dy = (e.clientY - d.y) / base.height;
      const next = d.mode === "move" ? moveRect(d.start, dx, dy) : resizeRect(d.start, d.mode, dx, dy);
      draftRef.current = { ...resolveLayout(layout), [d.key]: next };
      setDraft(draftRef.current);
    },
    end: () => {
      drag.current = null;
      const done = draftRef.current;
      draftRef.current = null;
      if (done) onLayoutChange(done);
      setDraft(null);
    },
  };
}
