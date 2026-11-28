import SyncTargetPicker from "@/components/partials/common/SyncTargetPicker";
import BeatSeekerLinkPanel from "@/components/partials/common/BeatSeekerLinkPanel";
import AccountSection from "./AccountSection";
import PageMenu from "./PageMenu";
import SettingBlock from "@/components/partials/common/SettingBlock";
import type { PageKey, PageProps } from "./pages";

/** アカウント連携：BPIM2・beat-seeker の各ページへの一覧と、両方に共通の同期先 */
export default function AccountPage({ settings, update, onOpen }: PageProps & { onOpen: (key: PageKey) => void }) {
  return (
    <>
      <PageMenu parent="account" onOpen={onOpen} />
      <SettingBlock label="既定のスコア保存先" hint="結果画面で同期するときに、スコアを保存するバージョンです。結果画面では、1 件ごとに変えられます。">
        <SyncTargetPicker value={settings.syncTarget} onChange={(syncTarget) => update({ syncTarget })} />
      </SettingBlock>
    </>
  );
}

/** アカウント連携 › BPIM2：アカウント */
export function Bpim2Page() {
  return <AccountSection />;
}

/** アカウント連携 › beat-seeker：連携トークン */
export function BeatSeekerPage() {
  return (
    <section className="flex flex-col gap-3 py-4">
      <p className="text-xs text-muted-foreground">beat-seekerと連携すると、読み取ったスコアで BEAT-PT・BEAT-TIER の変動確認ができ、beat-seeker にスコアを送信できます。</p>
      <BeatSeekerLinkPanel />
    </section>
  );
}
