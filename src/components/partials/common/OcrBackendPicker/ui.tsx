import { RadioGroup, RadioItem } from "@/components/ui/radio-group";
import type { OcrBenchmarkResult } from "@/lib/recognition/benchmark";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";
import { seconds } from "../BenchmarkStatus";

interface Props {
  value: OcrBackend | null;
  onChange: (backend: OcrBackend) => void;
  /** ベンチマークの結果。あれば、1 回の読み取りの時間を添える */
  benchmark: OcrBenchmarkResult | null;
  /** この端末で WebGPU が使えるか（調べ終わるまで null） */
  gpuAvailable: boolean | null;
}

/** 読み取りの処理（GPU / CPU）の選択 */
export default function OcrBackendPickerUi({ value, onChange, benchmark, gpuAvailable }: Props) {
  const items: { id: OcrBackend; label: string; ms: number | null | undefined; disabled: boolean }[] = [
    { id: "gpu", label: gpuAvailable === false ? "GPU（使えません）" : "GPU", ms: benchmark?.gpuMs, disabled: gpuAvailable === false },
    { id: "cpu", label: "CPU", ms: benchmark?.cpuMs, disabled: false },
  ];
  return (
    <RadioGroup value={value ?? ""} onValueChange={(v) => (v === "gpu" || v === "cpu") && onChange(v)} aria-label="読み取りの処理">
      {items.map((it) => (
        <RadioItem key={it.id} value={it.id} disabled={it.disabled} className="h-14 px-2 text-sm disabled:opacity-50">
          <span className="flex flex-col items-center leading-tight">
            <span>{it.label}</span>
            {(it.ms != null || benchmark?.best === it.id) && (
              <span className="text-xs font-normal tabular-nums opacity-80">{[it.ms != null ? `1 回 ${seconds(it.ms)}` : null, benchmark?.best === it.id ? "おすすめ" : null].filter(Boolean).join("・")}</span>
            )}
          </span>
        </RadioItem>
      ))}
    </RadioGroup>
  );
}
