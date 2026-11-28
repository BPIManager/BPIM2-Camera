import { useOcrBenchmark } from "@/hooks/recognition/useOcrBenchmark";
import type { Settings } from "@/lib/storage/settings";
import OcrSectionUi from "./ui";

/** 読み取りの処理（GPU / CPU）の設定。ベンチマークを走らせて、結果を設定に保存する */
export default function OcrSection({ settings, update }: { settings: Settings; update: (patch: Partial<Settings>) => void }) {
  const { state, run } = useOcrBenchmark((result) => update({ ocrBackend: result.best, ocrBenchmark: result }));
  return <OcrSectionUi backend={settings.ocrBackend} onBackendChange={(ocrBackend) => update({ ocrBackend })} benchmark={settings.ocrBenchmark} benchmarkState={state} onRunBenchmark={() => void run()} />;
}
