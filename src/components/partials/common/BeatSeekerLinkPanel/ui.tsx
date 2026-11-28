import { useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import ConfirmDialog from "@/components/partials/modal/ConfirmDialog";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { looksLikeToken, normalizeToken, TOKEN_PREFIX, WRITE_SCOPE } from "@/lib/beatSeeker/client";
import type { BeatSeekerLink } from "@/lib/beatSeeker/token";
import HowToIssue from "./HowToIssue";

/** 連携中のアカウントを GET /me で確かめた結果。checking は確認中、stale は接続できず、前回確かめた内容を出している */
export type LiveStatus = { kind: "checking" } | { kind: "ok" } | { kind: "revoked" } | { kind: "stale"; message: string };

interface Props {
  /** 連携中のアカウント。未連携なら null */
  link: BeatSeekerLink | null;
  live: LiveStatus;
  /** 貼り付けたトークンを確かめている最中 */
  checking: boolean;
  error: string | null;
  onVerify: (token: string) => void;
  onClearError: () => void;
  onRefresh: () => void;
  /** 連携を解除する（端末に保存したトークンを削除する） */
  onUnlink: () => void;
}

const formatVerifiedAt = (at: number) => new Date(at).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** 連携中のアカウントの表示 */
function Linked({ link, live, onRefresh, onUnlink }: Pick<Props, "live" | "onRefresh" | "onUnlink"> & { link: BeatSeekerLink }) {
  const [confirmingUnlink, setConfirmingUnlink] = useState(false);
  const canWrite = link.me.scopes.includes(WRITE_SCOPE);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Check className="size-4 text-success" aria-hidden />
        beat-seeker と連携しています
      </p>
      <div className="flex flex-col gap-0.5">
        <p className="truncate text-sm font-medium">{link.me.displayName}</p>
        <p className="text-xs text-muted-foreground tabular-nums">IIDX ID {link.me.iidxId}</p>
      </div>
      {canWrite ? (
        <p className="text-xs text-muted-foreground">スコアの登録ができます</p>
      ) : (
        <p className="flex items-start gap-1.5 text-xs text-warning">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          読み取り専用のトークンです。変動幅の確認はできますが、スコアは登録できません。「スコア登録も許可」で発行し直してください
        </p>
      )}
      {live.kind === "checking" && <p className="text-xs text-muted-foreground">beat-seeker でアカウントの情報を確かめています…</p>}
      {live.kind === "stale" && (
        <p className="text-xs text-muted-foreground">
          {live.message}。前回確かめた内容（{formatVerifiedAt(link.verifiedAt)}）を表示しています
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" disabled={live.kind === "checking"} onClick={onRefresh}>
          {live.kind === "checking" ? "確認しています…" : "情報を更新"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setConfirmingUnlink(true)}>
          連携を解除
        </Button>
      </div>
      <ConfirmDialog
        open={confirmingUnlink}
        onClose={() => setConfirmingUnlink(false)}
        title="beat-seeker との連携を解除"
        description="この端末に保存したトークンを削除します。トークン自体を無効にするには、beat-seeker の「連携トークンを管理」で失効させてください。"
        confirmLabel="解除する"
        onConfirm={() => {
          setConfirmingUnlink(false);
          onUnlink();
        }}
      />
    </div>
  );
}

/** トークンの貼り付け欄。連携できたら画面ごと消えるので、入力した文字も残らない */
function TokenForm({ checking, error, onVerify, onClearError }: Pick<Props, "checking" | "error" | "onVerify" | "onClearError">) {
  const [text, setText] = useState("");
  const pasted = normalizeToken(text);
  const valid = looksLikeToken(pasted);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !checking) onVerify(pasted);
      }}
    >
      <label htmlFor="beat-seeker-token" className="text-sm text-muted-foreground">
        連携トークン
      </label>
      <Input
        id="beat-seeker-token"
        type="password"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={`${TOKEN_PREFIX}…`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onClearError();
        }}
      />
      {text !== "" && !valid && <p className="text-xs text-destructive">{TOKEN_PREFIX} で始まるトークンを貼り付けてください</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!valid || checking}>
        {checking ? "確認しています…" : "確認して保存"}
      </Button>
      {checking && <p className="text-xs text-muted-foreground">トークンを検証しています</p>}
    </form>
  );
}

/** beat-seeker との連携（トークンの入力・確認・解除）の表示 */
export default function BeatSeekerLinkPanelUi({ link, live, checking, error, onVerify, onClearError, onRefresh, onUnlink }: Props) {
  if (link && live.kind !== "revoked") return <Linked link={link} live={live} onRefresh={onRefresh} onUnlink={onUnlink} />;
  return (
    <div className="flex flex-col gap-3">
      {link && (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/50 p-3">
          <p role="alert" className="flex items-start gap-1.5 text-xs text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            保存しているトークン（{link.me.displayName}）は、失効したか期限が切れています。発行し直して、貼り付けてください
          </p>
          <Button variant="outline" size="sm" className="self-start" onClick={onUnlink}>
            保存しているトークンを削除
          </Button>
        </div>
      )}
      <HowToIssue />
      <TokenForm checking={checking} error={error} onVerify={onVerify} onClearError={onClearError} />
      <p className="text-xs text-muted-foreground">トークンはこの端末にだけ保存され、beat-seekerとの通信外で利用されることはありません。</p>
    </div>
  );
}
