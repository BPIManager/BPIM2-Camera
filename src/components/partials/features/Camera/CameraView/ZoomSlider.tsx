import type { ZoomInfo } from "@/hooks/camera/useCamera";

/** ズームのスライダー。下から上へ伸びて出る（上へ動かすと拡大）。ブラウザの拡大縮小は使わず、カメラ自体を拡大する */
export default function ZoomSlider({ zoom, zoomInfo, onZoom }: { zoom: number; zoomInfo: ZoomInfo; onZoom: (zoom: number) => void }) {
  return (
    <div className="zoom-rise absolute right-4 bottom-3 z-10 flex flex-col items-center gap-2 rounded-full bg-scrim px-2 py-3">
      <span className="text-xs font-medium tabular-nums">{zoom.toFixed(1)}×</span>
      <div className="relative h-44 w-9">
        <input
          type="range"
          aria-label="ズーム"
          min={zoomInfo.min}
          max={zoomInfo.max}
          step="any"
          value={zoom}
          onChange={(e) => onZoom(Number(e.target.value))}
          className="zoom-slider absolute top-1/2 left-1/2 w-44 -translate-x-1/2 -translate-y-1/2 -rotate-90 touch-none"
        />
      </div>
    </div>
  );
}
