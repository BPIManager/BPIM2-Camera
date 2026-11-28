import { useEffect, useRef, useState } from "react";
import { hasWebGpu } from "@/lib/recognition/paddle/webgpu";
import { planBenchmarkDownloads, prefetch } from "@/lib/recognition/prefetch";
import type { PrefetchItem } from "@/types/recognition";

/** 取得の段階。checking: 何を取得するか調べている / consent: 同意を待っている / downloading: 取得中 / ready: 取得済み（ベンチマークへ） */
export type DownloadPhase =
  | { kind: "checking" }
  | { kind: "consent"; items: PrefetchItem[] }
  | { kind: "downloading"; loaded: number; total: number }
  | { kind: "ready" }
  | { kind: "error"; message: string; items: PrefetchItem[] };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * 読み取りのモデルとランタイムの取得。開いたら取得が要るものを調べ、すべて取得済みなら ready にして onReady を呼ぶ。
 * 取得が要るときは、大きさを示して同意を待ち、download で取得する。画面を離れたら中止する
 */
export function useModelDownload(onReady: () => void) {
  const [phase, setPhase] = useState<DownloadPhase>({ kind: "checking" });
  const abortRef = useRef<AbortController | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const items = await planBenchmarkDownloads(await hasWebGpu());
        if (!alive) return;
        if (items.every((it) => it.cached)) {
          setPhase({ kind: "ready" });
          onReadyRef.current();
        } else setPhase({ kind: "consent", items });
      } catch (e) {
        if (alive) setPhase({ kind: "error", message: messageOf(e), items: [] });
      }
    })();
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, []);

  const download = async (items: PrefetchItem[]) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase({ kind: "downloading", loaded: 0, total: items.reduce((a, it) => a + it.bytes, 0) });
    try {
      await prefetch(items, (loaded, total) => setPhase({ kind: "downloading", loaded, total }), controller.signal);
      setPhase({ kind: "ready" });
      onReadyRef.current();
    } catch (e) {
      if (controller.signal.aborted) return;
      setPhase({ kind: "error", message: messageOf(e), items });
    }
  };

  return { phase, download: (items: PrefetchItem[]) => void download(items), abort: () => abortRef.current?.abort() };
}
