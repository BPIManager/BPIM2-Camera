import type { OcrLine, OcrTrace } from "@/types/recognition";

export interface OcrDebugEntry {
  title: readonly OcrLine[];
  score: readonly (readonly OcrLine[])[];
  judge: readonly OcrLine[];
  /** 認識の結果（曲名・譜面・EX など）。読めなければ null */
  result: unknown;
  ms: number;
  steps: OcrTrace["steps"];
  resolvedAt: OcrTrace["resolvedAt"];
}

export interface DebugRecord extends OcrTrace {
  at: number;
}
