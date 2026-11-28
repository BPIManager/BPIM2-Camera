import { cn } from "@/lib/utils";
import { BADGE_PILL } from "./badgePill";

/** 取得中・取得できなかったときの、バッジの場所取り */
export default function BadgeNote({ tone, children }: { tone: "loading" | "warning"; children?: React.ReactNode }) {
  return tone === "loading" ? <span aria-hidden className={cn(BADGE_PILL, "w-12 animate-pulse bg-muted")} /> : <span className={cn(BADGE_PILL, "bg-warning/15 text-warning")}>{children}</span>;
}
