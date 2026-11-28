import { useEffect, useRef } from "react";
import Button from "@/components/ui/button";
import type { InstallMode } from "@/lib/pwa/install";
import HomeScreenAnimation from "./HomeScreenAnimation";
import IosSteps from "./IosSteps";

interface Props {
  mode: InstallMode;
  /** ブラウザのインストール画面を開く（native のときだけ） */
  onInstall: () => void;
  /** 閉じる（「あとで」・Esc・外側のタップ） */
  onClose: () => void;
}

/** 全画面で使えて、カメラの許可確認も減る。アプリとして追加するための案内（モーダル） */
export default function InstallDialogUi({ mode, onInstall, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // 親の再描画で onClose の参照が変わっても、フォーカスや Esc の登録をやり直さない
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-60 flex items-end justify-center sm:items-center" role="presentation">
      <button type="button" aria-label="閉じる" tabIndex={-1} onClick={onClose} className="animate-in fade-in absolute inset-0 bg-scrim duration-200" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        className="animate-in fade-in slide-in-from-bottom-6 zoom-in-95 relative flex w-full max-w-sm flex-col gap-4 rounded-t-2xl border border-border bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-card-foreground shadow-xl duration-300 sm:rounded-2xl"
      >
        <div className="flex flex-col gap-1 text-center">
          <h2 id="install-title" className="text-lg font-semibold">
            ホーム画面に追加しよう
          </h2>
          <p className="text-sm text-muted-foreground">アプリとして開くと、全画面で撮影でき、カメラの許可確認も減ります。</p>
        </div>

        {mode === "ios" ? <IosSteps /> : <HomeScreenAnimation />}
        {mode === "manual" && <p className="text-center text-xs leading-relaxed text-muted-foreground">ブラウザのメニューから「アプリをインストール」または「ホーム画面に追加」を選んでください。</p>}

        <div className="flex flex-col gap-2">
          {mode === "native" && (
            <Button ref={closeRef} size="lg" onClick={onInstall}>
              インストール
            </Button>
          )}
          <Button ref={mode === "native" ? undefined : closeRef} size="lg" variant={mode === "native" ? "ghost" : "default"} onClick={onClose}>
            {mode === "native" ? "あとで" : "閉じる"}
          </Button>
        </div>
      </div>
    </div>
  );
}
