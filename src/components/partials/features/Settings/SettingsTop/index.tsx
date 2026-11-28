import { clearHistory } from "@/lib/storage/history";
import type { PageKey, PageProps } from "../pages";
import SettingsTopUi from "./ui";

interface Props extends PageProps {
  onOpen: (key: PageKey) => void;
  installable: boolean;
  onOpenInstall: () => void;
}

/** 設定のトップ。履歴の削除を受け持つ */
export default function SettingsTop(props: Props) {
  return <SettingsTopUi {...props} onClearHistory={() => void clearHistory()} />;
}
