import { promptInstall } from "@/lib/pwa/install";
import type { InstallMode } from "@/types/pwa";
import InstallDialogUi from "./ui";

interface Props {
  mode: InstallMode;
  /** 閉じる（「あとで」・インストール後・Esc・外側のタップ） */
  onClose: () => void;
}

/** アプリとして追加するための案内。インストールの操作を受け持つ */
export default function InstallDialog({ mode, onClose }: Props) {
  return (
    <InstallDialogUi
      mode={mode}
      onClose={onClose}
      onInstall={() => {
        void promptInstall().then(onClose);
      }}
    />
  );
}
