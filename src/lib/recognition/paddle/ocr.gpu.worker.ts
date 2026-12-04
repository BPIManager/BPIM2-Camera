/// <reference lib="webworker" />
import runtime from "virtual:ort-runtime-gpu";
import { startOcrWorker } from "@bpim/ocr/worker";
import { resolveModelFiles } from "../assets";
import { loadAsset } from "../assetStore";
import type { ModelSet } from "@/types/recognition";

/** GPU（WebGPU）で読む Worker。onnxruntime-web は WebGPU も使える版。CPU でも読める */
// ランタイムとモデルは、アプリのキャッシュから読み、なければ取得する（自前のモデルがなければ外部から）
startOcrWorker({ runtime, loadAsset: (url, onProgress) => loadAsset(url, onProgress), resolveModels: (set) => resolveModelFiles((set ?? "small") as ModelSet) });
