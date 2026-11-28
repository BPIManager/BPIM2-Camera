import type { ChartRef } from "@/lib/domain/types";
import { LATEST_VERSION } from "../client";
import { BPIM2_API_PROXY } from "../me";
import type { Envelope } from "./request";

/**
 * 曲の ID は 2 系統ある。allSongs（Camera の曲マスタ。☆10 以下のスコアは all-scores 系の API に入っている）と、
 * songs（☆11・☆12 の BPI 対象。scores 系の API に入っていて、ID は allSongs とは別）。
 */
export type SongRoute = { kind: "all"; songId: number } | { kind: "bpi"; songId: number };

interface SongSearchRow {
  songId: number;
  title: string;
  difficulty: string;
  difficultyLevel: number;
  notes: number;
}

/** 曲検索の結果から、読み取った譜面に当たる行を選ぶ。曲名と難易度が一致するもの。表記ゆれで曲名が合わなければ、難易度とノーツ数が一致する 1 件だけなら採る */
export function pickBpiSong(rows: readonly SongSearchRow[], chart: ChartRef): SongSearchRow | null {
  const sameDifficulty = rows.filter((r) => r.difficulty === chart.difficulty && r.difficultyLevel === chart.level);
  const exact = sameDifficulty.find((r) => r.title === chart.title);
  if (exact) return exact;
  const byNotes = sameDifficulty.filter((r) => r.notes === chart.notes);
  return byNotes.length === 1 ? byNotes[0] : null;
}

const routeCache = new Map<string, Promise<SongRoute | null>>();

/** どの API 系統で引くかを決める。☆11・☆12 は songs の ID を曲検索で引く（見つからなければ null） */
export function resolveSongRoute(chart: ChartRef, fetchImpl: typeof fetch = fetch): Promise<SongRoute | null> {
  if (chart.level < 11) return Promise.resolve({ kind: "all", songId: chart.songId });
  const key = `${chart.title}\u0000${chart.difficulty}\u0000${chart.level}\u0000${chart.notes}`;
  let hit = routeCache.get(key);
  if (!hit) {
    hit = (async () => {
      try {
        const q = new URLSearchParams({ title: chart.title, difficultyLevel: String(chart.level), version: LATEST_VERSION });
        const res = await fetchImpl(`${BPIM2_API_PROXY}/api/v2/songs/search?${q}`);
        if (!res.ok) return null;
        const json = (await res.json()) as Envelope<SongSearchRow[]>;
        const row = json.body ? pickBpiSong(json.body, chart) : null;
        return row ? ({ kind: "bpi", songId: row.songId } as const) : null;
      } catch {
        return null;
      }
    })();
    // 失敗（null）は覚えず、次回やり直せるようにする
    void hit.then((r) => r === null && routeCache.delete(key));
    routeCache.set(key, hit);
  }
  return hit;
}

/** 各 API のパス。系統（all-scores / scores）で違う */
export function songPaths(route: SongRoute, userId: string, version: string) {
  const id = route.songId;
  const u = `/api/v2/users/${userId}`;
  return route.kind === "all"
    ? {
        history: `${u}/all-scores/${id}/history`,
        rivals: `${u}/all-scores/${id}/rivals?version=${version}`,
        global: `${u}/all-scores/${id}/ranking?version=${version}`,
      }
    : {
        history: `${u}/scores/${id}/history`,
        rivals: `${u}/rivals/following/scores/${id}?version=${version}`,
        global: `${u}/ranking/song/${id}?version=${version}`,
      };
}
