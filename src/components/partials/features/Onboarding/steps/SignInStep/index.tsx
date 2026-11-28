import { useAuth } from "@/hooks/auth/useAuth";
import { useBpim2Profile } from "@/hooks/auth/useBpim2Profile";
import { signOutUser } from "@/lib/firebase/auth";
import { initialAuthError } from "../../authError";
import SignInStepUi from "./ui";

/** ② BPIM2 アカウントでのサインイン（スキップ可）。BPIM2 本体と同じ Firebase のアカウントを使う */
export default function SignInStep({ onNext }: { onNext: () => void }) {
  const { user, ready } = useAuth();
  const { profile } = useBpim2Profile(user);
  const account = user ? { name: profile?.userName ?? user.displayName ?? user.email ?? user.uid, profileImage: profile?.profileImage ?? null } : null;
  return <SignInStepUi ready={ready} account={account} error={initialAuthError} onSignOut={() => void signOutUser()} onNext={onNext} />;
}
