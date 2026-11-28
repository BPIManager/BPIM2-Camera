import { Check } from "lucide-react";
import SignInButtons from "@/components/partials/common/SignInButtons";
import Avatar from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import StepFrame, { SkipLink } from "../StepFrame";

interface Props {
  /** サインインの状態を確かめ終えたか */
  ready: boolean;
  /** サインイン中のアカウント。未サインインなら null */
  account: { name: string; profileImage: string | null } | null;
  /** サインイン画面から戻ったときのエラー */
  error: string | null;
  onSignOut: () => void;
  onNext: () => void;
}

/** ② BPIM2 アカウントでのサインイン（スキップ可） */
export default function SignInStepUi({ ready, account, error, onSignOut, onNext }: Props) {
  return (
    <StepFrame
      title="BPIM2 にサインイン"
      lead="サインインすると、ライバルの順位が見られ、読み取ったスコアを BPIM2 へワンタップで同期できます。サインインしなくても撮影・読み取りは使えます。"
      actions={
        account ? (
          <Button size="lg" onClick={onNext}>
            次へ
          </Button>
        ) : null
      }
    >
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!ready ? null : account ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Check className="size-4 text-success" />
            サインインしました
          </p>
          <div className="flex items-center gap-3">
            <Avatar src={account.profileImage} name={account.name} />
            <p className="truncate text-sm font-medium">{account.name}</p>
          </div>
          <Button variant="ghost" size="sm" className="self-start" onClick={onSignOut}>
            サインアウト
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <SignInButtons />
          <SkipLink onClick={onNext}>サインインせずに進む</SkipLink>
        </div>
      )}
    </StepFrame>
  );
}
