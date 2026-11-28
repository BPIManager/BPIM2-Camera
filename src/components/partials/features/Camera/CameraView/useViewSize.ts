import { useEffect, useRef, useState } from "react";
import type { Size } from "@/lib/vision/framing";

/** カメラ表示領域の大きさを測り続け、変わるたびに知らせる（設定の枠調整が同じ縦横比を使うため） */
export function useViewSize(onViewSize: (size: Size) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const size = { width: el.clientWidth, height: el.clientHeight };
      setView(size);
      onViewSize(size);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [onViewSize]);
  return { ref, view };
}
