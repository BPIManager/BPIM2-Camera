import { useEffect, useState } from "react";
import type { OcrBenchmarkResult } from "@/lib/recognition/benchmark";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";
import { hasWebGpu } from "@/lib/recognition/paddle/webgpu";
import OcrBackendPickerUi from "./ui";

interface Props {
  value: OcrBackend | null;
  onChange: (backend: OcrBackend) => void;
  benchmark: OcrBenchmarkResult | null;
}

/** 読み取りの処理（GPU / CPU）の選択。この端末で WebGPU が使えるかを調べて、使えなければ GPU を選べなくする */
export default function OcrBackendPicker({ value, onChange, benchmark }: Props) {
  const [gpuAvailable, setGpuAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void hasWebGpu().then((v) => alive && setGpuAvailable(v));
    return () => {
      alive = false;
    };
  }, []);
  return <OcrBackendPickerUi value={value} onChange={onChange} benchmark={benchmark} gpuAvailable={gpuAvailable} />;
}
