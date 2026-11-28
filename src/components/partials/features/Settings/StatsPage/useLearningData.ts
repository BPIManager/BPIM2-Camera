import { useEffect, useState } from "react";
import { clearSamples, countPendingSamples, countSamples, listSamples } from "@/lib/storage/samples";
import { buildTrainingZip } from "@/lib/training/exportZip";

/** 端末に貯めた学習データの件数と、書き出し・削除 */
export function useLearningData() {
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    void countSamples().then(setCount);
    void countPendingSamples().then(setPending);
  }, []);

  return {
    count,
    pending,
    exportZip: async () => {
      const { blob } = await buildTrainingZip(await listSamples());
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bpim2-camera-training-${Date.now()}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
    clear: async () => {
      await clearSamples();
      setCount(0);
      setPending(0);
    },
  };
}
