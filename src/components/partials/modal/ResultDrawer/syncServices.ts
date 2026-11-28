/** 同期で送るサービス */
export type ServiceId = "bpim2" | "beat-seeker";

/** 同期のメニューと、ボタンの横のアイコンに出す、サービス 1 つ分の状態 */
export interface SyncService {
  id: ServiceId;
  label: string;
  /** public/icons の画像（そのサービスの favicon） */
  icon: string;
  /** 押したときに送る（送れて、メニューで外してもいない） */
  on: boolean;
  /** 送れない理由。送れるなら null（アイコンを淡くし、メニューに理由を出す） */
  blocked: string | null;
}

export const SERVICE_ICONS: Record<ServiceId, { label: string; icon: string }> = {
  bpim2: { label: "BPIM2", icon: "/icons/bpim2.svg" },
  "beat-seeker": { label: "beat-seeker", icon: "/icons/beat-seeker.svg" },
};
