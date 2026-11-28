import { LoaderCircle } from "lucide-react";
import type { BenchmarkState } from "@/hooks/recognition/useOcrBenchmark";

export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} 秒`;

/** ベンチマークの進み具合・結果 */
export default function BenchmarkStatus({ state }: { state: BenchmarkState }) {
  if (state.status === "running")
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        {state.message}
      </p>
    );
  if (state.status === "error") return <p className="text-sm text-destructive">測れませんでした: {state.message}</p>;
  if (state.status === "done") {
    const r = state.result;
    return (
      <p className="text-sm text-muted-foreground" role="status">
        CPU {seconds(r.cpuMs)}・GPU {r.gpuMs === null ? "使えません" : seconds(r.gpuMs)}。{r.best === "gpu" ? "GPU" : "CPU"} を使います
      </p>
    );
  }
  return null;
}
