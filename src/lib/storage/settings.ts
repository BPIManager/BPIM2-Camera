import { DEFAULT_SYNC_TARGET, isSyncTarget } from "@/lib/bpi/syncTarget";
import { DEFAULT_RESULT_TAB, isResultTab } from "@/lib/result/resultTab";
import { isValidRect } from "@/lib/vision/guideEdit";
import { GUIDE_KEYS, inferSide, migrateLegacyLayout } from "@/lib/vision/guides";
import type { CustomGuides, GuideLayout, NormRect } from "@/types/vision";

import type { PlaySide, Settings } from "@/types/storage";
const KEY = "bpim2-camera:settings";

export function defaultSettings(): Settings {
  return {
    layout: null,
    layoutAspect: null,
    autoCapture: true,
    cameraId: null,
    debugMode: false,
    saveToCameraRoll: true,
    syncTarget: DEFAULT_SYNC_TARGET,
    resultTab: DEFAULT_RESULT_TAB,
    shareImage: "photo",
    shareTemplate: "標準",
    statsConsent: null,
    statsIncludeImage: true,
    deviceId: crypto.randomUUID(),
    onboarded: false,
    termsAcceptedAt: null,
    onboardStep: 0,
    ocrBackend: null,
    ocrBenchmark: null,
    playSide: "auto",
    playSideChosen: false,
  };
}

export function loadSettings(storage: Pick<Storage, "getItem" | "setItem"> = localStorage): Settings {
  try {
    const raw = storage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Settings> & { playSide?: PlaySide; guides?: unknown };
      const { playSide, guides, ...rest } = stored;
      // 旧版のプレーサイド（1P・2P）は、新しい設定にそのまま引き継ぐ
      const parsed = { ...defaultSettings(), ...rest };
      // 旧版はプレーサイドと 1P/2P 別の枠を持っていた。新しい layout がなければそこから移す
      const layout = sanitizeLayout(parsed.layout) ?? migrateLegacyLayout(playSide === "2P" ? "2P" : "1P", sanitizeGuides(guides));
      const aspect = typeof parsed.layoutAspect === "number" && parsed.layoutAspect > 0.2 && parsed.layoutAspect < 5 ? parsed.layoutAspect : null;
      // 縦横比が分からない枠は、旧来どおり表示領域全体への割合として扱う
      // 壊れた値は既定に戻す
      return { ...parsed, layout, layoutAspect: layout ? aspect : null, syncTarget: isSyncTarget(parsed.syncTarget) ? parsed.syncTarget : DEFAULT_SYNC_TARGET, resultTab: isResultTab(parsed.resultTab) ? parsed.resultTab : DEFAULT_RESULT_TAB, cameraId: typeof parsed.cameraId === "string" && parsed.cameraId ? parsed.cameraId : null, ocrBackend: parsed.ocrBackend === "gpu" || parsed.ocrBackend === "cpu" ? parsed.ocrBackend : null, playSide: playSide === "1P" || playSide === "2P" ? playSide : parsed.playSide, playSideChosen: parsed.playSideChosen === true || playSide === "1P" || playSide === "2P" };
    }
  } catch {
    /* 壊れた値や private モードでは既定値で動かす */
  }
  const fresh = defaultSettings();
  saveSettings(fresh, storage);
  return fresh;
}

export function saveSettings(s: Settings, storage: Pick<Storage, "getItem" | "setItem"> = localStorage): void {
  try {
    storage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 保存できなくてもセッション内では動く */
  }
}

/** 起動時にプレーサイドを確かめるか（セットアップを済ませていて、まだ選んでいない人。旧版で選んでいた人は選んだものとする） */
export const needsPlaySidePrompt = (s: Pick<Settings, "onboarded" | "playSideChosen">): boolean => s.onboarded && !s.playSideChosen;

/** 使うプレーサイド。設定が自動なら、枠の配置から推定する（キャリブレーション前は 1P） */
export function resolvePlaySide(s: Pick<Settings, "playSide" | "layout">): PlaySide {
  if (s.playSide !== "auto") return s.playSide;
  return s.layout ? inferSide(s.layout) : "1P";
}

/** 3 枠すべてが有効なときだけ採用する。壊れていれば null（既定値に戻す） */
function sanitizeLayout(l: unknown): GuideLayout | null {
  if (!l || typeof l !== "object") return null;
  const r = l as Record<string, unknown>;
  return GUIDE_KEYS.every((k) => isValidRect(r[k])) ? (l as GuideLayout) : null;
}

/** 旧版の保存値：壊れた枠や範囲外の枠は捨て、有効な枠だけを残す（古い設定の 2 枠でも読める） */
function sanitizeGuides(g: unknown): CustomGuides {
  const out: CustomGuides = {};
  for (const side of ["1P", "2P"] as const) {
    const l = (g as Record<string, Record<string, unknown> | undefined> | undefined)?.[side];
    if (!l) continue;
    const valid: Partial<GuideLayout> = {};
    for (const key of GUIDE_KEYS) if (isValidRect(l[key])) valid[key] = l[key] as NormRect;
    if (Object.keys(valid).length > 0) out[side] = valid;
  }
  return out;
}
