import { EnginePool } from "./paddle/enginePool";
import { PaddleRecognizer } from "./paddle/paddleRecognizer";
import { createOcrWorker, WorkerOcrEngine } from "./paddle/workerEngine";
import type { OcrBackend, OcrSetup } from "@/types/recognition";
import type { SongMasterEntry } from "@/types/songs";
import { logEvent } from "@/lib/debug/ocrLog";

/**
 * 処理の種類に合わせて、Worker と認識器を用意する。gpu: Worker 1 つ（GPU は 1 回ずつしか読めない）。
 * cpu: 曲名と、スコア欄・判定表を別々の Worker で同時に読む（実機で約 25% 速い）。スコア欄・判定表は先読みし、要らなくなった分は取り消す。
 */
export function createOcrSetup(backend: OcrBackend, getMaster: () => readonly SongMasterEntry[]): OcrSetup {
  const ep = backend === "gpu" ? "webgpu" : "wasm";
  // 開発中は、Worker とのやりとりを記録する（読み取りが止まったときに、どこで止まったかを見るため）
  const log = (name: string) => (import.meta.env.DEV ? (m: string) => logEvent(`ocr:${name}`, m) : undefined);
  const titleWorker = new WorkerOcrEngine(createOcrWorker(backend), { ep }, undefined, log("title"));
  const passWorker = backend === "cpu" ? new WorkerOcrEngine(createOcrWorker(backend), { ep }, undefined, log("pass")) : undefined;
  const workers = passWorker ? [titleWorker, passWorker] : [titleWorker];
  // 撮影も取り込みも、枠で切り出した 3 か所を PaddleOCR で読む
  const passEngine = passWorker && new EnginePool([passWorker]);
  const options = { passEngine, ahead: passWorker ? Number.POSITIVE_INFINITY : 0 };
  const recognizer = new PaddleRecognizer(titleWorker, getMaster, options);
  return {
    backend,
    recognizer,
    withPlan: (plan) => new PaddleRecognizer(titleWorker, getMaster, { ...options, plan }),
    engine: titleWorker,
    warmUp: async () => {
      await Promise.all(workers.map((w) => w.warmUp()));
      return titleWorker.provider === "webgpu" ? "gpu" : "cpu";
    },
    dispose: () => {
      for (const w of workers) w.dispose();
    },
  };
}
