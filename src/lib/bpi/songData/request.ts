import { currentIdToken } from "@/lib/firebase/auth";
import { BPIM2_API_PROXY } from "../me";

export interface Envelope<T> {
  error: boolean;
  body: T | null;
}

/** 認証つき BPIM2 API（同一オリジンの中継経由）。未サインイン・失敗は null */
export async function bpim2Get<T>(path: string, fetchImpl: typeof fetch = fetch): Promise<T | null> {
  try {
    const token = await currentIdToken();
    if (!token) return null;
    const res = await fetchImpl(`${BPIM2_API_PROXY}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    const json = (await res.json()) as Envelope<T>;
    return json.error ? null : json.body;
  } catch {
    return null;
  }
}
