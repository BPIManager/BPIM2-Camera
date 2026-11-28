import type { CSSProperties } from "react";
import type { NormRect } from "@/lib/vision/guides";

/** 0〜1 の矩形を、親に対する割合の位置・大きさにする */
export const rectStyle = (r: NormRect): CSSProperties => ({ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` });
