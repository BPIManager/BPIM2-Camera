import Button from "@/components/ui/button";

interface Props {
  count: number;
  /** 記録の JSON。記録がなければ表示しない */
  json: string;
  onCopy: () => void;
  onClear: () => void;
}

/** OCR の読み取り結果（JSON）の表示。閉じた状態で置く */
export default function DebugSectionUi({ count, json, onCopy, onClear }: Props) {
  return (
    <details className="group border-b border-border py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span>
          OCR の読み取り結果（JSON）
          <span className="ml-1 font-normal text-muted-foreground">{count} 件</span>
        </span>
        <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="flex flex-col gap-3 pt-3">
        <p className="text-xs leading-relaxed text-muted-foreground">撮影して読み取るたびに、読み取った文字と確度（括弧内）、確定した結果を記録します。デバッグモードをオフにすると消えます。</p>
        {count === 0 ? (
          <p className="text-xs text-muted-foreground">まだありません。撮影すると、ここに出ます。</p>
        ) : (
          <pre className="max-h-96 overflow-auto rounded-md border border-border bg-secondary/60 p-3 text-xs leading-relaxed break-all whitespace-pre-wrap">{json}</pre>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" disabled={count === 0} onClick={onCopy}>
            コピー
          </Button>
          <Button variant="outline" size="sm" disabled={count === 0} onClick={onClear}>
            クリア
          </Button>
        </div>
      </div>
    </details>
  );
}
