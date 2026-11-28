import { currentIdToken } from "@/lib/firebase/auth";
import type { ChartRef } from "@/types/domain";
import { LATEST_VERSION } from "../client";
import { BPIM2_API_PROXY } from "../me";
import type { Envelope, SyncResult, SyncExtras, BpimPreview } from "@/types/bpi";

/**
 * 読み取ったスコアを BPIM2 に保存する（POST /users/{uid}/scores/manual）。曲の ID は allSongs のものなので songDomain は "allSongs" で渡す（☆11・☆12 の songs へはサーバーが対応づける）。
 * 使用オプションとミスカウントも送る（古い BPIM2 は知らない項目を無視する）。
 */
export async function syncScore(
  userId: string,
  chart: ChartRef,
  exScore: number,
  version: string = LATEST_VERSION,
  extras: SyncExtras = { useOption: null, missCount: null },
  fetchImpl: typeof fetch = fetch,
): Promise<SyncResult> {
  try {
    const token = await currentIdToken();
    if (!token) return { kind: "error", message: "サインインしていません" };
    const res = await fetchImpl(`${BPIM2_API_PROXY}/api/v2/users/${userId}/scores/manual`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ songId: chart.songId, songDomain: "allSongs", version, exScore, useOption: extras.useOption, missCount: extras.missCount }),
    });
    if (res.ok) return { kind: "saved" };
    const json = (await res.json().catch(() => null)) as { errorMessage?: string | null; message?: string } | null;
    const message = json?.errorMessage ?? json?.message ?? `HTTP ${res.status}`;
    return res.status === 400 && message.includes("上回って") ? { kind: "not-improved" } : { kind: "error", message };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : "通信できませんでした" };
  }
}

const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * 保存した場合の総合BPIの変動を取る（POST /users/{uid}/scores/manual に preview: true。保存しない）。
 * 曲・スコアを直すたびに呼ぶので、失敗は null にして画面は何も出さない
 */
export async function previewScore(
  userId: string,
  chart: ChartRef,
  exScore: number,
  version: string = LATEST_VERSION,
  extras: SyncExtras = { useOption: null, missCount: null },
  fetchImpl: typeof fetch = fetch,
): Promise<BpimPreview | null> {
  try {
    const token = await currentIdToken();
    if (!token) return null;
    const res = await fetchImpl(`${BPIM2_API_PROXY}/api/v2/users/${userId}/scores/manual`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ songId: chart.songId, songDomain: "allSongs", version, exScore, useOption: extras.useOption, missCount: extras.missCount, preview: true }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Envelope<{ improved?: unknown; totalBpi?: { before?: unknown; after?: unknown; delta?: unknown } | null }>;
    const body = json.error ? null : json.body;
    if (!body || typeof body.improved !== "boolean") return null;
    const t = body.totalBpi;
    return { improved: body.improved, totalBpi: t ? { before: numOrNull(t.before), after: numOrNull(t.after), delta: numOrNull(t.delta) } : null };
  } catch {
    return null;
  }
}
