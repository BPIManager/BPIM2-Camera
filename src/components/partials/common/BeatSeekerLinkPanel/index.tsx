import { useEffect, useState } from "react";
import { useBeatSeekerLink } from "@/hooks/beatSeeker/useBeatSeekerLink";
import { fetchMe } from "@/lib/beatSeeker/client";
import { clearBeatSeekerLink, saveBeatSeekerLink } from "@/lib/beatSeeker/token";
import BeatSeekerLinkPanelUi, { type LiveStatus } from "./ui";

/**
 * beat-seeker との連携（トークンの入力・確認・解除）。貼り付けたトークンを GET /me で確かめて端末（IndexedDB）に保存し、端末の外には送らない。
 * 連携中は、開くたびに GET /me で取り直し、表示名・権限の変更や beat-seeker 側での失効を反映する。
 */
export default function BeatSeekerLinkPanel() {
  const link = useBeatSeekerLink();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveStatus>({ kind: "checking" });
  const [refresh, setRefresh] = useState(0);

  // 連携中なら、アカウントの情報を取り直す。変わっていれば保存し直す
  const token = link?.token ?? null;
  useEffect(() => {
    if (!token) return;
    let alive = true;
    setLive({ kind: "checking" });
    void fetchMe(token).then(async (r) => {
      if (!alive) return;
      if (r.kind === "ok") {
        await saveBeatSeekerLink({ token, me: r.me, verifiedAt: Date.now() });
        if (alive) setLive({ kind: "ok" });
      } else if (r.kind === "invalid") setLive({ kind: "revoked" });
      else setLive({ kind: "stale", message: r.message });
    });
    return () => {
      alive = false;
    };
  }, [token, refresh]);

  /** 貼り付けたトークンを確かめ、正しければ保存する */
  const verify = async (pasted: string) => {
    setChecking(true);
    setError(null);
    const r = await fetchMe(pasted);
    setChecking(false);
    if (r.kind === "invalid") {
      setError("トークンが無効です（失効・期限切れを含みます）。beat-seeker で発行し直してください");
      return;
    }
    if (r.kind === "error") {
      setError(r.message);
      return;
    }
    await saveBeatSeekerLink({ token: pasted, me: r.me, verifiedAt: Date.now() });
  };

  // 読み込み中は何も出さない
  if (link === undefined) return null;
  return (
    <BeatSeekerLinkPanelUi
      link={link}
      live={live}
      checking={checking}
      error={error}
      onVerify={(pasted) => void verify(pasted)}
      onClearError={() => setError(null)}
      onRefresh={() => setRefresh((n) => n + 1)}
      onUnlink={() => {
        setError(null);
        void clearBeatSeekerLink();
      }}
    />
  );
}
