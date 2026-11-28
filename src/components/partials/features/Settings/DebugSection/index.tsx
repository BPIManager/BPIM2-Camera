import { useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { clearDebugRecords, getDebugRecords, subscribeDebug } from "@/lib/debug/ocrLog";
import DebugSectionUi from "./ui";

/** デバッグモードがオンのとき、OCR の読み取り結果（JSON）を確認する。新しい順に、直近 10 件 */
export default function DebugSection() {
  const records = useSyncExternalStore(subscribeDebug, getDebugRecords, getDebugRecords);
  const json = useMemo(() => JSON.stringify(records, null, 2), [records]);
  return (
    <DebugSectionUi
      count={records.length}
      json={json}
      onCopy={() => {
        void navigator.clipboard.writeText(json).then(
          () => toast.success("コピーしました"),
          () => toast.error("コピーできませんでした"),
        );
      }}
      onClear={clearDebugRecords}
    />
  );
}
