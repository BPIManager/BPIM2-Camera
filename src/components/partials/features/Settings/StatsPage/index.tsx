import type { PageProps } from "../pages";
import StatsPageUi from "./ui";
import { useLearningData } from "./useLearningData";

/** 統計データ。端末に貯めた学習データの件数・書き出し・削除を受け持つ */
export default function StatsPage({ settings, update }: PageProps) {
  const data = useLearningData();
  return <StatsPageUi settings={settings} update={update} count={data.count} pending={data.pending} onExport={() => void data.exportZip()} onClear={data.clear} />;
}
