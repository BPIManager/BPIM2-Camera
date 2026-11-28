import type { ClearType, Difficulty } from "@/types/domain";

/** トークンの持ち主と権限（GET /me） */
export interface BeatSeekerMe {
  iidxId: string;
  displayName: string;
  scopes: string[];
}

export type MeResult =
  | { kind: "ok"; me: BeatSeekerMe }
  /** トークンが無い・無効・失効・期限切れ */
  | { kind: "invalid" }
  | { kind: "error"; message: string };

/** beat-seeker に送る、1 プレー分の内容（preview・登録で共通） */
export interface BeatSeekerPlay {
  /** 公式 CSV の曲名表記と完全一致する曲名 */
  title: string;
  difficulty: Difficulty;
  exScore: number;
  /** PGREAT・GREAT は両方送るか、両方送らない。EX と合わないと 400 になるので、合うときだけ渡す */
  judge: { pgreat: number; great: number } | null;
  clearType: ClearType;
  missCount: number | null;
}

/** 数値の変動（登録前・登録後・差分） */
interface Change {
  before: number | null;
  after: number | null;
}

/** BEAT-PT・Rate-Tier の変動。chart はこの譜面単体（対象外の譜面は null）、total は上位譜面の合計、tier はティア名 */
export interface PtChange {
  chart: Change | null;
  total: Change & { delta: number | null };
  tier: { before: string | null; after: string | null };
}

/** 登録した場合の結果と変動幅（POST /scores/preview）。何も保存されない */
export interface BeatSeekerPreview {
  chart: { title: string; level: number; unofficialLevel: string | null };
  /** 項目ごとに、記録が伸びるか */
  improved: { exScore: boolean; clearType: boolean; missCount: boolean };
  /** 登録すると記録が書き換わるか */
  willUpdate: boolean;
  beatPt: PtChange;
  ratePt: PtChange;
}

export type PreviewResult =
  | { kind: "ok"; preview: BeatSeekerPreview }
  /** トークンが無効（401） */
  | { kind: "invalid" }
  /** 回数制限（429） */
  | { kind: "rate-limited" }
  /** 送った内容を受け付けない（400・404）。code は beat-seeker のエラーコード（CHART_NOT_FOUND など）、message は表示してよい日本語 */
  | { kind: "rejected"; code: string; message: string }
  | { kind: "error"; message: string };

/** 登録の結果（POST /scores）。updated が false なら、どの記録も伸びず、何も書き換えていない */
export type RegisterResult =
  | { kind: "ok"; submissionId: number; updated: boolean; duplicate: boolean }
  /** トークンが無効（401） */
  | { kind: "invalid" }
  /** 登録の権限がない（403。「読み取りのみ」で発行したトークン） */
  | { kind: "forbidden" }
  | { kind: "rate-limited" }
  /** 送った内容を受け付けない（400・404）。message は表示してよい日本語 */
  | { kind: "rejected"; code: string; message: string }
  | { kind: "error"; message: string };

/** 取り消しの結果（DELETE /scores/submissions/{id}） */
export type RevertResult =
  | { kind: "ok" }
  /** あとから別の登録や取り込みで記録が変わっていて、取り消せない（409 CHANGED_SINCE）／すでに取り消し済み（409 ALREADY_REVERTED） */
  | { kind: "conflict"; code: string; message: string }
  | { kind: "invalid" }
  | { kind: "forbidden" }
  | { kind: "error"; message: string };

/** ティア 1 つ。steps は段（I〜V）の下限ポイント。段のないティア（Beginner・Legend）は空 */
export interface TierDef {
  name: string;
  /** このティアの下限 */
  floor: number;
  steps: readonly number[];
}

export interface TierTable {
  /** BEAT-TIER は beat、Rate-Tier は rate */
  id: "beat" | "rate";
  label: string;
  /** 下限の低い順 */
  tiers: readonly TierDef[];
}

/** ポイントの位置 */
export interface TierPosition {
  tierIndex: number;
  tier: TierDef;
  /** 段（1〜5）。段のないティアは null */
  step: number | null;
  /** 「Master II」のような表記 */
  label: string;
  /** このティアの範囲（上限は、次のティアの下限。最上位は null） */
  bandFloor: number;
  bandCeil: number | null;
  /** 次の段（最後の段なら、次のティア）と、そこまでの残り。最上位は null */
  next: { label: string; at: number } | null;
  remaining: number | null;
}

/** 端末に保存した beat-seeker の連携。トークンと、確かめたときの持ち主・権限 */
export interface BeatSeekerLink {
  token: string;
  me: BeatSeekerMe;
  /** 保存した（確かめた）時刻（ms） */
  verifiedAt: number;
}

/** beat-seeker への登録の状況 */
export type BeatSeekerSyncStatus =
  | { kind: "idle" }
  | { kind: "syncing" }
  /** 登録した。updated が false なら、どの記録も伸びず、何も書き換えていない。duplicate は、前回の登録の再送だった */
  | { kind: "saved"; submissionId: number; updated: boolean; duplicate: boolean }
  | { kind: "reverting"; submissionId: number }
  | { kind: "reverted" }
  | { kind: "error"; message: string };
