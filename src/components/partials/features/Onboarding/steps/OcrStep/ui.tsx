import { Download, Gauge } from "lucide-react";
import BenchmarkStatus from "@/components/partials/common/BenchmarkStatus";
import OcrBackendPicker from "@/components/partials/common/OcrBackendPicker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Button from "@/components/ui/button";
import type { BenchmarkState } from "@/hooks/recognition/useOcrBenchmark";
import { formatBytes } from "@/lib/recognition/downloads";
import type { OcrBenchmarkResult } from "@/lib/recognition/benchmark";
import type { OcrBackend } from "@/lib/recognition/ocrSetup";
import type { PrefetchItem } from "@/lib/recognition/prefetch";
import StepFrame from "../StepFrame";
import type { DownloadPhase } from "./useModelDownload";

interface Props {
  phase: DownloadPhase;
  onDownload: (items: PrefetchItem[]) => void;
  /** 取得を中止して次へ進む */
  onSkipDownload: () => void;
  benchmarkState: BenchmarkState;
  /** 測り終えた結果。なければ null */
  benchmark: OcrBenchmarkResult | null;
  backend: OcrBackend | null;
  onBackendChange: (backend: OcrBackend) => void;
  onRunBenchmark: () => void;
  /** 測るのを中止して次へ進む */
  onSkipBenchmark: () => void;
  onNext: () => void;
}

const percent = (loaded: number, total: number) => (total > 0 ? Math.round((loaded / total) * 100) : 0);

function Consent({ items }: { items: PrefetchItem[] }) {
  const total = items.reduce((a, it) => a + it.bytes, 0);
  return (
    <Alert variant="info">
      <Download />
      <AlertTitle>読み取りに使うモデルを取得します（約 {formatBytes(total)}）</AlertTitle>
      <AlertDescription>
        <ul className="flex flex-col gap-0.5 text-sm">
          {items
            .filter((it) => !it.cached)
            .map((it) => (
              <li key={it.label} className="flex justify-between gap-4">
                <span>{it.label}</span>
                <span className="text-muted-foreground tabular-nums">{formatBytes(it.bytes)}</span>
              </li>
            ))}
        </ul>
        <p className="text-xs text-muted-foreground">取得したものは端末に保存し、次からは取得しません。モバイル回線では通信量にご注意ください（Wi-Fi をおすすめします）。</p>
      </AlertDescription>
    </Alert>
  );
}

function Downloading({ loaded, total }: { loaded: number; total: number }) {
  const value = percent(loaded, total);
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <p className="text-sm">モデルを取得しています</p>
      <div className="h-2 overflow-hidden rounded-full bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${value}%` }} />
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {formatBytes(loaded)} / {formatBytes(total)}（{value}%）
      </p>
    </div>
  );
}

/** 読み取りの準備。使うモデルの取得の同意・進み具合と、この端末で速い処理を選ぶベンチマークの結果 */
export default function OcrStepUi({ phase, onDownload, onSkipDownload, benchmarkState, benchmark, backend, onBackendChange, onRunBenchmark, onSkipBenchmark, onNext }: Props) {
  const running = benchmarkState.status === "running";
  const body = (
    <>
      {phase.kind === "checking" && <p className="text-sm text-muted-foreground">準備しています</p>}
      {phase.kind === "consent" && <Consent items={phase.items} />}
      {phase.kind === "downloading" && <Downloading loaded={phase.loaded} total={phase.total} />}
      {phase.kind === "error" && <p className="text-sm text-destructive">取得できませんでした: {phase.message}</p>}
      {phase.kind === "ready" && (
        <>
          <Alert variant="info">
            <Gauge />
            <AlertTitle>{running ? "測っています" : "結果"}</AlertTitle>
            <AlertDescription>{benchmarkState.status === "idle" ? <p className="text-sm text-muted-foreground">{benchmark ? "測り終えています" : "まだ測っていません"}</p> : <BenchmarkStatus state={benchmarkState} />}</AlertDescription>
          </Alert>
          {!running && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">あとから設定で変更・測り直しができます</p>
              <OcrBackendPicker value={backend} onChange={onBackendChange} benchmark={benchmark} />
            </div>
          )}
        </>
      )}
    </>
  );

  const actions = (
    <>
      {phase.kind === "consent" && (
        <>
          <Button size="lg" onClick={() => onDownload(phase.items)}>
            取得して測る
          </Button>
          <Button variant="ghost" onClick={onNext}>
            あとで（撮影するときに取得します）
          </Button>
        </>
      )}
      {phase.kind === "downloading" && (
        <Button variant="ghost" onClick={onSkipDownload}>
          中止して次へ（撮影するときに取得します）
        </Button>
      )}
      {phase.kind === "error" && (
        <>
          {phase.items.length > 0 && (
            <Button size="lg" variant="outline" onClick={() => onDownload(phase.items)}>
              もう一度取得する
            </Button>
          )}
          <Button variant="ghost" onClick={onNext}>
            次へ
          </Button>
        </>
      )}
      {phase.kind === "ready" && (
        <>
          {benchmarkState.status === "error" && (
            <Button size="lg" variant="outline" onClick={onRunBenchmark}>
              もう一度測る
            </Button>
          )}
          <Button size="lg" disabled={running} onClick={onNext}>
            次へ
          </Button>
          {running && (
            <Button variant="ghost" onClick={onSkipBenchmark}>
              スキップ（あとで設定から測れます）
            </Button>
          )}
        </>
      )}
    </>
  );

  return (
    <StepFrame title="読み取りの準備" lead="リザルトの読み取りに使うデータを端末に保存し、この端末でいちばん速く読める方法を自動で選びます。数十秒ほどかかります。" actions={actions}>
      {body}
    </StepFrame>
  );
}
