import { useAuth } from "@/hooks/auth/useAuth";
import { useBpim2Profile } from "@/hooks/auth/useBpim2Profile";
import { useBeatSeekerLink } from "@/hooks/beatSeeker/useBeatSeekerLink";
import type { PageKey } from "../pages";
import PageMenuUi from "./ui";

/** 連携先のページの一覧に出す、いまの状態。サインイン・連携していれば、そのアカウント */
function useAccountHints(): Partial<Record<PageKey, string>> {
  const { user } = useAuth();
  const { profile } = useBpim2Profile(user);
  const beatSeeker = useBeatSeekerLink();
  const bpim2Name = user ? (profile?.userName ?? user.displayName ?? user.email ?? user.uid) : null;
  return {
    ...(bpim2Name ? { bpim2: `連携中：${bpim2Name}` } : {}),
    ...(beatSeeker ? { beatSeeker: `連携中：${beatSeeker.me.displayName}` } : {}),
  };
}

/** ページの一覧。連携中のアカウントを、ページの説明の代わりに出す */
export default function PageMenu({ parent, onOpen }: { parent: PageKey | null; onOpen: (key: PageKey) => void }) {
  return <PageMenuUi parent={parent} hints={useAccountHints()} onOpen={onOpen} />;
}
