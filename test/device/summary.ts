/** 実機試験の 1 件の結果と、構成ごとの要約（画面と保存の両方で使う） */
export interface BenchTruth {
  ex: number | null;
  songId: number | null;
}

export interface BenchRow {
  id: string;
  truth: BenchTruth | null;
  /** 1 件の読み取りにかかった時間（撮影の後から結果まで。Worker とのやりとりを含む） */
  ms: number;
  /** スコア欄・判定表・曲名を OCR で読んだ回数 */
  calls: number;
  ex: number | null;
  songId: number | null;
  steps: { step: string; ms: number }[];
}

export interface BenchSummary {
  label: string;
  n: number;
  msAvg: number;
  msP50: number;
  msP90: number;
  calls: number;
  exOk: number;
  exBad: number;
  exNone: number;
  songOk: number;
  songBad: number;
  songNone: number;
}

const percentile = (sorted: readonly number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

/** 時間（平均・中央値・上位 10%）と、正解と比べた EX・曲の正誤。正解のない件は、正誤に数えない */
export function summarize(label: string, rows: readonly BenchRow[]): BenchSummary {
  const n = rows.length;
  const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
  const exT = rows.filter((r) => r.truth?.ex != null);
  const exOk = exT.filter((r) => r.ex === r.truth!.ex).length;
  const exBad = exT.filter((r) => r.ex !== null && r.ex !== r.truth!.ex).length;
  const songT = rows.filter((r) => r.truth?.songId != null);
  const songOk = songT.filter((r) => r.songId === r.truth!.songId).length;
  const songBad = songT.filter((r) => r.songId !== null && r.songId !== r.truth!.songId).length;
  return {
    label,
    n,
    msAvg: n ? Math.round(sorted.reduce((a, b) => a + b, 0) / n) : 0,
    msP50: Math.round(percentile(sorted, 0.5)),
    msP90: Math.round(percentile(sorted, 0.9)),
    calls: n ? Number((rows.reduce((a, r) => a + r.calls, 0) / n).toFixed(2)) : 0,
    exOk,
    exBad,
    exNone: exT.length - exOk - exBad,
    songOk,
    songBad,
    songNone: songT.length - songOk - songBad,
  };
}

/**
 * 測る順。端末の温度や、ほかのアプリの影響で後半ほど遅くなりやすいので、構成を 1 件ごとに交互に（A B B A …）読む。
 * 返り値は [サンプルの番号, 構成の番号] の並び
 */
export function interleave(samples: number, variants: number): [number, number][] {
  const out: [number, number][] = [];
  for (let s = 0; s < samples; s++) {
    const order = Array.from({ length: variants }, (_, v) => v);
    if (s % 2 === 1) order.reverse();
    for (const v of order) out.push([s, v]);
  }
  return out;
}
