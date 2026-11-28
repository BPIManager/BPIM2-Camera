import { emailLinkErrorMessage } from "@/lib/firebase/email";

const AUTH_ERRORS: Record<string, string> = {
  "auth/account-exists-with-different-credential": "同じメールアドレスで、別の方法で登録済みです。BPIM2 で使っている方法でサインインしてください",
  "auth/unauthorized-domain": "このアプリの URL が、サインインの許可リストにありません",
  "auth/invalid-action-code": emailLinkErrorMessage("auth/invalid-action-code"),
  "auth/expired-action-code": emailLinkErrorMessage("auth/expired-action-code"),
  "auth/invalid-email": emailLinkErrorMessage("auth/invalid-email"),
};

/**
 * サインイン画面から戻ったときの authError を読み、アドレスから消す。
 * StrictMode は state の初期化関数を 2 回呼ぶ（2 回目は消した後で取れない）ので、読み込み時に 1 回だけ行う。
 */
export const initialAuthError: string | null = (() => {
  const url = new URL(location.href);
  const code = url.searchParams.get("authError");
  if (!code) return null;
  url.searchParams.delete("authError");
  history.replaceState(null, "", url);
  return `${AUTH_ERRORS[code] ?? "サインインできませんでした。もう一度お試しください"}（${code}）`;
})();
