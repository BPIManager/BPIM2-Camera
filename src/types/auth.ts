/** email は、signin.html でメールアドレスを入力して、サインイン用のリンクを送ってもらう */
export type SignInProvider = "google" | "twitter" | "line" | "email";

export type MagicLinkResult = { ok: true } | { ok: false; message: string };
