import { useRef } from "react";
import { Diff, ImagePlus, Square } from "lucide-react";
import Button from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  busy: boolean;
  /** カメラが映っていて、撮影できる */
  ready: boolean;
  /** ズームできる（スライダーを開くボタンを出す） */
  zoomable: boolean;
  zoomOpen: boolean;
  onToggleZoom: () => void;
  /** シャッター。読み取り中は、中止ボタンになる */
  onShutter: () => void;
  onImport: (image: File) => void;
}

/** 画面下の、画像の取り込み・シャッター・ズームのボタン */
export default function ShutterBar({ busy, ready, zoomable, zoomOpen, onToggleZoom, onShutter, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center justify-between px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button variant="ghost" size="icon" aria-label="画像を取り込む" onClick={() => fileRef.current?.click()}>
        <ImagePlus className="size-6" />
      </Button>
      <div className="relative size-16">
        <button
          type="button"
          aria-label={busy ? "読み取りを中止" : "撮影"}
          disabled={!busy && !ready}
          onClick={onShutter}
          className="flex size-16 items-center justify-center rounded-full border-4 border-foreground bg-foreground/90 transition-transform active:scale-95 disabled:opacity-40"
        >
          {busy && <Square className="size-6 fill-background text-background" aria-hidden />}
        </button>
        {/* 読み取り中は、シャッターの周りを光の輪が回る */}
        {busy && (
          <svg className="pointer-events-none absolute -inset-2 size-20 animate-spin" viewBox="0 0 80 80" fill="none" aria-hidden>
            <circle cx="40" cy="40" r="37" strokeWidth="3" className="stroke-border" />
            <circle cx="40" cy="40" r="37" strokeWidth="3" strokeLinecap="round" strokeDasharray="70 163" className="stroke-primary" />
          </svg>
        )}
      </div>
      {zoomable && ready ? (
        <Button variant="ghost" size="icon" aria-label="ズーム" aria-pressed={zoomOpen} className={cn(zoomOpen && "bg-accent")} onClick={onToggleZoom}>
          <Diff className="size-6" />
        </Button>
      ) : (
        <div className="size-10" />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImport(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
