/// <reference lib="webworker" />
import runtime from "virtual:ort-runtime-cpu";
import { startOcrWorker } from "@bpim/ocr/worker";
import { resolveModelFiles } from "../assets";
import { loadAsset } from "../assetStore";
import type { ModelSet } from "@/types/recognition";

/** CPU で読む Worker。onnxruntime-web は CPU だけの版（vite.config の ortFlavor が出し分ける） */
// ランタイムとモデルは、アプリのキャッシュから読み、なければ取得する（自前のモデルがなければ外部から）
startOcrWorker({ runtime, loadAsset: (url, onProgress) => loadAsset(url, onProgress), resolveModels: (set) => resolveModelFiles((set ?? "small") as ModelSet) });
