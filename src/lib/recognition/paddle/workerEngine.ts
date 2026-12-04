import { WorkerOcrEngine } from "@bpim/ocr";
import type { OcrBackend, OcrWorkerConfig } from "@/types/recognition";
import { reportDownload } from "../downloads";

/**
 * OCR の Worker を作る。CPU 用は onnxruntime-web の CPU だけの版、GPU 用は WebGPU も使える版（CPU でも読める）。
 * どのモデルを読むか（本読み・自動撮影の下見）は、設定（OcrWorkerConfig）で決める
 */
export const createOcrWorker = (flavor: OcrBackend) => () =>
  flavor === "cpu"
    ? new Worker(new URL("./ocr.cpu.worker.ts", import.meta.url), { type: "module" })
    : new Worker(new URL("./ocr.gpu.worker.ts", import.meta.url), { type: "module" });

/**
 * OCR の Worker と話す口（@bpim/ocr）。読み取りは 1 件ずつ順に頼み、返事がなくなった Worker は作り直す。
 * ランタイム・モデルの取得の進み具合は、画面に出す
 */
export const createOcrEngine = (backend: OcrBackend, config: OcrWorkerConfig = {}, log?: (message: string) => void) =>
  new WorkerOcrEngine(createOcrWorker(backend), { config, onProgress: reportDownload, log });
