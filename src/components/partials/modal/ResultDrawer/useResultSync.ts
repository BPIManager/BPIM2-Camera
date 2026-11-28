import { useState } from "react";
import { toast } from "sonner";
import type { User } from "firebase/auth";
import { useBeatSeekerLink } from "@/hooks/beatSeeker/useBeatSeekerLink";
import { revertErrorMessage, useBeatSeekerSync } from "@/hooks/beatSeeker/useBeatSeekerSync";
import type { BeatSeekerSyncStatus } from "@/types/beatSeeker";
import { useBpimSync } from "@/hooks/bpi/useBpimSync";
import { WRITE_SCOPE } from "@/lib/beatSeeker/client";
import { syncTargetLabel, syncVersionOf } from "@/lib/bpi/syncTarget";
import type { SyncTarget } from "@/types/bpi";
import type { ResultRecord } from "@/types/domain";
import { beatSeekerBlockedReason, beatSeekerPlay, type BeatSeekerPreviewState } from "./BeatSeekerPreview";
import { SERVICE_ICONS, type ServiceId, type SyncService } from "./syncServices";

interface Args {
  user: User | null;
  record: ResultRecord | null;
  syncTarget: SyncTarget;
  beatSeekerPreview: BeatSeekerPreviewState;
}

/** BPIM2・beat-seeker への同期。常に手動（押したときだけ送る）で、送れるサービスすべてに同時に送る */
export function useResultSync({ user, record, syncTarget, beatSeekerPreview }: Args) {
  const bpim = useBpimSync(
    user?.uid ?? null,
    record?.chart ?? null,
    record?.exScore ?? null,
    syncVersionOf(syncTarget),
    // ミスカウントが分からなければ、BPIM2 は最新の記録の値を引き継ぐ
    { useOption: record?.useOption ?? null, missCount: record?.missCount ?? null },
  );

  const [openedAt] = useState(() => Date.now());
  const link = useBeatSeekerLink();
  const canWrite = link?.me.scopes.includes(WRITE_SCOPE) === true;
  // 登録は、変動（プレビュー）を確かめて、見たあとだけ。確かめられないときは送らない
  const blocked = !link
    ? null
    : (beatSeekerBlockedReason(record, syncTarget, canWrite) ??
      (beatSeekerPreview.kind === "loading"
        ? "変動を確かめています。少し待ってください"
        : beatSeekerPreview.kind === "failed"
          ? "変動を確かめられなかったため、登録できません（beat-seeker のタブを見てください）"
          : null));
  const beatSeeker = useBeatSeekerSync(link && canWrite ? link.token : null, beatSeekerPlay(record, syncTarget), openedAt);

  const [skipped, setSkipped] = useState<Record<ServiceId, boolean>>({ bpim2: false, "beat-seeker": false });
  const services: SyncService[] = [
    { id: "bpim2", ...SERVICE_ICONS.bpim2, on: !skipped.bpim2 && bpim.canSync, blocked: user ? null : "サインインすると使えます" },
    ...(link ? [{ id: "beat-seeker" as const, ...SERVICE_ICONS["beat-seeker"], on: !skipped["beat-seeker"] && blocked === null && beatSeeker.canRegister, blocked }] : []),
  ];
  const active = services.filter((s) => s.on);
  const bpimDone = bpim.status.kind === "saved" || bpim.status.kind === "not-improved";
  const beatSeekerDone = beatSeeker.status.kind === "saved";
  const syncing = bpim.status.kind === "syncing" || beatSeeker.status.kind === "syncing" || beatSeeker.status.kind === "reverting";

  const revertBeatSeeker = async (submissionId: number) => {
    const r = await beatSeeker.revert(submissionId);
    if (!r) return;
    if (r.kind === "ok") toast("beat-seeker の登録を取り消しました");
    else toast.error("取り消せませんでした", { description: revertErrorMessage(r) });
  };
  const announceBeatSeeker = (status: BeatSeekerSyncStatus | null) => {
    if (status?.kind === "error") toast.error("beat-seeker に登録できませんでした", { description: status.message });
    else if (status?.kind === "saved" && !status.updated)
      toast("beat-seeker の記録は変わりませんでした", { description: status.duplicate ? "すでに登録済みです" : "登録済みの記録のほうが良い（または同じ）ため、何も書き換えていません" });
    else if (status?.kind === "saved")
      toast("beat-seeker に登録しました", { description: "間違えたときは、取り消せます", duration: 12_000, action: { label: "取り消す", onClick: () => void revertBeatSeeker(status.submissionId) } });
  };

  /** 送れるサービスすべてに同時に送る（すでに送ったものには送らない） */
  const run = async () => {
    const jobs: Promise<unknown>[] = [];
    if (services.find((s) => s.id === "bpim2")?.on && !bpimDone)
      jobs.push(
        bpim.sync().then((result) => {
          // BPIM2 は自己ベストの更新だけを保存するので、更新がなかったときは理由を知らせる
          if (result?.kind === "not-improved") toast("自己ベスト未更新", { description: `BPIM2 に保存済みの${syncTargetLabel(syncTarget)}の記録を上回っていないため、保存されませんでした` });
        }),
      );
    if (services.find((s) => s.id === "beat-seeker")?.on && !beatSeekerDone) jobs.push(beatSeeker.register().then(announceBeatSeeker));
    await Promise.all(jobs);
  };

  // 登録して記録を書き換え、まだ取り消していないときだけ、取り消せる
  const saved = beatSeeker.status.kind === "saved" && beatSeeker.status.updated ? beatSeeker.status : null;
  return {
    bpimStatus: bpim.status,
    retryBpim: () => void bpim.sync(),
    services,
    toggleService: (id: ServiceId) => setSkipped((k) => ({ ...k, [id]: !k[id] })),
    syncing,
    allDone: active.length > 0 && active.every((s) => (s.id === "bpim2" ? bpimDone : beatSeekerDone)),
    canRun: active.length > 0,
    title: active.length > 0 ? `送り先: ${active.map((s) => s.label).join("・")}（BPIM2 の保存先: ${syncTargetLabel(syncTarget)}）` : "送れるサービスがありません（BPIM2 にサインインするか、beat-seeker と連携してください）",
    run: () => void run(),
    revert: saved ? () => void revertBeatSeeker(saved.submissionId) : null,
  };
}

export type ResultSync = ReturnType<typeof useResultSync>;
