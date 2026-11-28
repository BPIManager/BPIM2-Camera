/**
 * アプリとして追加する方法は端末で違う。installed: すでにアプリとして開いている / native: Chrome 系（ブラウザのインストール画面を開ける）/ ios: Safari（共有メニューから追加）。
 * manual: それ以外（ブラウザのメニューから追加してもらう。自動の案内は出さない）。
 */
export type InstallMode = "installed" | "native" | "ios" | "manual";
