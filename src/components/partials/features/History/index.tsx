import { useEffect, useState } from "react";
import type { ResultRecord } from "@/lib/domain/types";
import { deleteResult, listResults } from "@/lib/storage/history";
import HistoryViewUi from "./ui";

/** 分析（レーダー別の傾向）と、記録の一覧。タブを開くたびに、端末の記録を読み直す */
export default function HistoryView({ active }: { active: boolean }) {
  const [records, setRecords] = useState<ResultRecord[]>([]);

  useEffect(() => {
    if (active) void listResults().then(setRecords);
  }, [active]);

  return (
    <HistoryViewUi
      records={records}
      onDelete={(id) => {
        void deleteResult(id).then(() => setRecords((prev) => prev.filter((x) => x.id !== id)));
      }}
    />
  );
}
