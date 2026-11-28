import { useState } from "react";
import { ExternalLink } from "lucide-react";
import SignInButtons from "@/components/partials/common/SignInButtons";
import ConfirmDialog from "@/components/partials/modal/ConfirmDialog";
import Avatar from "@/components/ui/avatar";
import Button from "@/components/ui/button";

export interface AccountView {
  /** 表示名（ユーザー名） */
  name: string;
  profileImage: string | null;
  scoreLogUrl: string;
}

interface Props {
  /** サインイン中のアカウント。未サインインなら null */
  account: AccountView | null;
  onSignOut: () => void;
}

/** BPIM2 アカウント。サインイン中はユーザー名・アイコン・スコアログへのリンク・ログアウト、未サインインならサインインを出す */
export default function AccountSectionUi({ account, onSignOut }: Props) {
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  if (!account) {
    return (
      <section className="flex flex-col gap-3 border-b border-border py-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-medium">BPIM2 アカウント</h2>
          <p className="text-xs text-muted-foreground">サインインすると、ライバルの順位が見られ、スコアが BPIM2 へ自動で保存されます</p>
        </div>
        <SignInButtons compact />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 border-b border-border py-4">
      <div className="flex items-center gap-3">
        <Avatar src={account.profileImage} name={account.name} className="size-12 text-base" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="text-xs text-muted-foreground">BPIM2 にサインイン中</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href={account.scoreLogUrl} target="_blank" rel="noreferrer">
            スコアログを開く
            <ExternalLink />
          </a>
        </Button>
        <Button variant="outline" size="sm" onClick={() => setConfirmingSignOut(true)}>
          ログアウト
        </Button>
      </div>
      <ConfirmDialog
        open={confirmingSignOut}
        onClose={() => setConfirmingSignOut(false)}
        title="ログアウト"
        description="BPIM2 からログアウトします。端末内の履歴は消えません。"
        confirmLabel="ログアウト"
        onConfirm={() => {
          setConfirmingSignOut(false);
          onSignOut();
        }}
      />
    </section>
  );
}
