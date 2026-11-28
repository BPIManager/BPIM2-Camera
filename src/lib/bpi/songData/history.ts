import type { ChartRef } from "@/lib/domain/types";
import { LATEST_VERSION } from "../client";
import { bpim2Get } from "./request";
import { resolveSongRoute, songPaths } from "./route";

/** 自分のスコア履歴の 1 件 */
export interface HistoryEntry {
  exScore: number;
  bpi: number | null;
  lastPlayed: string | null;
  version: string | null;
  /** クリアランプ（"EX HARD CLEAR" など）。記録がなければ null */
  clearState: string | null;
  missCount: number | null;
  /** 使用オプション（"RANDOM" など）。未設定なら null */
  useOption: string | null;
}

interface RawScore {
  exScore: number | null;
  bpi: number | null;
  lastPlayed: string | null;
  version?: string | null;
  clearState?: string | null;
  missCount?: number | null;
  useOption?: string | null;
}

/** 履歴 API は IIDX バージョンごとのグループで返す。新しい順の 1 本のリストにする */
export function flattenHistory(groups: Record<string, RawScore[]>): HistoryEntry[] {
  return Object.entries(groups)
    .flatMap(([version, scores]) =>
      scores.flatMap((s) =>
        s.exScore === null
          ? []
          : [
              {
                exScore: s.exScore,
                bpi: s.bpi === null ? null : Number(s.bpi),
                lastPlayed: s.lastPlayed,
                version: s.version ?? version,
                clearState: s.clearState ?? null,
                missCount: s.missCount ?? null,
                useOption: s.useOption ?? null,
              },
            ],
      ),
    )
    .sort((a, b) => (b.lastPlayed ?? "").localeCompare(a.lastPlayed ?? ""));
}

export async function fetchHistory(userId: string, chart: ChartRef): Promise<HistoryEntry[] | null> {
  const route = await resolveSongRoute(chart);
  if (!route) return null;
  const groups = await bpim2Get<Record<string, RawScore[]>>(songPaths(route, userId, LATEST_VERSION).history);
  return groups ? flattenHistory(groups) : null;
}

/** 過去の自己ベスト（全バージョン）と、それを出したバージョン。同点が複数あれば、最初に出した（古い）ほう。記録がなければ null */
export function personalBestEntry(history: readonly HistoryEntry[] | null): { exScore: number; version: string | null } | null {
  if (!history || history.length === 0) return null;
  const top = Math.max(...history.map((h) => h.exScore));
  const first = history.filter((h) => h.exScore === top).at(-1)!;
  return { exScore: top, version: first.version };
}

/** 過去の自己ベスト（全バージョン）。記録がなければ null */
export function personalBest(history: readonly HistoryEntry[] | null): number | null {
  return personalBestEntry(history)?.exScore ?? null;
}

/** 履歴 1 件。同じバージョン内で 1 つ前（古い方）のスコアとの差を持つ */
export interface HistoryRecord extends HistoryEntry {
  scoreDiff: number | null;
}

export interface HistoryGroup {
  version: string;
  records: HistoryRecord[];
}

/** バージョン番号の大きい順（INF などの数字でないものは最後）。バージョン内は新しい順のまま */
export function groupHistoryByVersion(history: readonly HistoryEntry[]): HistoryGroup[] {
  const map = new Map<string, HistoryEntry[]>();
  for (const h of history) {
    const v = h.version ?? "unknown";
    map.set(v, [...(map.get(v) ?? []), h]);
  }
  const rank = (v: string) => (/^\d+$/.test(v) ? Number(v) : -1);
  return [...map.entries()]
    .sort(([a], [b]) => rank(b) - rank(a))
    .map(([version, records]) => ({
      version,
      records: records.map((r, i) => ({ ...r, scoreDiff: records[i + 1] ? r.exScore - records[i + 1].exScore : null })),
    }));
}
