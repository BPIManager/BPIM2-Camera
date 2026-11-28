import type { ChartRef } from "@/types/domain";
import { bpim2Get } from "./request";
import { resolveSongRoute, songPaths } from "./route";

import type { RankRow, RawRow, SelfInfo, RankingData } from "@/types/bpi";
/**
 * 他のプレイヤーの行に、今回のスコアでの自分を入れて順位を付ける。
 * サーバーに保存済みの自分の行は、今回のスコアで置き換える（保存前でも、いまのスコアでの順位が見える）。
 */
export function rankWithSelf(rows: readonly RawRow[], self: SelfInfo, exScore: number, bpi: number | null): RankRow[] {
  const others = rows.filter((r) => r.userId !== self.userId && r.exScore !== null);
  const all = [
    ...others.map((r) => ({
      userId: r.userId,
      userName: r.userName ?? "",
      profileImage: r.profileImage ?? null,
      exScore: r.exScore as number,
      bpi: r.bpi ?? null,
      isSelf: false,
    })),
    { ...self, exScore, bpi, isSelf: true },
  ].sort((a, b) => b.exScore - a.exScore || Number(b.isSelf) - Number(a.isSelf));
  return all.map((r) => ({ ...r, rank: 1 + all.filter((o) => o.exScore > r.exScore).length }));
}

export async function fetchRivalRanking(userId: string, chart: ChartRef, version: string): Promise<RankingData | null> {
  const route = await resolveSongRoute(chart);
  if (!route) return null;
  const body = await bpim2Get<{ rivals?: RawRow[] }>(songPaths(route, userId, version).rivals);
  return body ? { rows: body.rivals ?? [] } : null;
}

export async function fetchGlobalRanking(userId: string, chart: ChartRef, version: string): Promise<RankingData | null> {
  const route = await resolveSongRoute(chart);
  if (!route) return null;
  const body = await bpim2Get<{ rankings?: RawRow[]; totalCount?: number }>(songPaths(route, userId, version).global);
  return body ? { rows: body.rankings ?? [], totalCount: body.totalCount } : null;
}
