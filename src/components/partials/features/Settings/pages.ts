import { BarChart3, Camera, Cpu, Link2, type LucideIcon } from "lucide-react";
import type { Settings } from "@/lib/storage/settings";

export type PageKey = "account" | "bpim2" | "beatSeeker" | "camera" | "ocr" | "stats";

/** 各ページが受け取る、設定の値と更新 */
export interface PageProps {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export interface PageInfo {
  key: PageKey;
  title: string;
  hint: string;
  /** アイコン。連携先のページは、そのサービスの favicon（public/icons の画像のパス） */
  icon: LucideIcon | string;
  /** 親のページ（戻る先）。トップの一覧に出すページは null */
  parent: PageKey | null;
}

export const PAGES: readonly PageInfo[] = [
  { key: "account", title: "アカウント連携", hint: "BPIM2・beat-seeker・同期先", icon: Link2, parent: null },
  { key: "camera", title: "カメラ設定", hint: "撮影枠・プレーサイド・カメラ・自動撮影・保存と共有", icon: Camera, parent: null },
  { key: "ocr", title: "読み取り設定", hint: "読み取り方式・モデル管理", icon: Cpu, parent: null },
  { key: "stats", title: "統計データ", hint: "送信の同意・学習データ・端末ID", icon: BarChart3, parent: null },
  { key: "bpim2", title: "BPIM2", hint: "アカウントを連携", icon: "/icons/bpim2.svg", parent: "account" },
  { key: "beatSeeker", title: "beat-seeker", hint: "アカウントを連携", icon: "/icons/beat-seeker.svg", parent: "account" },
];
