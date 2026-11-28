import type { ChartRef } from "@/lib/domain/types";
import { bpim2Get } from "./request";
import { resolveSongRoute, songPaths } from "./route";

/** ランキングの 1 行 */
export interface RankRow {
  userId: string;
  userName: string;
  profileImage: string | null;
  exScore: number;
  bpi: number | null;
  isSelf: boolean;
  /** 同点は同順位 */
  rank: number;
}

export type RawRow = { userId: string; userName?: string | null; profileImage?: string | null; exScore: number | null; bpi?: number | null };

export interface SelfInfo {
  userId: string;
  userName: string;
  profileImage: string | null;
}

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

export interface RankingData {
  rows: RawRow[];
  /** 全体の人数（グローバルのみ） */
  totalCount?: number;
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
