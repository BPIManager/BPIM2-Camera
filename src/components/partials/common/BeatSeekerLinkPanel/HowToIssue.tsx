import { ExternalLink } from "lucide-react";
import { BEAT_SEEKER_URL, TOKEN_PREFIX } from "@/lib/beatSeeker/client";

/** トークンの発行のしかた（beat-seeker の画面での操作） */
export default function HowToIssue() {
  return (
    <ol className="flex list-decimal flex-col gap-1 pl-5 text-xs leading-relaxed text-muted-foreground">
      <li>
        <a href={BEAT_SEEKER_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2">
          beat-seeker
          <ExternalLink className="size-3" aria-hidden />
        </a>
        にログインする
      </li>
      <li>プロフィール →「外部連携トークン」→「連携トークンを管理」</li>
      <li>用途で「スコア登録も許可」を選び、有効期限を選んで発行する</li>
      <li>表示されたトークン（{TOKEN_PREFIX} で始まる文字列）をコピーして、下に貼り付ける</li>
    </ol>
  );
}
