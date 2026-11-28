import OcrBackendPicker from "@/components/partials/common/OcrBackendPicker";
import BenchmarkStatus from "@/components/partials/common/BenchmarkStatus";
import Button from "@/components/ui/button";
import Label from "@/components/ui/label";
import type { BenchmarkState } from "@/hooks/recognition/useOcrBenchmark";
import type { OcrBenchmarkResult } from "@/lib/recognition/benchmark";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";

interface Props {
  backend: OcrBackend | null;
  onBackendChange: (backend: OcrBackend) => void;
  benchmark: OcrBenchmarkResult | null;
  benchmarkState: BenchmarkState;
  onRunBenchmark: () => void;
}

/** 読み取りの処理（GPU / CPU）の選択と、ベンチマークの再実行 */
export default function OcrSectionUi({ backend, onBackendChange, benchmark, benchmarkState, onRunBenchmark }: Props) {
  const running = benchmarkState.status === "running";
  return (
    <div className="flex flex-col gap-2 border-b border-border py-3">
      <Label>読み取りの処理</Label>
      <p className="text-xs text-muted-foreground">
        GPU が使える端末では、多くの場合 GPU のほうが速く読めます。「測る」で、この端末で実際に読んで速いほうを選びます（数十秒かかります。測っている間は撮影できません）
      </p>
      <OcrBackendPicker value={backend} onChange={onBackendChange} benchmark={benchmark} />
      <BenchmarkStatus state={benchmarkState} />
      <Button variant="outline" disabled={running} onClick={onRunBenchmark}>
        {running ? "測っています" : benchmark ? "測り直す" : "測る"}
      </Button>
    </div>
  );
}
