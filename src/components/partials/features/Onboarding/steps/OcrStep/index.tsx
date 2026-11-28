import { useOcrBenchmark } from "@/hooks/recognition/useOcrBenchmark";
import type { StepProps } from "../StepFrame";
import OcrStepUi from "./ui";
import { useModelDownload } from "./useModelDownload";

/**
 * 読み取りの準備。使うモデルとランタイム（数十 MB）を、大きさを示して同意を得てから取得し、この端末で CPU と GPU の速さを測って速いほうを選ぶ。
 * すでに取得済みなら、確かめずに測る（測り終えていれば、測り直さない）。
 */
export default function OcrStep({ settings, update, onNext }: StepProps) {
  const bench = useOcrBenchmark((result) => update({ ocrBackend: result.best, ocrBenchmark: result }));
  const { phase, download, abort } = useModelDownload(() => {
    if (!settings.ocrBenchmark) void bench.run();
  });

  return (
    <OcrStepUi
      phase={phase}
      onDownload={download}
      onSkipDownload={() => {
        abort();
        onNext();
      }}
      benchmarkState={bench.state}
      benchmark={settings.ocrBenchmark}
      backend={settings.ocrBackend}
      onBackendChange={(ocrBackend) => update({ ocrBackend })}
      onRunBenchmark={() => void bench.run()}
      onSkipBenchmark={() => {
        bench.cancel();
        onNext();
      }}
      onNext={onNext}
    />
  );
}
