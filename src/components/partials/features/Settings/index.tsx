import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import Button from "@/components/ui/button";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";
import type { Size } from "@/lib/vision/framing";
import AccountPage, { BeatSeekerPage, Bpim2Page } from "./AccountPage";
import AssetsSection from "./AssetsSection";
import CameraPage from "./CameraPage";
import OcrSection from "./OcrSection";
import SettingsTop from "./SettingsTop";
import StatsPage from "./StatsPage";
import { PAGES, type PageKey, type PageProps } from "./pages";

interface Props extends PageProps {
  viewSize: Size;
  /** アプリとして追加できる（まだアプリとして開いていない）か */
  installable: boolean;
  onOpenInstall: () => void;
  /** いま使っている読み取りの処理（取得済みのモデルのうち、どれを使っているかの判断に使う）。分かるまでは null */
  ocrBackend: OcrBackend | null;
}

/** 開いているページの中身 */
function PageBody({ page, settings, update, viewSize, ocrBackend, onOpen }: Pick<Props, "settings" | "update" | "viewSize" | "ocrBackend"> & { page: PageKey; onOpen: (key: PageKey) => void }) {
  switch (page) {
    case "account":
      return <AccountPage settings={settings} update={update} onOpen={onOpen} />;
    case "bpim2":
      return <Bpim2Page />;
    case "beatSeeker":
      return <BeatSeekerPage />;
    case "camera":
      return <CameraPage settings={settings} update={update} viewSize={viewSize} />;
    case "ocr":
      return (
        <>
          <OcrSection settings={settings} update={update} />
          <AssetsSection ctx={ocrBackend ? { backend: ocrBackend, autoCapture: settings.autoCapture } : null} />
        </>
      );
    case "stats":
      return <StatsPage settings={settings} update={update} />;
  }
}

/** 設定。トップは各ページへの一覧で、ページは上の「‹ 親のページ」で戻る（アカウント連携は、さらに BPIM2・beat-seeker に分ける） */
export default function SettingsView({ installable, onOpenInstall, ...rest }: Props) {
  const [page, setPage] = useState<PageKey | null>(null);
  const current = PAGES.find((p) => p.key === page);
  const back = PAGES.find((p) => p.key === current?.parent);

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 pb-8">
      {current ? (
        <>
          <div className="sticky top-0 z-10 -mx-4 flex items-center gap-1 border-b border-border bg-background px-2 py-2">
            <Button variant="ghost" size="sm" onClick={() => setPage(current.parent)} className="gap-0.5 px-2">
              <ChevronLeft className="size-4" aria-hidden />
              {back?.title ?? "設定"}
            </Button>
            <h2 className="text-sm font-semibold">{current.title}</h2>
          </div>
          <PageBody page={current.key} onOpen={setPage} {...rest} />
        </>
      ) : (
        <SettingsTop settings={rest.settings} update={rest.update} onOpen={setPage} installable={installable} onOpenInstall={onOpenInstall} />
      )}
    </div>
  );
}
