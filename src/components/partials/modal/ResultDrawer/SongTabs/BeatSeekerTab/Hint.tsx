import { useEffect, useState } from "react";

/** タップ（マウスなら乗せる）で説明を出す。画面のほかの場所をタップすると閉じる */
export default function Hint({ text, children }: { text: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    // この要素のタップはトグル側で扱うので、閉じる処理は、次の周期から付ける
    const t = setTimeout(() => document.addEventListener("pointerdown", close, { once: true }), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={text}
      className="relative cursor-help"
      onClick={() => setOpen((v) => !v)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen((v) => !v))}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      {children}
      {open && (
        <p role="tooltip" className="pointer-events-none absolute right-0 bottom-full left-0 z-10 mb-1 rounded-md border border-border bg-card px-2 py-1.5 text-[11px] leading-snug text-foreground shadow-lg">
          {text}
        </p>
      )}
    </div>
  );
}
