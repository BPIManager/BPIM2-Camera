import { useEffect, useRef, useState } from "react";

/** 映像のピンチでズームする。ズームしている間、いまの倍率を大きく出すための表示フラグも返す */
export function usePinchZoom(zoom: number, setZoom: (zoom: number) => void, busy: boolean) {
  const [labelVisible, setLabelVisible] = useState(false);
  const labelTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(labelTimer.current), []);
  const flashLabel = () => {
    setLabelVisible(true);
    clearTimeout(labelTimer.current);
    labelTimer.current = setTimeout(() => setLabelVisible(false), 1200);
  };

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return {
    labelVisible,
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) pinch.current = { distance: Math.max(1, distance()), zoom };
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!pointers.current.has(e.pointerId)) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (busy || !pinch.current || pointers.current.size !== 2) return;
        // 指の間が 2 倍に開けば、ズームも 2 倍（始めたときの倍率を基準に）
        setZoom(pinch.current.zoom * (distance() / pinch.current.distance));
        flashLabel();
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };

  function end(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }
}
