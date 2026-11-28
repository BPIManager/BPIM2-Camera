import { useAuth } from "@/hooks/auth/useAuth";
import { useBpim2Profile } from "@/hooks/auth/useBpim2Profile";
import { LATEST_VERSION } from "@/lib/bpi/client";
import { signOutUser } from "@/lib/firebase/auth";
import { scoreLogUrl } from "@/lib/links";
import AccountSectionUi from "./ui";

/** BPIM2 アカウント。サインインの状態とプロフィールを取得して、画面に渡す */
export default function AccountSection() {
  const { user, ready } = useAuth();
  const { profile } = useBpim2Profile(user);
  if (!ready) return null;

  const account = user
    ? {
        name: profile?.userName ?? user.displayName ?? user.email ?? user.uid,
        profileImage: profile?.profileImage ?? null,
        scoreLogUrl: scoreLogUrl(user.uid, LATEST_VERSION),
      }
    : null;
  return <AccountSectionUi account={account} onSignOut={() => void signOutUser()} />;
}
