import { useEffect, useRef, useState } from "react";
import type { ResultRecord } from "@/lib/domain/types";
import { saveImage } from "@/lib/share/save";
import { saveResult } from "@/lib/storage/history";
import { confirmSample } from "@/lib/storage/samples";
import type { Settings } from "@/lib/storage/settings";
import { flushIfEnabled } from "@/lib/training/upload";
import type { Draft } from "@/lib/result/draft";

/** 結果の保存（履歴・学習サンプルの確定）と、画像の保存 */
export function useResultSave(draft: Draft, record: ResultRecord | null, settings: Settings, onClose: () => void) {
  const commit = async () => {
    if (!record) return;
    await saveResult(record, draft.image);
    // 読み取りが終わった時点で貯めた学習サンプルに、確認済みの値を正解ラベルとして足し、送り直す
    if (settings.statsConsent === true && draft.regions) {
      const label = {
        chart: record.chart,
        exScore: record.exScore,
        autoConfirmed: record.correctedFields.length === 0 && draft.resolution?.autoConfirm === true,
        correctedFields: record.correctedFields,
        useOption: record.useOption,
        missCount: record.missCount,
        fast: record.fast ?? null,
        slow: record.slow ?? null,
      };
      // 確定の操作は待たせない
      void confirmSample(draft.id, label)
        .then(() => flushIfEnabled(settings))
        .catch(() => undefined);
    }
  };

  // 自動保存は、結果の画面が開いた時点で行う。iOS は操作の直後でないと共有シートを開けないので、自動では保存できない
  const [imageName] = useState(() => `iidx-${Date.now()}.jpg`);
  const [saved, setSaved] = useState(false);
  const autoSaveStarted = useRef(false);
  useEffect(() => {
    // 開発時の StrictMode は effect を 2 回実行する。2 回保存しないよう、始めたかどうかを覚えておく
    if (autoSaveStarted.current || !settings.saveToCameraRoll || draft.source !== "camera") return;
    autoSaveStarted.current = true;
    void saveImage(draft.image, imageName).then((ok) => ok && setSaved(true));
  }, [draft, imageName, settings.saveToCameraRoll]);

  return {
    commit,
    closeAndSave: async () => {
      await commit();
      onClose();
    },
    saved,
    saveImageNow: async () => {
      if (await saveImage(draft.image, imageName)) setSaved(true);
    },
  };
}
