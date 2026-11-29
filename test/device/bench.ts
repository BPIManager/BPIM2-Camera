import { DEFAULT_PLAN } from "@/lib/recognition/paddle/paddleRecognizer";
import { createOcrSetup } from "@/lib/recognition/ocrSetup";
import { resolveResult } from "@/lib/recognition/resolve";
import type { OcrBackend, OcrTrace, Recognizer } from "@/types/recognition";
import type { SongMasterEntry } from "@/types/songs";
import { interleave, summarize, type BenchRow, type BenchSummary, type BenchTruth } from "./summary";

/**
 * OCR の実機試験。正解つきのデータを、アプリと同じ Worker・同じ設定で読み、時間と正誤を測る。
 * 開き方は README の「Device test suite」。クエリで初期値を入れられる（autostart=1 ならすぐ始める）:
 *   ?suite=plan&backend=cpu&set=r2&limit=20&device=pixel7&autostart=1
 */

/** 段階の構成を見直す前（#59 より前）の既定 */
const LEGACY_PLAN = ["judge700", "cyan", "isolate", "loose", "raw400", "judge1200", "judge1600", "scoreDeskew", "judgeDeskew"];
const SUITES: Record<string, { label: string; plan: readonly string[] }[]> = {
  plan: [
    { label: "current", plan: DEFAULT_PLAN },
    { label: "legacy", plan: LEGACY_PLAN },
  ],
  current: [{ label: "current", plan: DEFAULT_PLAN }],
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>("form");
const logEl = $<HTMLPreElement>("log");
const statusEl = $<HTMLDivElement>("status");
const tableEl = $<HTMLDivElement>("table");

const log = (s: string) => {
  logEl.textContent = `${s}\n${logEl.textContent}`;
  void fetch("/__bench/log", { method: "POST", body: s }).catch(() => undefined);
};

/** 表で並べる列 */
const COLUMNS: [keyof BenchSummary, string][] = [
  ["label", "構成"],
  ["n", "件数"],
  ["msAvg", "平均 ms"],
  ["msP50", "中央 ms"],
  ["msP90", "上位10% ms"],
  ["calls", "OCR 回数"],
  ["exOk", "EX 正"],
  ["exBad", "EX 誤"],
  ["exNone", "EX 未"],
  ["songOk", "曲 正"],
  ["songBad", "曲 誤"],
];

function renderTable(summaries: readonly BenchSummary[]) {
  const base = summaries[0];
  const ratio = (s: BenchSummary, k: "msAvg" | "msP50" | "msP90") => (base && s !== base && base[k] ? ` (${s[k] > base[k] ? "+" : ""}${Math.round(((s[k] - base[k]) / base[k]) * 100)}%)` : "");
  const head = `<tr>${COLUMNS.map(([, h]) => `<th>${h}</th>`).join("")}</tr>`;
  const body = summaries
    .map((s) => `<tr>${COLUMNS.map(([k]) => `<td>${s[k]}${k === "msAvg" || k === "msP50" || k === "msP90" ? ratio(s, k) : ""}</td>`).join("")}</tr>`)
    .join("");
  tableEl.innerHTML = `<table>${head}${body}</table>`;
}

async function loadBitmaps(id: string) {
  const one = async (part: string) => createImageBitmap(await (await fetch(`/__bench/img?id=${encodeURIComponent(id)}&part=${part}`)).blob());
  const [score, title, judge] = await Promise.all([one("score"), one("title"), one("judge")]);
  return { score, title, judge };
}

async function readOne(recognizer: Recognizer, id: string, truth: BenchTruth | null, master: readonly SongMasterEntry[]): Promise<BenchRow> {
  const regions = await loadBitmaps(id);
  let trace: OcrTrace | undefined;
  const t = performance.now();
  const raw = await recognizer.recognize({ full: regions.score, regions, onTrace: (x) => (trace = x) });
  const ms = Math.round(performance.now() - t);
  for (const b of Object.values(regions)) b.close();
  const steps = trace?.steps.map((s) => ({ step: s.step, ms: s.ms })) ?? [];
  return { id, truth, ms, calls: steps.length, ex: raw?.exScore.value ?? null, songId: raw ? (resolveResult(raw, master).chart?.songId ?? null) : null, steps };
}

async function run(params: URLSearchParams) {
  const suiteName = params.get("suite") ?? "plan";
  const variants = SUITES[suiteName];
  if (!variants) throw new Error(`suite=${suiteName} はありません`);
  const backend = (params.get("backend") ?? "cpu") as OcrBackend;
  const set = params.get("set") ?? "all";
  const limit = Number(params.get("limit") ?? 0);
  const device = (params.get("device") || navigator.platform || "device").replace(/[^A-Za-z0-9_.-]/g, "_");

  // 画面を消さない（消えると、ブラウザが処理を遅くする）
  const wake = await (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null);
  const master = ((await (await fetch("/__bench/master")).json()) as { songs: SongMasterEntry[] }).songs;
  let samples = (await (await fetch(`/__bench/samples?set=${set}`)).json()) as { id: string; truth: BenchTruth | null }[];
  if (samples.length === 0) throw new Error("データがありません（internal/captures・internal/r2samples）");
  if (limit) samples = samples.slice(0, limit);

  const setup = createOcrSetup(backend, () => master);
  const t0 = performance.now();
  const used = await setup.warmUp();
  log(`[bench] device=${device} backend=${backend}→${used} isolated=${self.crossOriginIsolated} cores=${navigator.hardwareConcurrency} build=${import.meta.env.DEV ? "dev" : "prod"} warmUp=${Math.round(performance.now() - t0)}ms`);
  log(`ua=${navigator.userAgent}`);
  const recognizers = variants.map((v) => setup.withPlan(v.plan));
  // 慣らし: 1 回目は JIT やシェーダーの準備で遅いので、測る対象の外で各構成を 1 回ずつ読む
  statusEl.textContent = "慣らしています…";
  for (const r of recognizers) await readOne(r, samples.at(-1)!.id, null, master);

  const rows: BenchRow[][] = variants.map(() => []);
  const order = interleave(samples.length, variants.length);
  for (const [k, [si, vi]] of order.entries()) {
    const s = samples[si]!;
    statusEl.textContent = `${k + 1}/${order.length} 件目を読んでいます（${variants[vi]!.label}）`;
    const row = await readOne(recognizers[vi]!, s.id, s.truth, master);
    rows[vi]!.push(row);
    const mark = row.truth?.ex == null ? "" : row.ex === null ? " (未)" : row.ex === row.truth.ex ? " ✓" : ` ✗ 正解 ${row.truth.ex}`;
    log(`${variants[vi]!.label.padEnd(8)} ${s.id} ${row.ms}ms ex=${row.ex ?? "-"}${mark}`);
    if (vi === variants.length - 1 || si % 5 === 0) renderTable(variants.map((v, i) => summarize(v.label, rows[i]!)));
  }
  setup.dispose();
  await wake?.release();

  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  const summaries = variants.map((v, i) => summarize(v.label, rows[i]!));
  renderTable(summaries);
  for (const [i, v] of variants.entries()) {
    const label = `${stamp}-${device}-${used}-${set}-${v.label}`;
    const summary = { at: stamp, device, backend: used, ...summaries[i]! };
    await fetch(`/__bench/result?label=${encodeURIComponent(label)}`, { method: "POST", body: JSON.stringify({ summary, ua: navigator.userAgent, plan: v.plan, rows: rows[i] }) });
  }
  for (const s of summaries) log(`[${s.label}] n=${s.n} 平均 ${s.msAvg}ms 中央 ${s.msP50}ms 上位10% ${s.msP90}ms EX 正${s.exOk} 誤${s.exBad} 未${s.exNone} 曲 正${s.songOk} 誤${s.songBad}`);
  log("DONE");
  statusEl.textContent = "終わりました。結果は PC の internal/device-bench に保存しました";
}

// クエリの値をフォームに入れる
const query = new URLSearchParams(location.search);
for (const el of Array.from(form.elements) as HTMLInputElement[]) if (el.name && query.has(el.name)) el.value = query.get(el.name)!;

const start = async (params: URLSearchParams) => {
  $<HTMLButtonElement>("start").disabled = true;
  try {
    await run(params);
  } catch (e) {
    log(`ERROR ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
    statusEl.textContent = "止まりました（下の記録を見てください）";
  } finally {
    $<HTMLButtonElement>("start").disabled = false;
  }
};
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const params = new URLSearchParams(new FormData(form) as unknown as Record<string, string>);
  history.replaceState(null, "", `?${params}`);
  void start(params);
});
if (query.get("autostart") === "1") void start(query);
